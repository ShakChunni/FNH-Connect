export interface AdminShift {
  id: number;
  staffId: number;
  startTime: string;
  endTime: string | null;
  isActive: boolean;
  openingCash: number;
  closingCash: number;
  systemCash: number;
  variance: number;
  totalCollected: number;
  totalRefunded: number;
  notes: string | null;
  staff: {
    id: number;
    fullName: string;
    role: string;
  };
  _count: {
    payments: number;
    cashMovements: number;
  };
}

export interface CashTrackingSummary {
  totalCollected: number;
  totalRefunded: number;
  netCash: number;
  totalVariance: number;
  activeShiftsCount: number;
  closedShiftsCount: number;
  totalShifts: number;
  payments: number;
  cashMovements: number;
}

export interface CashTrackingPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface CashTrackingFilterOptions {
  staff: Array<{ id: number; fullName: string; role: string }>;
}

export interface CashTrackingData {
  shifts: AdminShift[];
  summary: CashTrackingSummary;
  pagination: CashTrackingPagination;
  filterOptions: CashTrackingFilterOptions;
}

export interface CashMovementDetail {
  id: number;
  shiftId: number;
  amount: number;
  movementType: string;
  description: string | null;
  timestamp: string;
  paymentId: number | null;
  payment?: {
    receiptNumber: string;
    patientAccount: {
      patient: {
        id: number;
        fullName: string;
        phoneNumber: string;
      };
    };
    paymentAllocations?: Array<{
      allocatedAmount: number;
      serviceCharge: {
        serviceName: string;
        serviceType: string;
        department: {
          id: number;
          name: string;
        };
        infertilityTest?: {
          orderedBy?: {
            id: number;
            fullName: string;
          };
        } | null;
      };
    }>;
  };
}

export interface DetailedShift extends AdminShift {
  cashMovements: CashMovementDetail[];
}
