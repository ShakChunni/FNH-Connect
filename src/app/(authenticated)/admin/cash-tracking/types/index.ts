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

export interface CashTrackingStaffOption {
  id: number;
  fullName: string;
  role: string;
}

export interface CashTrackingFilterOptions {
  staff: CashTrackingStaffOption[];
}

export interface CashTrackingData {
  shifts: AdminShift[];
  summary: CashTrackingSummary;
  filterOptions: CashTrackingFilterOptions;
  pagination: { page: number; pageSize: number; totalPages: number; total: number };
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
        admission?: {
          doctor?: {
            id: number;
            fullName: string;
          };
        } | null;
        pathologyTest?: {
          orderedBy?: {
            id: number;
            fullName: string;
          };
        } | null;
      };
    }>;
  };
  /** Populated server-side for historical refunds that lack a payment link */
  _refundSource?: {
    patient: {
      id: number;
      fullName: string;
      phoneNumber: string | null;
    };
    department: {
      id: number;
      name: string;
    };
    serviceName: string;
    serviceType: string;
    registrationId: string;
  };
}

export interface DetailedShift extends AdminShift {
  cashMovements: CashMovementDetail[];
}
