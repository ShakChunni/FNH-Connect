import { publicErrorMessage } from "@/lib/publicError";
import { authorizeAPIRequest, parsePositiveIntegerId } from "@/lib/apiAuthorization";
/**
 * Medicine by ID API Route
 * GET: Fetch a single medicine
 * PATCH: Update a medicine (excluding stock)
 */

import { NextRequest, NextResponse } from "next/server";
import {
  validateCSRFToken,
  addCSRFTokenToResponse,
} from "@/lib/csrfProtection";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import { prisma } from "@/lib/prisma";
import {
  updateMedicine,
  transformMedicineForResponse,
} from "@/services/medicineInventoryService";
import { z } from "zod";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const updateMedicineSchema = z.object({
  brandName: z.string().min(1, "Medicine name is required").max(200),
  genericName: z.string().min(1, "Generic name is required").max(200),
  groupId: z.number().int().positive("Group is required"),
  strength: z.string().max(50).optional(),
  dosageForm: z.string().max(50).optional(),
  defaultSalePrice: z.number().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(10),
});

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await getAuthenticatedUserForAPI();
    const authorizationError = await authorizeAPIRequest(user, "/api/medicine-inventory/medicines/[id]", "GET");
    if (authorizationError) return authorizationError;
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id } = await params;
    const medicineId = parsePositiveIntegerId(id);

    if (isNaN(medicineId) || medicineId <= 0) {
      return NextResponse.json(
        { success: false, error: "Invalid medicine ID" },
        { status: 400 },
      );
    }

    const medicine = await prisma.medicine.findUnique({
      where: { id: medicineId },
      select: {
        id: true,
        genericName: true,
        brandName: true,
        strength: true,
        dosageForm: true,
        defaultSalePrice: true,
        currentStock: true,
        lowStockThreshold: true,
        isActive: true,
        createdAt: true,
        group: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!medicine) {
      return NextResponse.json(
        { success: false, error: "Medicine not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: transformMedicineForResponse(medicine),
    });
  } catch (error) {
    console.error(
      "GET /api/medicine-inventory/medicines/[id] error:",
      error,
    );
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch medicine",
        message: "Unable to process request",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    if (!validateCSRFToken(request)) {
      return NextResponse.json(
        { success: false, error: "Invalid CSRF token" },
        { status: 403 },
      );
    }

    const user = await getAuthenticatedUserForAPI();
    const authorizationError = await authorizeAPIRequest(user, "/api/medicine-inventory/medicines/[id]", "PATCH");
    if (authorizationError) return authorizationError;
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id } = await params;
    const medicineId = parsePositiveIntegerId(id);

    if (isNaN(medicineId) || medicineId <= 0) {
      return NextResponse.json(
        { success: false, error: "Invalid medicine ID" },
        { status: 400 },
      );
    }

    const body = await request.json();
    const validation = updateMedicineSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request data",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const updated = await updateMedicine(medicineId, validation.data);
    const transformedData = transformMedicineForResponse(updated);

    const response = NextResponse.json(
      {
        success: true,
        data: transformedData,
        message: "Medicine updated successfully",
      },
      { status: 200 },
    );

    return addCSRFTokenToResponse(request, response);
  } catch (error) {
    console.error("PATCH /api/medicine-inventory/medicines/[id] error:", error);

    if (error instanceof Error) {
      const knownErrors = [
        "already exists",
        "Invalid group",
        "Invalid or inactive medicine",
        "Medicine name is required",
        "Generic name is required",
      ];
      if (knownErrors.some((msg) => error.message.includes(msg))) {
        return NextResponse.json(
          { success: false, error: publicErrorMessage(error) },
          { status: 400 },
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: "Failed to update medicine",
        message: "Unable to process request",
      },
      { status: 500 },
    );
  }
}
