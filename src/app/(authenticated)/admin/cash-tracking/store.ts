import { create } from "zustand";
import { DEFAULT_CASH_PAGE_SIZE } from "@/lib/cashTrackingPage";

export interface CashTrackingFilters {
  status: string;
  search: string;
  startDate: string;
  endDate: string;
  staffId: number | null;
  includeSystemAdmin: boolean;
}

interface CashTrackingState {
  filters: CashTrackingFilters;
  selectedShiftId: number | null;
  page: number;
  pageSize: number;
  setFilters: (filters: Partial<CashTrackingFilters>) => void;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  resetFilters: () => void;
  setSelectedShiftId: (id: number | null) => void;
}

const defaultFilters: CashTrackingFilters = { status: "All", search: "", startDate: "", endDate: "", staffId: null, includeSystemAdmin: false };

export const useCashTrackingStore = create<CashTrackingState>((set) => ({
  filters: defaultFilters,
  page: 1,
  pageSize: DEFAULT_CASH_PAGE_SIZE,
  selectedShiftId: null,
  setFilters: (filters) => set(state => ({ filters: { ...state.filters, ...filters }, page: 1 })),
  setPage: (page) => set({ page }),
  setPageSize: (pageSize) => set({ pageSize, page: 1 }),
  resetFilters: () => set({ filters: defaultFilters, page: 1 }),
  setSelectedShiftId: (id) => set({ selectedShiftId: id }),
}));
