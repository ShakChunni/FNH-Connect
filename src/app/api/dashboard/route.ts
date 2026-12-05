import { NextRequest, NextResponse } from "next/server";
import { authorizeAPIRequest } from "@/lib/apiAuthorization";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import { getDashboardSources } from "@/lib/dashboardWorkspaces";
import { prisma } from "@/lib/prisma";
import { isAdminRole } from "@/lib/roles";
import { getBDTDayBounds } from "@/lib/timezone";
import type { DashboardData, DashboardSource, DashboardWorkload, PatientCreationStat } from "@/app/(authenticated)/dashboard/types";

type Range = { gte: Date; lt: Date };
const patientName = { select: { fullName: true } } as const;

async function getWorkload(source: DashboardSource, today: Range, take: number): Promise<DashboardWorkload> {
  switch (source) {
    case "admissions": {
      const [count, rows] = await Promise.all([
        prisma.admission.count({ where: { dateAdmitted: today } }),
        prisma.admission.findMany({
          take,
          orderBy: [{ dateAdmitted: "desc" }, { id: "desc" }],
          select: { id: true, admissionNumber: true, dateAdmitted: true, isDischarged: true, patient: patientName, department: { select: { name: true } } },
        }),
      ]);
      return {
        source, today: count,
        recent: rows.map(row => ({
          id: row.id, source, name: row.patient.fullName, reference: row.admissionNumber, date: row.dateAdmitted.toISOString(),
          department: row.department.name, status: row.isDischarged ? "discharge-logged" : "recorded",
        })),
      };
    }
    case "pathology": {
      // A receipt moved to HSI must not also be counted as a General order.
      const scope = { migratedToInfertility: false };
      const [count, rows] = await Promise.all([
        prisma.pathologyTest.count({ where: { ...scope, testDate: today } }),
        prisma.pathologyTest.findMany({
          where: scope, take,
          orderBy: [{ testDate: "desc" }, { id: "desc" }],
          select: { id: true, testNumber: true, testDate: true, isCompleted: true, patient: patientName },
        }),
      ]);
      return {
        source, today: count,
        recent: rows.map(row => ({
          id: row.id, source, name: row.patient.fullName, reference: row.testNumber, date: row.testDate.toISOString(),
          status: row.isCompleted ? "report-complete" : "report-open",
        })),
      };
    }
    case "chamber": {
      const [count, rows] = await Promise.all([
        prisma.doctorChamberVisit.count({ where: { visitDate: today } }),
        prisma.doctorChamberVisit.findMany({
          take,
          orderBy: [{ visitDate: "desc" }, { id: "desc" }],
          select: { id: true, visitNumber: true, visitDate: true, patient: patientName },
        }),
      ]);
      return {
        source, today: count,
        recent: rows.map(row => ({
          id: row.id, source, name: row.patient.fullName, reference: row.visitNumber, date: row.visitDate.toISOString(), status: "recorded",
        })),
      };
    }
    case "hsi": {
      const scope = { isMigrationSuperseded: false };
      const [count, rows] = await Promise.all([
        prisma.infertilityTest.count({ where: { ...scope, testDate: today } }),
        prisma.infertilityTest.findMany({
          where: scope, take,
          orderBy: [{ testDate: "desc" }, { id: "desc" }],
          select: {
            id: true, testNumber: true, testDate: true, isCompleted: true,
            infertilityPatient: { select: { patient: patientName } },
          },
        }),
      ]);
      return {
        source, today: count,
        recent: rows.map(row => ({
          id: row.id, source, name: row.infertilityPatient.patient.fullName, reference: row.testNumber, date: row.testDate.toISOString(),
          status: row.isCompleted ? "report-complete" : "report-open",
        })),
      };
    }
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

async function getPatientCreationStats(
  user: { staffId: number; fullName: string; role: string },
  today: Range,
): Promise<PatientCreationStat[]> {
  const allStaff = isAdminRole(user.role);
  const byStaff = allStaff ? {} : { createdBy: user.staffId };
  const rangeFrom = (days: number) => ({ gte: new Date(today.gte.getTime() - (days - 1) * DAY_MS), lt: today.lt });
  const grouped = (createdAt?: Range) => prisma.patient.groupBy({
    by: ["createdBy"], where: { ...byStaff, createdAt }, _count: { _all: true },
  });
  const [allTime, last30Days, last7Days, createdToday] = await Promise.all([
    grouped(), grouped(rangeFrom(30)), grouped(rangeFrom(7)), grouped(today),
  ]);
  const totals = new Map(allTime.map(row => [row.createdBy, row._count._all]));
  if (!allStaff) totals.set(user.staffId, totals.get(user.staffId) ?? 0);
  const mapCounts = (rows: typeof allTime) => new Map(rows.map(row => [row.createdBy, row._count._all]));
  const month = mapCounts(last30Days);
  const week = mapCounts(last7Days);
  const day = mapCounts(createdToday);
  const staffIds = Array.from(totals.keys());
  const names = allStaff && staffIds.length > 0
    ? await prisma.staff.findMany({ where: { id: { in: staffIds } }, select: { id: true, fullName: true } })
    : [{ id: user.staffId, fullName: user.fullName }];
  const nameById = new Map(names.map(staff => [staff.id, staff.fullName]));

  return staffIds.map(staffId => ({
    staffId, staffName: nameById.get(staffId) ?? `Staff #${staffId}`,
    today: day.get(staffId) ?? 0, last7Days: week.get(staffId) ?? 0,
    last30Days: month.get(staffId) ?? 0, allTime: totals.get(staffId) ?? 0,
  }));
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserForAPI();
    const denied = await authorizeAPIRequest(user, "/api/dashboard", "GET");
    if (denied) return denied;
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });

    const requested = Number(request.nextUrl.searchParams.get("recentLimit") ?? 6);
    const take = Number.isInteger(requested) && requested > 0 ? Math.min(requested, 10) : 6;
    const now = new Date();
    const { startDate, endDate } = getBDTDayBounds(now);
    const today = { gte: startDate, lt: endDate };
    const [workload, patientCreationStats] = await Promise.all([
      Promise.all(getDashboardSources(user.role).map(source => getWorkload(source, today, take))),
      getPatientCreationStats(user, today),
    ]);
    const data: DashboardData = { snapshotAt: now.toISOString(), workload, patientCreationStats };
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[Dashboard API] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch dashboard data" }, { status: 500 });
  }
}
