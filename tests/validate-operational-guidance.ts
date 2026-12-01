import assert from "node:assert/strict";
import { operationalError } from "../src/lib/operationalError";

async function main() {
  const logged: unknown[][] = [];
  const warn = console.warn;
  console.warn = (...args) => { logged.push(args); };
  try {
    const denied = operationalError("portal_required", "/api/infertility-patients/private-patient?identifier=synthetic-secret");
    assert.equal(denied.status, 403);
    const body = await denied.json();
    assert.match(body.error, /Open the matching portal/);
    assert.match(body.reference, /^[A-Z0-9-]{12}$/);
    const entry = JSON.parse(String(logged.at(-1)?.[1]));
    assert.deepEqual(entry, { reference: body.reference, reason: "portal_required", area: "infertility-patients", status: 403 });
    assert.doesNotMatch(JSON.stringify(logged), /private-patient|identifier|synthetic-secret/);
    assert.equal(operationalError("rate_limited", "/api/pathology-patients", { "Retry-After": "12" }).headers.get("Retry-After"), "12");
  } finally { console.warn = warn; }
  console.log("Operational guidance includes a support reference without logging a patient path or query.");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
