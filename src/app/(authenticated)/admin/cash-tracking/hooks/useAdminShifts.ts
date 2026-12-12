import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { useAuth } from "@/app/AuthContext";
import { CashTrackingData, DetailedShift } from "../types";
import type { CashTrackingFilters } from "../store";

export function useAdminShifts(filters: CashTrackingFilters, page: number, pageSize: number) {
  const { user } = useAuth();
  const params = new URLSearchParams();
  if (filters.staffId) params.set("staffId", String(filters.staffId));
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  if (filters.search) params.set("search", filters.search);
  if (filters.status !== "All") params.set("status", filters.status);
  if (filters.includeSystemAdmin) params.set("includeSystemAdmin", "true");
  const scope = params.toString();
  const queryKey = ["admin-shifts", user?.id, user?.role, scope, pageSize, page] as const;
  return useQuery({
    queryKey,
    enabled: !!user,
    // Keep totals and rows onscreen across date/filter/page switches for the same
    // logged-in viewer so switching presets (Today → Last 7 days, etc.) never flashes
    // a skeleton or shifts layout, while never leaking across logins.
    placeholderData: (previous, previousQuery) =>
      queryKey.slice(0, 3).every((part, i) => previousQuery?.queryKey[i] === part) ? previous : undefined,
    queryFn: async (): Promise<CashTrackingData> => {
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));
      const response = await api.get(`/admin/cash-tracking?${params}`);
      return response.data.data;
    },
  });
}

export function useShiftDetails(shiftId: number | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["admin-shift-details", user?.id, user?.role, shiftId],
    queryFn: async (): Promise<DetailedShift> => {
      if (!shiftId) throw new Error("No shift ID provided");
      const response = await api.get(`/admin/cash-tracking/${shiftId}`);
      return response.data.data;
    },
    enabled: !!user && !!shiftId,
  });
}
