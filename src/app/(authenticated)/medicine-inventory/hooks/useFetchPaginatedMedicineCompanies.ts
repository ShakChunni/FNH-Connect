import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { useAuth } from "@/app/AuthContext";
import type { MedicineCompany } from "../types";

interface CompaniesResponse {
  success: boolean;
  data: MedicineCompany[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  error?: string;
}

export interface CompanyFilters {
  search?: string;
  activeOnly?: boolean;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedCompanies {
  data: MedicineCompany[];
  total: number;
  totalPages: number;
  currentPage: number;
  limit: number;
}

export function useFetchPaginatedMedicineCompanies(
  filters: CompanyFilters = {},
) {
  const { user } = useAuth();
  const queryKey = [
    "medicine-inventory",
    "companies",
    "paginated",
    user?.id,
    user?.role,
    filters,
  ] as const;

  return useQuery({
    queryKey,
    enabled: !!user,
    placeholderData: (previous, previousQuery) =>
      queryKey
        .slice(0, 5)
        .every((part, i) => previousQuery?.queryKey[i] === part)
        ? previous
        : undefined,
    queryFn: async (): Promise<PaginatedCompanies> => {
      const params = new URLSearchParams();
      params.append("activeOnly", String(filters.activeOnly !== false));

      if (filters.search) {
        params.append("search", filters.search);
      }

      if (filters.startDate) {
        params.append("startDate", filters.startDate);
      }

      if (filters.endDate) {
        params.append("endDate", filters.endDate);
      }

      if (filters.page) {
        params.append("page", filters.page.toString());
      }

      if (filters.limit) {
        params.append("limit", filters.limit.toString());
      }

      const response = await api.get<CompaniesResponse>(
        `/medicine-inventory/companies?${params.toString()}`,
      );

      if (!response.data.success) {
        throw new Error(response.data.error || "Failed to fetch companies");
      }

      return {
        data: response.data.data || [],
        total: response.data.pagination.total,
        totalPages: response.data.pagination.totalPages,
        currentPage: response.data.pagination.page,
        limit: response.data.pagination.limit,
      };
    },

    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: (failureCount, error) => {
      if (error instanceof Error && error.message.includes("401")) {
        return false;
      }
      return failureCount < 2;
    },
    refetchOnWindowFocus: false,
    refetchOnMount: true,
  });
}
