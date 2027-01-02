import assert from "node:assert/strict";
import { getClientIP, requestIP } from "../src/lib/clientIp";
import { editedChange, listChange, moneyChange, patientChanges, splitChanges, textChange, withChanges } from "../src/lib/activityChanges";

const text = withChanges("Updated admission GYNE-26-00001 for Test Patient", [
  textChange("Status", "Admitted", "Discharged"),
  moneyChange("Paid", 300, "5300.50"),
  moneyChange("Due", "100.00", 100),
  moneyChange("Discount", null, 0),
  listChange("Tests", ["CBC", "CBC", "TSH"], ["CBC", "HbA1C"]),
  editedChange("Diagnosis", "private one", "private two"),
  ...patientChanges({ fullName: "A", phoneNumber: null, dateOfBirth: null }, { fullName: "A", phoneNumber: "017; 018", dateOfBirth: null }),
]);
assert.deepEqual(splitChanges(text), {
  sentence: "Updated admission GYNE-26-00001 for Test Patient",
  changes: [
    'Status "Admitted" to "Discharged"',
    "Paid BDT 300 to BDT 5,300.5",
    "Tests added: HbA1C",
    "Tests removed: CBC, TSH",
    "Diagnosis edited",
    'Mobile set to "017, 018"',
  ],
});
assert.ok(!text.includes("private"), "medical notes are not copied into the log");
assert.equal(withChanges("Updated X", [null]), "Updated X. Saved without changes");
assert.deepEqual(splitChanges("Old entry. Total: BDT 5"), { sentence: "Old entry. Total: BDT 5", changes: [] });
assert.deepEqual(splitChanges(null), { sentence: "", changes: [] });

const headers = new Headers({ "x-forwarded-for": "203.0.113.9" });
const saved = { hops: process.env.TRUST_PROXY_HOPS, vercel: process.env.VERCEL };
const set = (hops?: string, vercel?: string) => {
  for (const [key, value] of [["TRUST_PROXY_HOPS", hops], ["VERCEL", vercel]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
};
set(undefined, undefined);
assert.equal(getClientIP(headers), "unknown", "an undeclared proxy is not trusted");
assert.equal(requestIP(headers, "198.51.100.4"), "198.51.100.4");
assert.equal(requestIP(headers, null), "unknown");
set(undefined, "1");
assert.equal(getClientIP(headers), "203.0.113.9", "Vercel needs no setting");
assert.equal(requestIP(headers, "unknown"), "203.0.113.9");
set("0", "1");
assert.equal(getClientIP(headers), "unknown", "an explicit zero turns it off");
set("1", undefined);
assert.equal(getClientIP(headers), "203.0.113.9");
set(saved.hops, saved.vercel);
console.log("Activity log validation passed");
