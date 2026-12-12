import { authorizeAPIRequest } from "@/lib/apiAuthorization";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import {
  validateCSRFToken,
  addCSRFTokenToResponse,
} from "@/lib/csrfProtection";
import { isAdminRole, isReceptionistRole } from "@/lib/roles";
import {
  DOCTOR_RANK_VALUES,
  buildFormattedDoctorName,
  findSimilarDoctors,
  getDoctorRankOrder,
} from "@/lib/doctorRank";
import { prisma } from "@/lib/prisma";

const createDoctorSchema = z.object({
  rank: z.enum(DOCTOR_RANK_VALUES).default("Dr."),
  firstName: z
    .string()
    .trim()
    .min(2, "Doctor's first name must be at least 2 characters")
    .max(80, "Doctor's first name is too long")
    .refine(
      (val) => /[a-zA-Z]{2,}/.test(val),
      "Please enter a valid doctor name",
    ),
  lastName: z
    .string()
    .trim()
    .max(80, "Doctor's last name is too long")
    .optional()
    .default(""),
  departmentId: z
    .number()
    .int()
    .positive()
    .max(2147483647)
    .nullable()
    .optional()
    .default(null),
  phoneNumber: z
    .string()
    .trim()
    .max(30, "Phone number is too long")
    .optional()
    .default(""),
  confirmNotDuplicate: z.boolean().optional().default(false),
});

// ═══════════════════════════════════════════════════════════════
// GET /api/staff/doctors - Get active doctors + self-referred option
// ═══════════════════════════════════════════════════════════════

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserForAPI();
    const authorizationError = await authorizeAPIRequest(
      user,
      "/api/staff/doctors",
      "GET",
    );
    if (authorizationError) return authorizationError;
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Fetch active doctors plus optional "Self" staff entry
    const doctors = await prisma.staff.findMany({
      where: {
        isActive: true,
        OR: [
          { role: { equals: "Doctor", mode: "insensitive" } },
          { role: { equals: "Self", mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        fullName: true,
        role: true,
        specialization: true,
      },
    });

    // Sort by role first (Self, then doctors by rank), then alphabetically
    const sortedDoctors = doctors.sort((a, b) => {
      const roleA = a.role.toLowerCase();
      const roleB = b.role.toLowerCase();

      const isSelfA = roleA === "self";
      const isSelfB = roleB === "self";
      if (isSelfA !== isSelfB) return isSelfA ? -1 : 1;

      const rankA = getDoctorRankOrder(a.fullName);
      const rankB = getDoctorRankOrder(b.fullName);

      if (rankA !== rankB) return rankA - rankB;

      return a.fullName.localeCompare(b.fullName);
    });

    return NextResponse.json({
      success: true,
      data: sortedDoctors,
    });
  } catch (error) {
    console.error("GET /api/staff/doctors error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch doctors",
        message: "Unable to process request",
      },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════
// POST /api/staff/doctors - Create a new Doctor (Receptionist & higher)
// ═══════════════════════════════════════════════════════════════

export async function POST(request: NextRequest) {
  try {
    if (!validateCSRFToken(request)) {
      return NextResponse.json(
        { success: false, error: "Invalid CSRF token" },
        { status: 403 },
      );
    }

    const user = await getAuthenticatedUserForAPI();
    const authorizationError = await authorizeAPIRequest(
      user,
      "/api/staff/doctors",
      "POST",
    );
    if (authorizationError) return authorizationError;
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!isAdminRole(user.role) && !isReceptionistRole(user.role)) {
      return NextResponse.json(
        {
          success: false,
          error: "Only receptionists and administrators can add doctors.",
        },
        { status: 403 },
      );
    }

    const body: unknown = await request.json();
    const validation = createDoctorSchema.safeParse(body);
    if (!validation.success) {
      const firstError =
        Object.values(validation.error.flatten().fieldErrors).flat()[0] ||
        "Please check the doctor details and try again.";
      return NextResponse.json(
        {
          success: false,
          error: firstError,
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const {
      rank,
      firstName: rawFirstName,
      lastName: rawLastName,
      departmentId,
      phoneNumber,
      confirmNotDuplicate,
    } = validation.data;

    // Validate selected department strictly against active hospital departments
    let selectedDepartment: { id: number; name: string } | null = null;
    if (departmentId !== null) {
      selectedDepartment = await prisma.department.findFirst({
        where: { id: departmentId, isActive: true },
        select: { id: true, name: true },
      });
      if (!selectedDepartment) {
        return NextResponse.json(
          {
            success: false,
            error: "Please select a valid hospital department.",
          },
          { status: 400 },
        );
      }
    }

    const formatted = buildFormattedDoctorName(
      rank,
      rawFirstName,
      rawLastName,
    );

    if (!formatted.fullName || formatted.firstName.trim() === rank.trim()) {
      return NextResponse.json(
        { success: false, error: "Please enter the doctor's name." },
        { status: 400 },
      );
    }

    // Check against all existing doctors (active and inactive) to prevent duplicates
    const existingDoctors = await prisma.staff.findMany({
      where: {
        role: { equals: "Doctor", mode: "insensitive" },
      },
      select: {
        id: true,
        fullName: true,
        role: true,
        specialization: true,
        isActive: true,
      },
    });

    const matches = findSimilarDoctors(formatted.fullName, existingDoctors, 5);
    const exactMatch = matches.find((m) => m.matchType === "exact");

    if (exactMatch) {
      return NextResponse.json(
        {
          success: false,
          code: exactMatch.isActive
            ? "DUPLICATE_DOCTOR"
            : "INACTIVE_DUPLICATE_DOCTOR",
          error: exactMatch.isActive
            ? `${exactMatch.fullName} is already in the doctor directory.`
            : `${exactMatch.fullName} already exists in the directory but is currently inactive. Ask an administrator to reactivate them.`,
          matches: matches.filter((m) => m.matchType === "exact"),
        },
        { status: 409 },
      );
    }

    const activeSimilarMatches = matches.filter((m) => m.isActive);
    if (activeSimilarMatches.length > 0 && !confirmNotDuplicate) {
      return NextResponse.json(
        {
          success: false,
          code: "SIMILAR_DOCTOR_FOUND",
          error:
            "A doctor with a very similar name already exists. Please verify whether you meant one of them.",
          matches: activeSimilarMatches,
        },
        { status: 409 },
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const doctor = await tx.staff.create({
        data: {
          firstName: formatted.firstName,
          lastName: formatted.lastName,
          fullName: formatted.fullName,
          role: "Doctor",
          specialization: selectedDepartment?.name ?? null,
          phoneNumber: phoneNumber || null,
          isActive: true,
        },
        select: {
          id: true,
          fullName: true,
          role: true,
          specialization: true,
        },
      });

      if (selectedDepartment) {
        await tx.staffDepartment.create({
          data: {
            staffId: doctor.id,
            departmentId: selectedDepartment.id,
            isPrimary: true,
          },
        });
      }

      await tx.activityLog.create({
        data: {
          userId: user.id,
          action: "STAFF_CREATED",
          description: `Added doctor ${doctor.fullName}${doctor.specialization ? ` (${doctor.specialization})` : ""}`,
          entityType: "Staff",
          entityId: doctor.id,
          sessionId: user.sessionId,
          ipAddress: user.sessionDeviceInfo?.ipAddress,
          deviceFingerprint: user.sessionDeviceInfo?.deviceFingerprint,
          readableFingerprint: user.sessionDeviceInfo?.readableFingerprint,
          deviceType: user.sessionDeviceInfo?.deviceType,
          browserName: user.sessionDeviceInfo?.browserName,
          browserVersion: user.sessionDeviceInfo?.browserVersion,
          osType: user.sessionDeviceInfo?.osType,
        },
      });

      return doctor;
    });

    const response = NextResponse.json(
      {
        success: true,
        data: created,
        message: `${created.fullName} added to the doctor directory`,
      },
      { status: 201 },
    );

    return addCSRFTokenToResponse(request, response);
  } catch (error) {
    console.error("POST /api/staff/doctors error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to add doctor",
        message: "Unable to process request",
      },
      { status: 500 },
    );
  }
}
