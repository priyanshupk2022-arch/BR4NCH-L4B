/**
 * Local acceptance deployment for `npm run test:e2e` (07 M9 "use the local acceptance
 * deployment"): an ephemeral migrated database and the three Edge functions on fixed loopback
 * ports, and the site built once with only those public function URLs configured. Also makes
 * sure the default release build (no adapters configured) is current.
 */
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import buildDefault from "../local/global-setup.ts";
import { root, startStack } from "../cloud/stack.ts";

export const E2E_PORT = 4194;
export const FUNCTION_PORTS = { share: 54_381, benchmark: 54_382, verify: 54_383 } as const;

export default async function globalSetup(): Promise<() => Promise<void>> {
  buildDefault();
  const stack = await startStack({ ports: FUNCTION_PORTS, origins: [`http://127.0.0.1:${String(E2E_PORT)}`] });
  try {
    execFileSync(process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "build", "--outDir", "dist-hosted", "--emptyOutDir", "--logLevel", "warn"], {
      cwd: root,
      stdio: "inherit",
      env: {
        ...process.env,
        BRANCHLAB_BUILD_ID: "hosted-acceptance",
        VITE_BRANCHLAB_SHARE_URL: stack.urls.share,
        VITE_BRANCHLAB_BENCHMARK_URL: stack.urls.benchmark,
        VITE_BRANCHLAB_VERIFY_URL: stack.urls.verify,
      },
    });
  } catch (error) {
    await stack.stop();
    throw error;
  }
  return () => stack.stop();
}
