"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { useAuth } from "@/app/AuthContext";
import type {
  PatientData,
  PatientFilters,
  PatientsApiResponse,
  PatientUpdateRequest,
} from "../types";

// ============================================
// Paginated Response Type
// ============================================

export interface PaginatedPatients {
  data: PatientData[];
  total: number;
  totalPages: number;
  currentPage: number;
}

// ============================================
// Fetch All Patients Hook
// ============================================

export function useFetchPatients(filters: PatientFilters = {}) {
  const { user } = useAuth();
  const queryKey = [
    "patients",
    user?.id,
    user?.role,
    Boolean(filters.infertilityOnly),
    filters,
  ] as const;

  return useQuery({
    queryKey,
    enabled: !!user,
    placeholderData: (previous, previousQuery) =>
      queryKey
        .slice(0, 4)
        .every((part, i) => previousQuery?.queryKey[i] === part)
        ? previous
        : undefined,
    queryFn: async (): Promise<PaginatedPatients> => {
      const params = new URLSearchParams();

      if (filters.search) {
        params.append("search", filters.search);
      }
      if (filters.startDate) {
        params.append("startDate", filters.startDate);
      }
      if (filters.endDate) {
        params.append("endDate", filters.endDate);
      }
      if (filters.infertilityOnly) {
        params.append("infertilityOnly", "true");
      }
      // Add pagination params
      if (filters.page) {
        params.append("page", filters.page.toString());
      }
      if (filters.limit) {
        params.append("limit", filters.limit.toString());
      }

      const queryString = params.toString();
      const url = `/patient-records${queryString ? `?${queryString}` : ""}`;

      const response = await api.get<PatientsApiResponse>(url);

      if (!response.data.success) {
        throw new Error(response.data.error || "Failed to fetch patients");
      }

      return {
        data: response.data.data,
        total: response.data.total,
        totalPages: response.data.pagination?.totalPages ?? 1,
        currentPage: response.data.pagination?.page ?? 1,
      };
    },
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  });
}

// ============================================
// Update Patient Hook
// ============================================

export function useUpdatePatient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: number;
      data: PatientUpdateRequest;
    }) => {
      const response = await api.patch(`/patient-records/${id}`, data);

      if (!response.data.success) {
        throw new Error(response.data.error || "Failed to update patient");
      }

      return response.data.data;
    },
    onSuccess: () => {
      // Invalidate patients query to refetch
      queryClient.invalidateQueries({ queryKey: ["patients"] });
    },
  });
}

export default useFetchPatients;
