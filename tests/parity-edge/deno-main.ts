/** Deno entry: print the parity payload computed in the Edge verifier runtime. */
import { parityPayload } from "./compute.ts";

const names = ["checkout-meltdown", "customer-stakeholder-crisis"];
const files = await Promise.all(names.map((n) => Deno.readFile(new URL(`../../scenarios/${n}.scenario.json`, import.meta.url))));
await Deno.stdout.write(new TextEncoder().encode(parityPayload(files)));
