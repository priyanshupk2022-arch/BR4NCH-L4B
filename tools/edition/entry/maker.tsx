/**
 * S7 Maker route (03 §7, 06a S7, 07 V8). Composition root for the direct BYOK adapter and the
 * local admission worker. Opening, typing, choosing a model and holding a key send nothing.
 * One confirmed submit makes one provider request; every returned byte is then checked on this
 * device by the same admission gate as build and import, in a dedicated worker with a 5-second
 * watchdog. The key is cleared on Clear, when this route unmounts and on pagehide.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Ref } from "react";
import { SCHEMA_REVISION, createGeminiAdapter, replyProblem } from "@branchlab/core/adapters";
import type { GeminiAdapter } from "@branchlab/core/adapters";
import { admitWithRows } from "@branchlab/core/workers/admission";
import type { AdmissionMessage, AdmissionResult, MakerRow } from "@branchlab/core/workers/admission";
import type { SessionStore } from "@branchlab/core/session";
import { download } from "@branchlab/core/session/files";
import { Maker } from "@branchlab/core/ui/screens";
import type { MakerIntent } from "@branchlab/core/ui/screens";
import type { MakerStage, MakerStepView } from "@branchlab/core/ui";
import AdmissionWorker from "../../../packages/branchlab-core/src/browser/workers/admission-entry.ts?worker&inline";

let gemini: GeminiAdapter | null = null;
/** The direct BYOK adapter. Its key closure is cleared on pagehide and when the Maker unmounts. */
function geminiAdapter(): GeminiAdapter {
  if (gemini === null) {
    const adapter = createGeminiAdapter({ fetchImpl: (input, init) => fetch(input, init), offline: () => navigator.onLine === false });
    addEventListener("pagehide", () => adapter.clearKey());
    gemini = adapter;
  }
  return gemini;
}

export const WATCHDOG_MS = 5000;
const TITLES = ["Read scenario", "Reproduce the incident", "Prove two routes", "Repair and replay"] as const;

type RowState = MakerStepView["state"];

export interface MakerRouteProps {
  readonly store: SessionStore;
  readonly headingRef: Ref<HTMLHeadingElement>;
  readonly navigate: (hash: string, focus: "task" | "heading") => void;
}

function rows(states: readonly RowState[], conditions: readonly (string | null)[]): MakerStepView[] {
  return TITLES.map((title, i) => ({ n: i + 1, title, state: states[i] ?? "pending", condition: conditions[i] ?? null }));
}

const PENDING = rows(["pending", "pending", "pending", "pending"], []);

/** Provenance fields must not carry the private raw prompt (03 §7). */
function provenanceProblem(bytes: Uint8Array, topic: string): string | null {
  const t = topic.trim().toLowerCase();
  if (t.length < 8) return null;
  let doc: unknown;
  try {
    doc = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) return null;
    throw error;
  }
  if (typeof doc !== "object" || doc === null) return null;
  for (const field of ["author", "licenseNotice", "fictionalSourceNote"]) {
    const v = (doc as Record<string, unknown>)[field];
    if (typeof v === "string" && v.toLowerCase().includes(t)) return `the ${field} field copies your private topic`;
  }
  return null;
}

export function MakerRoute({ store, headingRef, navigate }: MakerRouteProps) {
  const port = geminiAdapter();
  const [stage, setStage] = useState<MakerStage>(port.ready() ? "reviewed" : "no-key");
  const [keyHeld, setKeyHeld] = useState(port.ready());
  const [steps, setSteps] = useState<MakerStepView[]>(PENDING);
  const [result, setResult] = useState<{ statement: string; seed: number | null; revision: string | null } | null>(null);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [topic] = useState("");
  const op = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const worker = useRef<Worker | null>(null);
  const admitted = useRef<{ bytes: Uint8Array; result: Extract<AdmissionResult, { status: "admitted" }> } | null>(null);

  const stopWork = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    worker.current?.terminate();
    worker.current = null;
  }, []);

  // Leaving the Maker drops the key and any in-flight work; late replies are ignored by operation ID.
  useEffect(() => () => {
    op.current += 1;
    stopWork();
    port.clearKey();
  }, [port, stopWork]);

  const check = (id: number, bytes: Uint8Array): Promise<AdmissionMessage> => {
    const states: RowState[] = ["current", "pending", "pending", "pending"];
    const show = (m: AdmissionMessage) => {
      if (op.current !== id || m.kind !== "row") return;
      for (let r = 0; r < m.row - 1; r += 1) states[r] = "passed";
      states[m.row - 1] = "current";
      setSteps(rows(states, m.starts > 0 ? states.map((s) => (s === "current" ? `start ${String(m.start)} of ${String(m.starts)}` : null)) : []));
    };
    return new Promise((resolve) => {
      let w: Worker;
      try {
        w = new AdmissionWorker();
      } catch (error) {
        if (!(error instanceof Error)) throw error;
        setStatus("Checking on this page: the browser blocked the local worker.");
        void admitWithRows(id, bytes, show, () => new Promise((r) => setTimeout(r, 0))).then(resolve);
        return;
      }
      worker.current = w;
      const watchdog = setTimeout(() => {
        w.terminate();
        resolve({ id, kind: "done", result: { status: "inconclusive", row: (states.findIndex((s) => s === "current") + 1 || 1) as MakerRow, path: "watchdog", reason: `the ${String(WATCHDOG_MS / 1000)}-second check limit was reached` } });
      }, WATCHDOG_MS);
      w.onmessage = (event: MessageEvent<AdmissionMessage>) => {
        if (event.data.kind === "row") show(event.data);
        else {
          clearTimeout(watchdog);
          w.terminate();
          resolve(event.data);
        }
      };
      w.onerror = (event) => {
        clearTimeout(watchdog);
        w.terminate();
        resolve({ id, kind: "done", result: { status: "inconclusive", row: 1, path: "worker", reason: event.message || "the local checker stopped" } });
      };
      w.postMessage({ id, bytes });
    });
  };

  const generate = async (text: string, model: string) => {
    if (stage === "generating" || stage === "checking") return;
    op.current += 1;
    const id = op.current;
    const ac = new AbortController();
    controller.current = ac;
    admitted.current = null;
    setResult(null);
    setProviderError(null);
    setSteps(PENDING);
    setStage("generating");
    setStatus(`Generating with ${port.destination.provider}`);
    const reply = await port.generateDraft(text, SCHEMA_REVISION, model, ac.signal);
    if (op.current !== id) return;
    controller.current = null;
    if (reply.kind !== "candidate") {
      setProviderError(replyProblem(reply));
      setStage("provider-error");
      setStatus(replyProblem(reply));
      return;
    }
    const leak = provenanceProblem(reply.bytes, text);
    if (leak !== null) {
      setProviderError(replyProblem({ kind: "rejected-output", message: leak }));
      setStage("provider-error");
      return;
    }
    setStage("checking");
    setStatus("Checking playability on this device");
    const done = await check(id, reply.bytes);
    if (op.current !== id || done.kind !== "done") return;
    worker.current = null;
    const r = done.result;
    if (r.status === "admitted") {
      admitted.current = { bytes: reply.bytes, result: r };
      setSteps(rows(["passed", "passed", "passed", "passed"], []));
      setResult({ statement: `Playable locally · Seed ${r.seeds.join(", ")} · ${r.scenarioId} revision ${r.scenarioVersion}`, seed: Number(r.seeds[0] ?? 0), revision: r.scenarioVersion });
      setStage("admitted");
      setStatus("Admitted on this device. Private and unranked.");
      return;
    }
    const states: RowState[] = ["passed", "passed", "passed", "passed"];
    for (let k = r.row - 1; k < 4; k += 1) states[k] = "pending";
    states[r.row - 1] = "failed";
    const conditions: (string | null)[] = [null, null, null, null];
    conditions[r.row - 1] = `${r.path}: ${r.reason}`;
    setSteps(rows(states, conditions));
    setResult({ statement: r.status === "inconclusive" ? "Playability could not be verified" : `Not playable · ${r.path}: ${r.reason}`, seed: null, revision: null });
    setStage(r.status === "inconclusive" ? "inconclusive" : "failed");
    setStatus(r.status === "inconclusive" ? "Playability could not be verified." : "The draft failed a local check. Edit the topic and generate again, or play a built-in case.");
  };

  const onIntent = (intent: MakerIntent): void => {
    switch (intent.kind) {
      case "use-key":
        try {
          port.holdKey(intent.key);
          setKeyHeld(port.hasKey());
          setStage("reviewed");
          setStatus("Key held. Nothing has been sent.");
        } catch (error) {
          if (!(error instanceof RangeError)) throw error;
          setStatus("That key cannot be used: enter it on one line.");
        }
        return;
      case "clear-key":
        port.clearKey();
        setKeyHeld(false);
        setStage("no-key");
        setStatus("Key cleared.");
        return;
      case "generate":
        void generate(intent.topic, intent.model);
        return;
      case "cancel":
        op.current += 1;
        stopWork();
        setProviderError(replyProblem({ kind: "cancelled" }));
        setStage("provider-error");
        setSteps(PENDING);
        return;
      case "play": {
        const a = admitted.current;
        if (a === null) return;
        setStatus("Adding the admitted scenario on this device");
        void store.importFile(a.bytes, setStatus).then((out) => {
          if (!out.ok) {
            setStatus(out.reason);
            return;
          }
          const seat = a.result.seat === "ops" ? "opsarena" : "talktrack";
          navigate(`#/case/${a.result.scenarioId}/${a.result.scenarioVersion}/${seat}?seed=${a.result.seeds[0] ?? "0"}`, "task");
        });
        return;
      }
      case "export": {
        const a = admitted.current;
        if (a === null) return;
        download({ name: `${a.result.scenarioId}.scenario.json`, bytes: a.bytes, type: "application/json" });
        setStatus(`Exported ${a.result.scenarioId}.scenario.json · MIT notice, revision, seeds and reference plays included.`);
        return;
      }
      case "built-in":
        navigate("#/", "heading");
        return;
    }
  };

  const view = {
    stage,
    destination: { provider: port.destination.provider, origin: port.destination.origin, model: port.destination.models[0] ?? "", models: port.destination.models, allowance: port.destination.allowance },
    topic,
    keyHeld,
    steps,
    result,
    providerError,
  };
  return <Maker view={view} onIntent={onIntent} headingRef={headingRef} status={status} />;
}
