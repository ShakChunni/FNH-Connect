import React from "react";
import { splitAdmissionPayment } from "@/lib/admissionCollection";
import { PatientNameButton, tableAction } from "@/components/ui/TableParts";
import { Edit2, Printer, FileText } from "lucide-react";
import {
  AdmissionPatientData,
  ADMISSION_STATUS_OPTIONS,
  AdmissionStatus,
} from "../../../types";
import { TableHeader, formatCurrency, formatDateWithTime } from "../utils";
import {
  generateAdmissionReceipt,
  generateAdmissionInvoice,
} from "../../../utils/generateReceipt";
import { useAuth } from "@/app/AuthContext";
import { printErrorMessage } from "@/lib/printPreview";
import { useNotification } from "@/hooks/useNotification";
import { StatusBadge } from "@/components/ui/StatusBadge";
import StatusDropdown from "./StatusDropdown";

/** Status pill: shared tone, display label from ADMISSION_STATUS_OPTIONS. */
export const AdmissionStatusBadge: React.FC<{ status: string }> = ({
  status,
}) => {
  const option = ADMISSION_STATUS_OPTIONS.find((o) => o.value === status);
  return (
    <StatusBadge
      status={status}
      tone={option?.tone}
      label={option?.label ?? status}
    />
  );
};

/** Slimmer in the table so the money columns fit. Cards on phones keep the full size. */
const COMPACT = "md:size-8";

interface AdmissionRowActionsProps {
  row: AdmissionPatientData;
  onEdit?: (patient: AdmissionPatientData) => void;
  onStatusChange?: (patientId: number, newStatus: AdmissionStatus) => void;
  isStatusUpdating?: boolean;
}

/** Status, edit and print actions. Shared by the desktop table and the mobile cards. */
export const AdmissionRowActions: React.FC<AdmissionRowActionsProps> = ({
  row,
  onEdit,
  onStatusChange,
  isStatusUpdating = false,
}) => {
  const { user } = useAuth();
  const { showNotification } = useNotification();

  return (
    <div className="flex items-center gap-1.5 md:gap-1">
      <StatusDropdown
        currentStatus={row.status}
        onStatusChange={(newStatus) => onStatusChange?.(row.id, newStatus)}
        isUpdating={isStatusUpdating}
      />

      <button
        type="button"
        onClick={() => onEdit?.(row)}
        className={`${tableAction.primary} ${COMPACT}`}
        title="Edit admission"
        aria-label="Edit admission"
      >
        <Edit2 size={16} />
      </button>

      <button
        type="button"
        onClick={() => {
          void generateAdmissionReceipt(row, user?.fullName || "Staff").catch((error) => {
            showNotification(printErrorMessage(error), "error");
          });
        }}
        className={`${tableAction.soft} ${COMPACT}`}
        title="Print Admission Receipt"
        aria-label="Print admission receipt"
      >
        <Printer size={16} />
      </button>

      <button
        type="button"
        onClick={() => {
          void generateAdmissionInvoice(row, user?.fullName || "Staff").catch((error) => {
            showNotification(printErrorMessage(error), "error");
          });
        }}
        className={`${tableAction.soft} ${COMPACT}`}
        title="Print Full Invoice"
        aria-label="Print full invoice"
      >
        <FileText size={16} />
      </button>
    </div>
  );
};

interface TableRowProps {
  row: AdmissionPatientData;
  index: number;
  headers: TableHeader[];
  onEdit?: (patient: AdmissionPatientData) => void;
  onPatientClick?: (patient: AdmissionPatientData) => void;
  onStatusChange?: (patientId: number, newStatus: AdmissionStatus) => void;
  isStatusUpdating?: boolean;
}

const TableRow: React.FC<TableRowProps> = ({
  row,
  index,
  headers,
  onEdit,
  onPatientClick,
  onStatusChange,
  isStatusUpdating = false,
}) => {
  const FIRST_COL_WIDTH = "w-[44px] min-w-[44px]";
  const SECOND_COL_WIDTH = "w-[160px] min-w-[160px]";
  const THIRD_COL_WIDTH = "w-[172px] min-w-[172px]";

  const getCellClasses = (headerIndex: number) => {
    const baseClasses =
      "px-2 py-2 sm:px-3 sm:py-3 md:px-2 md:py-4 text-[13px] text-slate-900 whitespace-nowrap transition-colors";

    if (headerIndex === 0) {
      return `${baseClasses} ${FIRST_COL_WIDTH} lg:sticky lg:z-10 lg:left-0 lg:bg-white`;
    }
    if (headerIndex === 1) {
      return `${baseClasses} ${SECOND_COL_WIDTH} lg:sticky lg:z-10 lg:left-[44px] lg:bg-white`;
    }
    if (headerIndex === 2) {
      return `${baseClasses} ${THIRD_COL_WIDTH} lg:sticky lg:z-10 lg:left-[204px] lg:shadow-[1px_0_0_#e2e8f0] lg:bg-white`;
    }
    return baseClasses;
  };

  const renderCellContent = (header: TableHeader) => {
    switch (header.key) {
      case "id":
        return (
          <span className="font-semibold text-fnh-navy tabular-nums">
            {index}
          </span>
        );

      case "patientFullName":
        return (
          <div className="whitespace-normal font-medium">
            <PatientNameButton name={row.patientFullName} onClick={() => onPatientClick?.(row)} />
            <div className="text-xs text-slate-500 leading-none mt-0.5">
              {row.patientGender}
              {row.patientAge ? `, ${row.patientAge}y` : ""}
            </div>
          </div>
        );

      case "admissionNumber":
        return (
          <div>
            <span className="font-mono tabular-nums text-fnh-navy">
              {row.admissionNumber}
            </span>
            <div className="max-w-36 whitespace-normal text-xs text-slate-500">
              {row.departmentName}
            </div>
          </div>
        );

      case "doctorName":
        return (
          <div className="min-w-24 max-w-44 whitespace-normal">
            <span className="text-slate-700">{row.doctorName}</span>
            {row.doctorSpecialization && (
              <div className="text-xs text-slate-500">
                {row.doctorSpecialization}
              </div>
            )}
          </div>
        );

      case "status":
        return <AdmissionStatusBadge status={row.status} />;

      case "grandTotal":
        return (
          <span className="font-semibold tabular-nums text-emerald-700">
            {formatCurrency(row.grandTotal)}
          </span>
        );

      case "paidAmount":
        return (
          <span className="font-semibold tabular-nums text-blue-600">
            {formatCurrency(row.paidAmount)}
          </span>
        );

      case "discharge": {
        const { discharge } = splitAdmissionPayment(row);
        return (
          <span
            title="Everything collected apart from the admission fee"
            className={`font-semibold tabular-nums ${discharge > 0 ? "text-clinic-ink" : "text-slate-500"}`}
          >
            {formatCurrency(discharge)}
          </span>
        );
      }

      case "dueAmount":
        return (
          <span
            className={`font-semibold tabular-nums ${
              row.dueAmount > 0 ? "text-red-600" : "text-slate-500"
            }`}
          >
            {formatCurrency(row.dueAmount)}
          </span>
        );

      case "dateAdmitted":
        return formatDateWithTime(row.dateAdmitted);

      case "actions":
        return (
          <AdmissionRowActions
            row={row}
            onEdit={onEdit}
            onStatusChange={onStatusChange}
            isStatusUpdating={isStatusUpdating}
          />
        );

      default:
        {
          const value = row[header.key as keyof AdmissionPatientData];

          if (value === null || value === undefined || value === "") {
            return "N/A";
          }

          if (typeof value === "string" || typeof value === "number") {
            return value;
          }

          if (typeof value === "boolean") {
            return value ? "Yes" : "No";
          }

          return "N/A";
        }
    }
  };

  return (
    <tr className="group">
      {headers.map((header, headerIndex) => (
        <td key={header.key} className={getCellClasses(headerIndex)}>
          {renderCellContent(header)}
        </td>
      ))}
    </tr>
  );
};

export default React.memo(TableRow);
