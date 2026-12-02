// Run with the production build and a disposable local PostgreSQL database.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");

const url = new URL(process.env.DATABASE_URL);
assert.equal(`${url.host}${url.pathname}`, "127.0.0.1:55432/fnh_validation", "Do not run against an operational database");
const base = "http://127.0.0.1:3435";
const db = new PrismaClient();
const cookie = (response, name) => response.headers.getSetCookie().find(value => value.startsWith(`${name}=`))?.split(";")[0].slice(name.length + 1);

async function expect(response, status) {
  const body = await response.json();
  assert.equal(response.status, status, `${response.url}: ${JSON.stringify(body)}`);
  return body;
}

async function session(role = "admin", portal = "general") {
  const username = `validation-${randomUUID()}`;
  const password = randomUUID();
  const actor = await db.user.create({ data: {
    username, password: await bcrypt.hash(password, 12), role,
    staff: { create: { firstName: "Synthetic", lastName: "Operator", fullName: "Synthetic Operator", role: "Receptionist" } },
  } });
  const csrf = cookie(await fetch(`${base}/login`), "csrf-token");
  assert.ok(csrf);
  let token;
  const request = (scope, path, method = "GET", body, extras = {}) => fetch(`${base}${path}`, {
    method,
    headers: { cookie: `csrf-token=${csrf}${token ? `; session=${token}` : ""}`, "x-csrf-token": csrf, "x-fnh-portal": scope, "content-type": "application/json", ...extras },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const login = await request(portal, "/api/auth/login", "POST", { username, password, portal });
  await expect(login, 200);
  token = cookie(login, "session");
  assert.ok(token);
  return { actor, request };
}

const createPatient = (fullName) => ({ id: null, firstName: fullName, lastName: "", fullName, gender: "Female", age: null, dateOfBirth: null, guardianName: "", address: "Dhaka", phoneNumber: "", email: "", bloodGroup: "", occupation: "" });
const medicalInfo = { yearsMarried: null, yearsTrying: null, infertilityType: "", para: "", gravida: "", weight: null, height: null, bmi: null, bloodPressure: "", medicalHistory: "", surgicalHistory: "", menstrualHistory: "", contraceptiveHistory: "", referralSource: "", chiefComplaint: "", treatmentPlan: "", medications: "", nextAppointment: null, status: "Active", notes: "" };

async function main() {
  const { actor, request } = await session();
  const seededHospital = await db.hospital.findUnique({ where: { id: 1 } });
  const hospitalRow = seededHospital || await db.hospital.create({ data: { name: "Synthetic Hospital", createdBy: actor.staffId } });
  assert.equal(hospitalRow.id, 1);
  await db.department.upsert({ where: { name: "HSI Center" }, create: { name: "HSI Center" }, update: {} });
  const hospital = { id: hospitalRow.id, name: hospitalRow.name, address: "", phoneNumber: "", email: "", website: "", type: "" };
  const g = (...args) => request("general", ...args);
  const h = (...args) => request("infertility", ...args);
  const savePath = "/api/infertility-patients/save";
  const testsPath = "/api/infertility-patients/tests";
  const investigation = { subjectType: "PATIENT", selectedTests: ["TSH"], testCharge: 900, grandTotal: 900, paidAmount: 100, dueAmount: 800, orderedById: actor.staffId };
  const input = { requestId: randomUUID(), patient: createPatient(`Synthetic HSI ${randomUUID()}`), hospital, spouseInfo: { name: "", age: null, dateOfBirth: null, gender: "", occupation: "" }, medicalInfo, investigation };
  const rollback = { ...input, requestId: randomUUID(), patient: createPatient(`Synthetic rollback ${randomUUID()}`), investigation: { ...investigation, selectedTests: ["Not in catalogue"] } };
  await expect(await h(savePath, "POST", rollback), 400);
  assert.equal(await db.patient.count({ where: { fullName: rollback.patient.fullName } }), 0);
  assert.equal(await db.hsiSaveRequest.count({ where: { userId: actor.id, key: rollback.requestId } }), 0);
  const replies = await Promise.all([h(savePath, "POST", input), h(savePath, "POST", input)]);
  assert.deepEqual(replies.map(r => r.status).sort(), [200, 201]);
  const bodies = await Promise.all(replies.map(r => r.json()));
  assert.deepEqual(bodies[0].data, bodies[1].data);
  const caseId = bodies[0].data.infertilityRecord.id;
  const receiptId = bodies[0].data.infertilityTest.id;
  assert.equal((await expect(await h(`${testsPath}/${receiptId}`), 200)).data.paidAmount, 100);
  await expect(await h(savePath, "POST", { ...input, investigation: { ...investigation, paidAmount: 120 } }), 409);
  const standalone = { ...investigation, infertilityPatientId: caseId, paidAmount: 20 };
  const orderHeaders = { "Idempotency-Key": randomUUID() };
  const ordered = await expect(await h(testsPath, "POST", standalone, orderHeaders), 201);
  const retried = await expect(await h(testsPath, "POST", standalone, orderHeaders), 200);
  assert.equal(ordered.data.infertilityTest.id, retried.data.infertilityTest.id);
  assert.equal(await db.infertilityTest.count({ where: { infertilityPatientId: caseId } }), 2);
  assert.equal(await db.infertilityPayment.count({ where: { collectedById: actor.staffId } }), 2);
  const refused = await expect(await g(savePath, "POST", input), 403);
  assert.equal(refused.reason, "portal_required");
  assert.match(refused.error, /Open the matching portal/);
  assert.ok(refused.reference && refused.error.includes(refused.reference));
  assert.equal((await expect(await h(savePath, "POST", input, { "x-csrf-token": "no" }), 403)).reason, "csrf_rejected");

  const createPath = async (paidAmount) => {
    const created = await expect(await g("/api/pathology-patients", "POST", {
      patient: createPatient(`Synthetic pathology ${randomUUID()}`), hospital, guardianInfo: {},
      pathologyInfo: { selectedTests: ["CBC"], testCharge: paidAmount, grandTotal: paidAmount, paidAmount, dueAmount: 0, orderedById: actor.staffId },
    }), 201);
    return created.data.pathologyTest;
  };
  const original = await createPath(300);
  const later = await createPath(80);
  const move = `/api/pathology-patients/${original.id}/transfer`;
  const clerk = await session("receptionist");
  const denied = await expect(await clerk.request("general", move), 403);
  assert.equal(denied.reason, "role_required");
  const preview = (await expect(await g(move), 200)).data;
  assert.equal(preview.status, "preview");
  assert.equal(preview.cashByShift[0].collection, "300");
  assert.equal(await db.infertilityTest.count({ where: { sourcePathologyTestId: original.id } }), 0);
  await db.pathologyTest.update({ where: { id: original.id }, data: { remarks: "Synthetic edit after preview" } });
  await expect(await g(move, "POST", { revision: preview.revision, confirmClosedShifts: false }), 409);
  const fresh = (await expect(await g(move), 200)).data;
  const apply = { revision: fresh.revision, confirmClosedShifts: false };
  assert.equal((await expect(await g(move, "POST", apply), 200)).data.status, "transferred");
  assert.equal((await expect(await g(move, "POST", apply), 200)).data.status, "already-transferred");
  assert.equal(await db.infertilityTest.count({ where: { sourcePathologyTestId: original.id } }), 1);
  assert.equal((await db.pathologyTest.findUniqueOrThrow({ where: { id: original.id } })).migratedToInfertility, true);
  assert.equal((await db.pathologyTest.findUniqueOrThrow({ where: { id: later.id } })).testNumber, later.testNumber);
  assert.equal(await db.activityLog.count({ where: { action: "TRANSFER", entityType: "PathologyTest", entityId: original.id } }), 1);

  const cash = (await expect(await g("/api/cash-handover"), 200)).data;
  assert.equal(cash.general.expected, 80);
  assert.equal(cash.general.transferred, 300);
  assert.equal(cash.hsi.expected, 420);
  assert.equal(cash.hsi.transferred, 300);
  assert.equal(cash.transfers.length, 1);
  assert.equal(cash.transfers[0].original, original.testNumber);
  assert.equal(cash.transfers[0].amount, 300);

  const dashboardPath = "/api/dashboard/session-cash";
  const generalCash = (await expect(await g(dashboardPath + "?ledger=general"), 200)).data;
  const hsiCash = (await expect(await g(dashboardPath + "?ledger=hsi&staffId=" + actor.staffId), 200)).data;
  assert.equal(generalCash.netCash, 80);
  assert.equal(hsiCash.netCash, 420);
  assert.equal(hsiCash.transferNet, 300);
  assert.equal(hsiCash.transactionCount, 3, "linked cash movements must not count a second time");
  assert.equal(hsiCash.shifts.some(shift => "payments" in shift || "refunds" in shift), false, "summary never returns patient details");
  const detail = (await expect(await g(dashboardPath + "/detailed?ledger=hsi&staffId=" + actor.staffId), 200)).data;
  assert.equal(detail.netCash, hsiCash.netCash);
  assert.equal(detail.shifts.flatMap(shift => shift.payments).length, 3);
  assert.ok(detail.shifts.flatMap(shift => shift.payments).every(payment => payment.departmentName === "HSI Center"));
  assert.equal((await expect(await clerk.request("general", dashboardPath + "?ledger=hsi&staffId=" + actor.staffId), 200)).data.netCash, 0, "a receptionist cannot select someone else's ledger");
  const staffOnly = await session("staff");
  assert.equal((await expect(await staffOnly.request("general", dashboardPath + "?ledger=hsi"), 403)).reason, "role_required");

  const transferredPayment = await db.infertilityPayment.findFirstOrThrow({ where: { collectedById: actor.staffId, sourcePaymentId: { not: null } } });
  await db.$transaction([
    db.infertilityCashMovement.create({ data: { shiftId: transferredPayment.shiftId, paymentId: transferredPayment.id, movementType: "REFUND", amount: 25 } }),
    db.infertilityShift.update({ where: { id: transferredPayment.shiftId }, data: { totalRefunded: { increment: 25 }, systemCash: { decrement: 25 } } }),
  ]);
  const todayAfterRefund = (await expect(await g(dashboardPath + "/detailed?ledger=hsi"), 200)).data;
  assert.equal(todayAfterRefund.totalRefunded, 25);
  assert.equal(todayAfterRefund.transferNet, 275);
  assert.equal(todayAfterRefund.netCash, 395);
  assert.equal(todayAfterRefund.shifts.flatMap(shift => shift.refunds).length, 1);
  assert.equal((await expect(await g(dashboardPath + "?ledger=hsi&datePreset=yesterday"), 200)).data.netCash, 0);
  assert.equal((await expect(await g(dashboardPath), 200)).data.netCash, 80, "a refund in HSI does not alter General cash");

  const specialist = await session("receptionist-infertility", "infertility");
  const restricted = (await expect(await specialist.request("infertility", "/api/cash-handover?staffId=" + actor.staffId), 200)).data;
  assert.equal(restricted.general, null);
  assert.equal(restricted.hsi.expected, 0);
  assert.deepEqual(restricted.transfers, []);
  console.log("Validated transaction rollback, concurrent and later replays, receipt lookup, stale transfer protection, archive retention, separate ledgers, and denied-request guidance.");
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
