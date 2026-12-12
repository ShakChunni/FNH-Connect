import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { useAuth } from "@/app/AuthContext";
import { CashTrackingData, DetailedShift } from "./types";

export function useInfertilityCashTrackingShifts(
  filters: {
  staffId?: number | null;
  startDate?: string;
  endDate?: string;
  status?: string;
  search?: string;
  },
  options: { enabled?: boolean } = {},
) {
  const { user } = useAuth();
  const queryKey = [
    "infertility-cash-tracking-shifts",
    user?.id,
    user?.role,
    filters,
  ] as const;

  return useQuery({
    queryKey,
    placeholderData: (previous, previousQuery) =>
      queryKey
        .slice(0, 3)
        .every((part, i) => previousQuery?.queryKey[i] === part)
        ? previous
        : undefined,
    queryFn: async (): Promise<CashTrackingData> => {
      const params = new URLSearchParams();
      if (filters.staffId) params.append("staffId", filters.staffId.toString());
      if (filters.startDate) params.append("startDate", filters.startDate);
      if (filters.endDate) params.append("endDate", filters.endDate);
      if (filters.search) params.append("search", filters.search);
      if (filters.status && filters.status !== "All")
        params.append("status", filters.status);

      const response = await api.get(
        `/infertility/cash-tracking?${params.toString()}`
      );
      return response.data.data;
    },
    enabled: Boolean(user) && (options.enabled ?? true),
  });
}

export function useInfertilityCashTrackingShiftDetails(shiftId: number | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [
      "infertility-cash-tracking-shift-details",
      user?.id,
      user?.role,
      shiftId,
    ],
    queryFn: async (): Promise<DetailedShift> => {
      if (!shiftId) throw new Error("No shift ID provided");
      const response = await api.get(`/infertility/cash-tracking/${shiftId}`);
      return response.data.shift;
    },
    enabled: Boolean(user) && !!shiftId,
  });
}
