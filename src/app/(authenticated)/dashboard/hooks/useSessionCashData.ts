"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import type {
  DatePreset,
  SessionCashData,
  Department,
  DepartmentFilter,
  ShiftSummary,
  CustomDateRange,
  CashTrackerStaffOption,
  CashLedger,
  ReceptionistCashRow,
} from "../components/SessionCashTracker/types";
import { formatCalendarDateISO } from "@/lib/timezone";

interface SessionCashApiResponse {
  success: boolean;
  data: SessionCashDataResult;
  error?: string;
}

interface UseSessionCashDataOptions {
  ledger: CashLedger;
  datePreset: DatePreset;
  departmentId: DepartmentFilter;
  staffId?: number | null;
  customDateRange?: CustomDateRange | null;
}

export interface SessionCashDataResult extends SessionCashData {
  departments: Department[];
  staffOptions: CashTrackerStaffOption[];
  shiftsCount: number;
  shifts: ShiftSummary[];
  selectedStaffId: number | null;
  canSelectStaff: boolean;
  receptionistBreakdown: ReceptionistCashRow[];
}

export function sessionCashParams({
  ledger,
  datePreset,
  departmentId,
  staffId,
  customDateRange,
}: UseSessionCashDataOptions) {
  const queryParams = new URLSearchParams({ ledger, datePreset });

  if (ledger === "general" && departmentId && departmentId !== "all") {
    queryParams.set("departmentId", departmentId.toString());
  }

  if (staffId) {
    queryParams.set("staffId", staffId.toString());
  }

  // Add custom date range parameters if using custom preset
  if (datePreset === "custom" && customDateRange?.from && customDateRange?.to) {
    queryParams.set("startDate", formatCalendarDateISO(customDateRange.from));
    queryParams.set("endDate", formatCalendarDateISO(customDateRange.to));
  }
  return queryParams.toString();
}

export function useSessionCashData(options: UseSessionCashDataOptions, viewer: { id: number; role: string } | null) {
  const queryParams = sessionCashParams(options);

  const query = useQuery({
    queryKey: ["session-cash", viewer?.id, viewer?.role, queryParams],
    queryFn: async ({ signal }): Promise<SessionCashDataResult> => {
      const response = await api.get<SessionCashApiResponse>(
        `/dashboard/session-cash?${queryParams}`,
        { signal },
      );

      if (!response.data.success) {
        throw new Error(
          response.data.error || "Failed to fetch session cash data",
        );
      }

      return response.data.data;
    },
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
    // Only fetch when we have valid custom range for custom preset
    enabled:
      !!viewer && (options.datePreset !== "custom" ||
        (!!options.customDateRange?.from && !!options.customDateRange?.to)),
  });

  return {
    data: query.data ?? null,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

export default useSessionCashData;
