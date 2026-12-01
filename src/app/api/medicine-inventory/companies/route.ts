import { publicErrorMessage } from "@/lib/publicError";
import { authorizeAPIRequest } from "@/lib/apiAuthorization";
/**
 * Medicine Companies API Route
 * GET: List all pharmaceutical companies/suppliers
 * POST: Create a new company
 */

import { NextRequest, NextResponse } from "next/server";
import {
  validateCSRFToken,
  addCSRFTokenToResponse,
} from "@/lib/csrfProtection";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import {
  getMedicineCompanies,
  getPaginatedMedicineCompanies,
  createMedicineCompany,
} from "@/services/medicineInventoryService";
import { z } from "zod";

const createCompanySchema = z.object({
  name: z.string().min(1, "Company name is required").max(200),
  address: z.string().max(500).optional(),
  phoneNumber: z.string().max(50).optional(),
});

const companyFiltersSchema = z.object({
  activeOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v !== "false"),
  search: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(20).optional(),
});

// ═══════════════════════════════════════════════════════════════
// GET - List Medicine Companies
// ═══════════════════════════════════════════════════════════════

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserForAPI();
    const authorizationError = await authorizeAPIRequest(user, "/api/medicine-inventory/companies", "GET");
    if (authorizationError) return authorizationError;
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const rawFilters = Object.fromEntries(searchParams.entries());
    const validation = companyFiltersSchema.safeParse(rawFilters);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid query parameters",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const filters = validation.data;

    if (filters.page || filters.limit) {
      const { companies, total, page, limit } =
        await getPaginatedMedicineCompanies({
          activeOnly: filters.activeOnly,
          search: filters.search,
          startDate: filters.startDate,
          endDate: filters.endDate,
          page: filters.page,
          limit: filters.limit,
        });

      return NextResponse.json({
        success: true,
        data: companies,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    }

    const companies = await getMedicineCompanies(
      filters.activeOnly,
      filters.search,
    );

    return NextResponse.json({
      success: true,
      data: companies,
    });
  } catch (error) {
    console.error("GET /api/medicine-inventory/companies error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch medicine companies",
        message: "Unable to process request",
      },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════
// POST - Create Medicine Company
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
    const authorizationError = await authorizeAPIRequest(user, "/api/medicine-inventory/companies", "POST");
    if (authorizationError) return authorizationError;
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const validation = createCompanySchema.safeParse(body);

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

    const company = await createMedicineCompany(validation.data);

    const response = NextResponse.json(
      { success: true, data: company },
      { status: 201 },
    );

    return addCSRFTokenToResponse(request, response);
  } catch (error) {
    console.error("POST /api/medicine-inventory/companies error:", error);

    if (error instanceof Error && error.message.includes("already exists")) {
      return NextResponse.json(
        { success: false, error: publicErrorMessage(error) },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Failed to create medicine company",
        message: "Unable to process request",
      },
      { status: 500 },
    );
  }
}
