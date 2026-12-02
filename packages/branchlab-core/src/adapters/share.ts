/**
 * Hosted share and return adapter (03 §§4–6, 06a S5/S6). Opt-in: publishing is a separate,
 * explicit action with the expiry shown, and a read happens only when a person opens a hosted
 * link. The client keeps its proposed random read capability and publication UUID across explicit
 * retries so an indeterminate publish is idempotent. Links carry the capability and the summary
 * capsule only in the URL fragment.
 */
import { decodeUtf8Strict, jcsBytes } from "../contracts/canonical.ts";
import type { Json } from "../contracts/canonical.ts";
import { base64url, exchangeJson, random256 } from "./http.ts";
import type { Endpoint, FetchLike } from "./http.ts";
import type { CapabilityBreaker, ServiceOutcome } from "./breaker.ts";
import { ServiceError } from "./breaker.ts";

export interface PublishIdentity {
  readonly publishId: string;
  readonly capability: string;
}

export interface PublishReceipt {
  readonly shareId: string;
  readonly expiresAt: string;
  readonly replayed: boolean;
}

export interface HostedRecord {
  readonly kind: "original" | "return";
  readonly momentBytes: Uint8Array;
  readonly createdAt: string;
  readonly expiresAt: string;
}

const CAP = /^[A-Za-z0-9_-]{43}$/;

export function newPublishIdentity(newId: () => string): PublishIdentity {
  return { publishId: newId(), capability: random256() };
}

/** `#/s/<capability>/<capsule>` for an original, `#/r/<capability>/<capsule>` for a hosted return. */
export function hostedLink(kind: "original" | "return", capability: string, capsuleBytes: Uint8Array): string {
  if (!CAP.test(capability)) throw new RangeError("a read capability is 43 base64url characters");
  return `#/${kind === "original" ? "s" : "r"}/${capability}/${base64url(capsuleBytes)}`;
}

/** Split a hosted fragment payload `<capability>/<capsule>`; null when it is not a hosted form. */
export function parseHostedPayload(payload: string): { readonly capability: string; readonly capsule: string } | null {
  const parts = payload.split("/");
  if (parts.length !== 2) return null;
  const [capability, capsule] = parts;
  if (capability === undefined || capsule === undefined || !CAP.test(capability) || !/^[A-Za-z0-9_-]{1,1400}$/.test(capsule)) return null;
  return { capability, capsule };
}

function receiptOf(body: unknown): PublishReceipt {
  const r = typeof body === "object" && body !== null && "receipt" in body ? body.receipt : null;
  if (typeof r !== "object" || r === null || !("shareId" in r) || !("expiresAt" in r) || !("replayed" in r)) throw new ServiceError("the publish receipt is malformed");
  const { shareId, expiresAt, replayed } = r;
  if (typeof shareId !== "string" || typeof expiresAt !== "string" || typeof replayed !== "boolean" || Number.isNaN(Date.parse(expiresAt))) throw new ServiceError("the publish receipt is malformed");
  return { shareId, expiresAt, replayed };
}

function recordOf(body: unknown): HostedRecord {
  if (typeof body !== "object" || body === null || !("kind" in body) || !("moment" in body) || !("expiresAt" in body) || !("createdAt" in body)) throw new ServiceError("the shared record is malformed");
  const { kind, moment, expiresAt, createdAt } = body;
  if ((kind !== "original" && kind !== "return") || typeof expiresAt !== "string" || typeof createdAt !== "string") throw new ServiceError("the shared record is malformed");
  return { kind, momentBytes: jcsBytes(moment as Json), createdAt, expiresAt };
}

export class HostedShares {
  constructor(
    readonly breaker: CapabilityBreaker,
    private readonly endpoint: Endpoint | null,
    private readonly fetchImpl: FetchLike,
    private readonly installSecret: () => string,
  ) {}

  /** Publish an original moment, or a return against the parent's read capability. */
  publish(momentBytes: Uint8Array, identity: PublishIdentity, parentCapability: string | null, manual: boolean): Promise<ServiceOutcome<PublishReceipt>> {
    const endpoint = this.endpoint;
    if (endpoint === null) return Promise.resolve({ kind: "unconfigured" });
    const moment = decodeUtf8Strict(momentBytes);
    const head = parentCapability === null
      ? `{"capability":${JSON.stringify(identity.capability)},"moment":${moment},"op":"publish","publishId":${JSON.stringify(identity.publishId)}}`
      : `{"capability":${JSON.stringify(identity.capability)},"moment":${moment},"op":"return","parentCapability":${JSON.stringify(parentCapability)},"publishId":${JSON.stringify(identity.publishId)}}`;
    return this.breaker.run(manual, exchangeJson(this.fetchImpl, endpoint, this.installSecret(), head), receiptOf);
  }

  read(capability: string, manual: boolean): Promise<ServiceOutcome<HostedRecord>> {
    const endpoint = this.endpoint;
    if (endpoint === null) return Promise.resolve({ kind: "unconfigured" });
    return this.breaker.run(manual, exchangeJson(this.fetchImpl, endpoint, this.installSecret(), JSON.stringify({ op: "read", capability })), recordOf);
  }
}
