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

async function session(role = "admin", portal = "general", fullName = "Synthetic Operator") {
  const username = `validation-${randomUUID()}`;
  const password = randomUUID();
  const actor = await db.user.create({ data: {
    username, password: await bcrypt.hash(password, 12), role,
    staff: { create: { firstName: "Synthetic", lastName: "Operator", fullName, role: "Receptionist" } },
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
  const adminOnly = (await expect(await g("/api/dashboard/session-cash?ledger=hsi"), 200)).data;
  assert.equal(adminOnly.netCash, 120, "money taken by an admin is counted");
  assert.deepEqual(adminOnly.receptionistBreakdown.map(row => [row.id, row.netCash]), [[actor.staffId, 120]]);
  const refused = await expect(await g(savePath, "POST", input), 403);
  assert.equal(refused.reason, "portal_required");
  assert.match(refused.error, /Open the matching portal/);
  assert.ok(refused.reference && refused.error.includes(refused.reference));
  assert.equal((await expect(await h(savePath, "POST", input, { "x-csrf-token": "no" }), 403)).reason, "csrf_rejected");

  const createPath = async (paidAmount, send = g, staffId = actor.staffId) => {
    const created = await expect(await send("/api/pathology-patients", "POST", {
      patient: createPatient(`Synthetic pathology ${randomUUID()}`), hospital, guardianInfo: {},
      pathologyInfo: { selectedTests: ["CBC"], testCharge: paidAmount, grandTotal: paidAmount, paidAmount, dueAmount: 0, orderedById: staffId },
    }), 201);
    return created.data.pathologyTest;
  };
  const original = await createPath(300);
  const later = await createPath(80);
  const move = `/api/pathology-patients/${original.id}/transfer`;
  const clerk = await session("receptionist", "general", "Synthetic General Reception");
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
  const hsiDepartment = await db.department.findUniqueOrThrow({ where: { name: "HSI Center" } });
  const infertilityDepartment = await db.department.upsert({ where: { name: "Infertility" }, create: { name: "Infertility" }, update: {} });
  const generalCash = (await expect(await g(dashboardPath + "?ledger=general&staffId=" + actor.staffId), 200)).data;
  const hsiCash = (await expect(await g(dashboardPath + "?ledger=hsi&staffId=" + actor.staffId), 200)).data;
  assert.equal(generalCash.netCash, 80);
  assert.ok(generalCash.departments.some(department => department.name === "Pathology"));
  for (const department of [hsiDepartment, infertilityDepartment]) {
    assert.ok(!generalCash.departments.some(option => option.id === department.id));
    await expect(await g(dashboardPath + "?departmentId=" + department.id), 400);
    await expect(await g(dashboardPath + "/detailed?departmentId=" + department.id), 400);
  }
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
  const todayAfterRefund = (await expect(await g(dashboardPath + "/detailed?ledger=hsi&staffId=" + actor.staffId), 200)).data;
  assert.equal(todayAfterRefund.totalRefunded, 25);
  assert.equal(todayAfterRefund.transferNet, 275);
  assert.equal(todayAfterRefund.netCash, 395);
  assert.equal(todayAfterRefund.shifts.flatMap(shift => shift.refunds).length, 1);
  assert.equal((await expect(await g(dashboardPath + "?ledger=hsi&datePreset=yesterday&staffId=" + actor.staffId), 200)).data.netCash, 0);
  assert.equal((await expect(await g(dashboardPath + "?staffId=" + actor.staffId), 200)).data.netCash, 80, "a refund in HSI does not alter General cash");

  const specialist = await session("receptionist-infertility", "infertility", "Synthetic HSI Reception");
  const restricted = (await expect(await specialist.request("infertility", "/api/cash-handover?staffId=" + actor.staffId), 200)).data;
  assert.equal(restricted.general, null);
  assert.equal(restricted.hsi.expected, 0);
  assert.deepEqual(restricted.transfers, []);

  const generalClerk = (...args) => clerk.request("general", ...args);
  const secondClerk = await session("receptionist", "general", "Synthetic Former Reception");
  const systemAdmin = await session("system-admin", "general");
  await createPath(150, generalClerk, clerk.actor.staffId);
  await createPath(70, (...args) => systemAdmin.request("general", ...args), systemAdmin.actor.staffId);
  const idleAdmin = await session("admin", "general", "Synthetic Idle Admin");
  await createPath(210, (...args) => secondClerk.request("general", ...args), secondClerk.actor.staffId);
  await db.user.update({ where: { id: secondClerk.actor.id }, data: { isActive: false } });
  const clerkShift = await db.shift.findFirstOrThrow({ where: { staffId: clerk.actor.staffId, isActive: true } });
  const todayInDhaka = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  const dhakaMidnight = new Date(todayInDhaka + "T00:00:00+06:00");
  await db.cashMovement.createMany({ data: [
    { shiftId: clerkShift.id, movementType: "REFUND", amount: 15, timestamp: dhakaMidnight },
    { shiftId: clerkShift.id, movementType: "REFUND", amount: 5, timestamp: new Date(dhakaMidnight.getTime() - 1) },
  ] });
  await expect(await specialist.request("infertility", savePath, "POST", {
    ...input,
    requestId: randomUUID(),
    patient: createPatient("Synthetic HSI Cash"),
    investigation: { ...investigation, paidAmount: 200, dueAmount: 700, orderedById: specialist.actor.staffId },
  }), 201);

  for (const send of [g, (...args) => systemAdmin.request("general", ...args)]) {
    const all = (await expect(await send(dashboardPath), 200)).data;
    assert.equal(all.selectedStaffId, null);
    assert.equal(all.staffName, "All staff");
    assert.equal(all.periodLabel, "Today");
    assert.equal(all.totalCollected, 440, "admin takings count; system admin takings do not");
    assert.equal(all.totalRefunded, 15, "midnight is inclusive; previous day is not");
    assert.equal(all.netCash, 425);
    assert.equal(all.transactionCount, 3);
    const rows = new Map(all.receptionistBreakdown.map(row => [row.id, row]));
    assert.deepEqual([...rows.keys()].sort(), [actor.staffId, clerk.actor.staffId, specialist.actor.staffId, secondClerk.actor.staffId].sort());
    assert.equal(rows.get(actor.staffId).netCash, 80);
    assert.equal(rows.has(idleAdmin.actor.staffId), false, "an admin who took no cash is not listed");
    assert.equal(rows.get(clerk.actor.staffId).netCash, 135);
    assert.equal(rows.get(clerk.actor.staffId).hasOpenShift, true);
    assert.equal(rows.get(secondClerk.actor.staffId).isActive, false);
    assert.equal(rows.get(secondClerk.actor.staffId).netCash, 210, "offboarding must not erase cash");
    assert.equal(rows.get(specialist.actor.staffId).netCash, 0);
    const generalDetail = (await expect(await send(dashboardPath + "/detailed?staffId=all"), 200)).data;
    assert.equal(generalDetail.netCash, all.netCash);
    assert.deepEqual(generalDetail.shifts.map(shift => shift.staffName).sort(), ["Synthetic Former Reception", "Synthetic General Reception", "Synthetic Operator"]);
    const hsiAll = (await expect(await send(dashboardPath + "?ledger=hsi"), 200)).data;
    assert.equal(hsiAll.netCash, 595);
    assert.equal(hsiAll.transferNet, 275, "money moved to HSI is counted under the person who collected it");
    assert.equal(hsiAll.receptionistBreakdown.find(row => row.id === specialist.actor.staffId).netCash, 200);
    assert.equal(hsiAll.receptionistBreakdown.find(row => row.id === specialist.actor.staffId).hasOpenShift, true);
    const hsiDetail = (await expect(await send(dashboardPath + "/detailed?ledger=hsi"), 200)).data;
    assert.equal(hsiDetail.netCash, hsiAll.netCash);
    assert.ok(hsiDetail.shifts.some(shift => shift.staffName === "Synthetic HSI Reception"));
  }

  const individual = (await expect(await g(dashboardPath + "?staffId=" + secondClerk.actor.staffId), 200)).data;
  assert.equal(individual.netCash, 210);
  assert.equal(individual.selectedStaffId, secondClerk.actor.staffId);
  assert.deepEqual(individual.receptionistBreakdown, []);
  const filtered = (await expect(await g(dashboardPath + "?departmentId=admission"), 200)).data;
  assert.equal(filtered.netCash, 0, "the General department filter applies to the aggregate");
  const yesterday = (await expect(await g(dashboardPath + "?datePreset=yesterday"), 200)).data;
  assert.equal(yesterday.netCash, -5, "refund-only days remain visible");
  assert.equal(yesterday.receptionistBreakdown.find(row => row.id === clerk.actor.staffId).netCash, -5);

  for (const endpoint of [dashboardPath, dashboardPath + "/detailed"]) {
    await expect(await g(endpoint + "?staffId=invalid"), 400);
    await expect(await g(endpoint + "?staffId=" + systemAdmin.actor.staffId), 404);
    for (const suffix of ["?staffId=all", "?staffId=" + secondClerk.actor.staffId]) {
      const own = (await expect(await generalClerk(endpoint + suffix), 200)).data;
      assert.equal(own.netCash, 135, "a receptionist remains scoped to their own cash");
      assert.equal(own.selectedStaffId, clerk.actor.staffId);
      assert.equal(own.canSelectStaff, false);
      assert.deepEqual(own.receptionistBreakdown ?? [], []);
      assert.deepEqual(own.staffOptions ?? [], []);
    }
  }

  // The workload measures dated records, never current bed use.
  const department = await db.department.findUniqueOrThrow({ where: { name: "Pathology" } });
  const patient = await db.patient.findFirstOrThrow({ where: { createdBy: clerk.actor.staffId } });
  const entry = { patientId: patient.id, departmentId: department.id, doctorId: actor.staffId, createdBy: actor.staffId, lastModifiedBy: actor.staffId };
  await db.admission.createMany({ data: [
    { ...entry, admissionNumber: "SYNTH-ADMISSION-TODAY", dateAdmitted: dhakaMidnight, isDischarged: true, dateDischarged: dhakaMidnight },
    { ...entry, admissionNumber: "SYNTH-ADMISSION-YESTERDAY", dateAdmitted: new Date(dhakaMidnight.getTime() - 1) },
  ] });
  await db.doctorChamberVisit.create({
    data: { ...entry, visitNumber: "SYNTH-CHAMBER-TODAY", visitDate: dhakaMidnight },
  });

  const board = (await expect(await g("/api/dashboard"), 200)).data;
  const groups = new Map(board.workload.map(item => [item.source, item]));
  assert.deepEqual(Array.from(groups, ([source, value]) => [source, value.today]), [
    ["admissions", 1], ["pathology", 4], ["chamber", 1], ["hsi", 4],
  ]);
  assert.equal(groups.get("admissions").recent[0].status, "discharge-logged");
  assert.equal(groups.get("admissions").recent[1].status, "recorded", "an older open admission is just a logged admission");
  assert.equal(groups.get("chamber").recent[0].reference, "SYNTH-CHAMBER-TODAY");
  assert.ok(!groups.get("pathology").recent.some(row => row.id === original.id), "exclude the archived General record after transfer");
  assert.ok(board.patientCreationStats.some(row => row.staffId === clerk.actor.staffId && row.today === 1));
  assert.ok(!JSON.stringify(board).includes("phoneNumber"), "activity does not need patient contact data");
  assert.ok(!JSON.stringify(board).includes("occupancy"));
  const personalBoard = (await expect(await generalClerk("/api/dashboard?recentLimit=1"), 200)).data;
  assert.ok(personalBoard.workload.every(group => group.recent.length <= 1));
  assert.deepEqual(personalBoard.patientCreationStats.map(row => row.staffId), [clerk.actor.staffId]);
  const staffBoard = (await expect(await staffOnly.request("general", "/api/dashboard"), 200)).data;
  assert.ok(!staffBoard.workload.some(group => group.source === "hsi"), "do not send HSI records to General-only staff");
  assert.deepEqual(staffBoard.patientCreationStats.map(row => row.staffId), [staffOnly.actor.staffId]);

  // Equal start times exercise the ID tie-breaker between pages. Decimal
  // shift sums remain global, not a sum of just the displayed records.
  const startTime = new Date(dhakaMidnight.getTime() - 1);
  await db.shift.createMany({ data: Array.from({ length: 27 }, () => ({
    staffId: clerk.actor.staffId, startTime, endTime: dhakaMidnight, isActive: false,
    totalCollected: "100.25", totalRefunded: "0.05", variance: "0.10",
  })) });
  const cashLedger = "/api/admin/cash-tracking";
  const ledgerUrl = cashLedger + "?status=Closed&staffId=" + clerk.actor.staffId;
  const first = (await expect(await g(ledgerUrl), 200)).data;
  assert.deepEqual(first.pagination, { page: 1, pageSize: 25, total: 27, totalPages: 2 });
  assert.equal(first.shifts.length, 25);
  assert.equal(first.summary.totalCollected, 2706.75);
  assert.equal(first.summary.totalRefunded, 1.35);
  assert.equal(first.summary.netCash, 2705.4);
  assert.equal(first.summary.totalVariance, 2.7);
  assert.equal(first.summary.closedShiftsCount, 27);
  assert.equal(first.shifts[0].variance, 0.1, "serialize ledger amounts as numbers");
  const last = (await expect(await g(ledgerUrl + "&page=2"), 200)).data;
  assert.equal(last.shifts.length, 2);
  assert.deepEqual(last.summary, first.summary, "paging must not change any total");
  assert.ok(first.shifts.at(-1).id > last.shifts[0].id, "stable pages for identical timestamps");
  assert.ok(!last.shifts.some(row => first.shifts.some(previous => row.id === previous.id)));
  assert.equal((await expect(await g(ledgerUrl + "&page=100000"), 200)).data.pagination.page, 2);
  const noMatches = (await expect(await g(ledgerUrl + "&startDate=" + todayInDhaka), 200)).data;
  assert.equal(noMatches.pagination.total, 0, "Bangladesh midnight excludes the previous shift date");
  assert.equal(noMatches.summary.netCash, 0);
  assert.deepEqual(noMatches.shifts, []);
  const actorLedger = (await expect(await g(cashLedger + "?staffId=" + actor.staffId + "&pageSize=1"), 200)).data;
  assert.equal(actorLedger.summary.totalCollected, 80, "the General aggregate must not include the transferred collection");
  assert.equal(actorLedger.summary.payments, 1, "do not count the General payment marked as transferred");
  await expect(await g(cashLedger + "?pageSize=101"), 400);
  await expect(await g(cashLedger + "?startDate=2026-02-30"), 400);
  await expect(await generalClerk(cashLedger + "?page=1"), 403);

  // Bill edits. A fresh cashier keeps these shift totals apart from the cash above.
  const cashier = await session("admin", "general", "Synthetic Bill Cashier");
  const billFor = (kind, id) => {
    const hsi = kind === "hsi";
    const model = { admission: db.admission, pathology: db.pathologyTest, hsi: db.infertilityTest }[kind];
    const link = { admission: "admissionId", pathology: "pathologyTestId", hsi: "infertilityTestId" }[kind];
    return async () => {
      const bill = await model.findUniqueOrThrow({ where: { id } });
      const charge = await (hsi ? db.infertilityServiceCharge : db.serviceCharge).findFirstOrThrow({
        where: { [link]: id },
        include: { patientAccount: true, paymentAllocations: { orderBy: { id: "asc" }, include: { payment: { include: { cashMovements: true } } } } },
      });
      const shift = await (hsi ? db.infertilityShift : db.shift).findFirst({ where: { staffId: cashier.actor.staffId, isActive: true } });
      const movements = charge.paymentAllocations.flatMap(row => row.payment.cashMovements).sort((a, b) => a.id - b.id);
      const account = charge.patientAccount;
      return {
        remarks: bill.remarks, total: Number(bill.grandTotal), paid: Number(bill.paidAmount), due: Number(bill.dueAmount), charged: Number(charge.finalAmount),
        payments: charge.paymentAllocations.map(row => Number(row.payment.amount)),
        allocations: charge.paymentAllocations.map(row => Number(row.allocatedAmount)),
        movements: movements.map(row => [row.movementType, Number(row.amount)]),
        // Every movement on the shift, so an unlinked refund cannot go unnoticed.
        shiftMovements: shift ? await (hsi ? db.infertilityCashMovement : db.cashMovement).count({ where: { shiftId: shift.id } }) : 0,
        shift: { cash: Number(shift?.systemCash ?? 0), collected: Number(shift?.totalCollected ?? 0), refunded: Number(shift?.totalRefunded ?? 0) },
        account: { charges: Number(account.totalCharges), paid: Number(account.totalPaid), due: Number(account.totalDue) },
      };
    };
  };
  const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 0.001, `${message}: ${actual} should be ${expected}`);
  const assertCashChange = (before, after, total, paid, collectionType) => {
    const change = paid - before.paid;
    near(after.total, total, "bill total");
    near(after.charged, total, "service charge total");
    near(after.paid, paid, "bill paid");
    near(after.due, total - paid, "bill due");
    assert.deepEqual(after.payments, change > 0 ? [...before.payments, change] : before.payments);
    assert.deepEqual(after.allocations, after.payments);
    assert.deepEqual(after.movements, [...before.movements, [change > 0 ? collectionType : "REFUND", Math.abs(change)]]);
    assert.equal(after.shiftMovements, before.shiftMovements + 1);
    near(after.shift.cash - before.shift.cash, change, "shift cash");
    near(after.shift.collected - before.shift.collected, Math.max(0, change), "shift collected");
    near(after.shift.refunded - before.shift.refunded, Math.max(0, -change), "shift refunded");
    near(after.account.charges - before.account.charges, total - before.total, "account charges");
    near(after.account.paid - before.account.paid, change, "account paid");
    near(after.account.due - before.account.due, after.due - before.due, "account due");
  };
  const conflictMessage = /Another payment was recorded on this bill after you opened it/;
  const checkBillEdits = async ({ state, save, total, amounts: [opened, first, second, reduced], collectionType }) => {
    const start = await state();
    assert.equal(start.paid, opened);
    await expect(await save(first, opened, "collected"), 200);
    const collected = await state();
    assertCashChange(start, collected, total, first, collectionType);

    assert.match((await expect(await save(first, opened, "stale"), 409)).error, conflictMessage);
    assert.deepEqual(await state(), collected, "a stale save must change nothing");

    const race = await Promise.all([save(second, first, "race"), save(second, first, "race")]);
    assert.deepEqual(race.map(reply => reply.status).sort(), [200, 409], "only one of two concurrent payments may be saved");
    const raced = await state();
    assertCashChange(collected, raced, total, second, collectionType);

    await expect(await save(total + 1, second, "overpaid"), 400);
    await expect(await save(-1, second, "negative"), 400);
    assert.deepEqual(await state(), raced, "a rejected payment must change nothing");

    await expect(await save(reduced, second, "refunded"), 200);
    const refunded = await state();
    assertCashChange(raced, refunded, total, reduced, collectionType);
    return refunded;
  };

  const ward = await db.department.upsert({ where: { name: "Synthetic Ward" }, create: { name: "Synthetic Ward" }, update: {} });
  const admit = async (charges) => (await expect(await cashier.request("general", "/api/admissions", "POST", {
    patient: { ...createPatient(`Synthetic admission ${randomUUID()}`), guardianName: "Synthetic Guardian", guardianPhone: "" },
    hospital, departmentId: ward.id, doctorId: actor.staffId, ...charges,
  }), 201)).data;
  const editAdmission = (id, body) => cashier.request("general", `/api/admissions/${id}`, "PATCH", body);

  const admitted = await admit({ paidAmount: 300 });
  assert.equal(admitted.grandTotal, 300, "the synthetic admission fee is 300");
  const admissionState = billFor("admission", admitted.id);
  const beforeCancel = await checkBillEdits({
    state: admissionState, total: 10300, amounts: [300, 5300, 6300, 6000], collectionType: "COLLECTION",
    save: (paidAmount, expectedPaidAmount, remarks) => editAdmission(admitted.id, { serviceCharge: 10000, paidAmount, expectedPaidAmount, remarks }),
  });
  await expect(await editAdmission(admitted.id, { status: "Canceled", expectedPaidAmount: 5300 }), 409);
  assert.deepEqual(await admissionState(), beforeCancel, "a stale cancel must change nothing");
  await expect(await editAdmission(admitted.id, { status: "Canceled", paidAmount: 6000, expectedPaidAmount: 6000 }), 200);
  assertCashChange(beforeCancel, await admissionState(), 0, 0, "COLLECTION");

  // A percentage discount must not leave a sub-cent balance or movement.
  const discounted = await admit({ paidAmount: 0 });
  const discountedState = billFor("admission", discounted.id);
  const discountedCharges = { serviceCharge: 33.33, discountType: "percentage", discountValue: 7.5 };
  const discountedTotal = 308.33;
  await expect(await editAdmission(discounted.id, { ...discountedCharges, paidAmount: discountedTotal, expectedPaidAmount: 0 }), 200);
  const settled = await discountedState();
  assert.deepEqual([settled.total, settled.paid, settled.due], [discountedTotal, discountedTotal, 0]);
  assert.deepEqual(settled.movements, [["COLLECTION", discountedTotal]]);
  await expect(await editAdmission(discounted.id, { ...discountedCharges, paidAmount: discountedTotal, expectedPaidAmount: discountedTotal }), 200);
  assert.deepEqual(await discountedState(), settled, "saving a settled bill again must not move cash");
  await expect(await editAdmission(discounted.id, { ...discountedCharges, paidAmount: 9999 }), 200);
  assert.deepEqual(await discountedState(), settled, "requests without expectedPaidAmount are still limited to the bill total");

  // Discharging from the table sends no bill fields, so the discount must stay.
  await expect(await editAdmission(discounted.id, { status: "Discharged", isDischarged: true }), 200);
  assert.deepEqual(await discountedState(), settled, "a status change must not alter the bill");
  const dischargedAt = new Date("2026-01-02T03:04:05.000Z");
  await db.admission.update({ where: { id: discounted.id }, data: { dateDischarged: dischargedAt } });
  // An old row without a pharmacy link cannot be rebuilt, but must not block a payment.
  const oldRow = await db.admissionMedicineCharge.create({ data: {
    admissionId: discounted.id, medicineId: null, operationName: "Synthetic operation", medicineName: "Synthetic medicine",
    quantity: 1, unitPrice: 0, totalAmount: 0, createdBy: actor.staffId,
  } });
  const oldRows = [{ id: oldRow.id, medicineId: null, packageCode: null, operationName: "Synthetic operation", medicineName: "Synthetic medicine", genericName: null, groupName: null, companyName: null, quantity: 1 }];
  await expect(await editAdmission(discounted.id, {
    serviceCharge: 33.33, discountType: "percentage", discountValue: null, discountAmount: 0, status: "Discharged", isDischarged: true,
    paidAmount: 333.33, expectedPaidAmount: discountedTotal, medicineChargeItems: oldRows,
  }), 200);
  const undiscounted = await db.admission.findUniqueOrThrow({ where: { id: discounted.id }, include: { medicineChargeItems: true } });
  assert.deepEqual([undiscounted.discountValue, Number(undiscounted.discountAmount), Number(undiscounted.grandTotal), Number(undiscounted.dueAmount)], [null, 0, 333.33, 0]);
  assert.deepEqual(undiscounted.dateDischarged, dischargedAt, "a later payment must not move the discharge date");
  assert.deepEqual(undiscounted.medicineChargeItems.map(row => row.id), [oldRow.id], "unchanged medicine rows are left alone");
  await expect(await editAdmission(discounted.id, { medicineChargeItems: [{ ...oldRows[0], quantity: 2 }] }), 400);

  const cashierPath = await createPath(300, (...args) => cashier.request("general", ...args), actor.staffId);
  await checkBillEdits({
    state: billFor("pathology", cashierPath.id), total: 2000, amounts: [300, 1000, 1200, 1100], collectionType: "COLLECTION",
    save: (paidAmount, expectedPaidAmount, remarks) => cashier.request("general", `/api/pathology-patients/${cashierPath.id}`, "PATCH", {
      patient: createPatient("Synthetic pathology edit"), hospital, guardianInfo: {},
      pathologyInfo: { selectedTests: ["CBC"], testCharge: 2000, grandTotal: 2000, paidAmount, expectedPaidAmount, dueAmount: Math.max(0, 2000 - paidAmount), orderedById: actor.staffId, remarks },
    }),
  });

  const cashierTest = await expect(await cashier.request("infertility", testsPath, "POST", { ...investigation, infertilityPatientId: caseId, paidAmount: 100 }, { "Idempotency-Key": randomUUID() }), 201);
  const cashierTestId = cashierTest.data.infertilityTest.id;
  await checkBillEdits({
    state: billFor("hsi", cashierTestId), total: 900, amounts: [100, 500, 600, 550], collectionType: "PAYMENT_RECEIVED",
    save: (paidAmount, expectedPaidAmount, remarks) => cashier.request("infertility", `${testsPath}/${cashierTestId}`, "PATCH", { paidAmount, expectedPaidAmount, remarks }),
  });

  console.log("Validated transaction rollback, concurrent and later replays, receipt lookup, stale transfer protection, archive retention, separate ledgers, and denied-request guidance.");
  console.log("Validated admin-only staff totals and reports, staff drill-down, inactive accounts, Bangladesh day boundaries, and non-admin isolation.");
  console.log("Validated the dashboard workload, activity categories, migrated receipt handling, day boundaries, and role-scoped registration counts.");
  console.log("Validated server-side cash pagination, stable order, full filtered totals, decimal variance, transfer exclusion, and role restrictions.");
  console.log("Validated admission, pathology and HSI bill edits: collection, stale and concurrent saves, overpayment, refund, cancel, and cent rounding.");
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
