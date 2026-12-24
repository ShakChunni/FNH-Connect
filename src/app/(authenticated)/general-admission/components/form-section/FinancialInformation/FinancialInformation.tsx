/**
 * Bill & payment section
 *
 * Charges on the left, money received on the right. Medicine rows are managed
 * by the `MedicineInformation` section; the medicine charge only appears for
 * admissions with `medicineBillingEnabled`, because it is always zero otherwise.
 */

import React, { useId } from "react";
import { AlertCircle, Lock, Wallet } from "lucide-react";
import { ClinicalSectionHeading } from "@/components/ui/ClinicalFormPieces";
import NumberInput from "@/components/form-sections/Fields/NumberInput";
import { PaymentCollection } from "@/components/form-sections/PaymentCollection";
import { formatTaka } from "@/lib/paymentCollection";
import {
  useAdmissionAlreadyPaid,
  useAdmissionFinancialData,
  useAdmissionInfo,
  useAdmissionActions,
  useAdmissionMedicineChargeItems,
} from "../../../stores";
import type { FinancialData } from "../../../types";
import { SEAT_NUMBER_INPUT_ID } from "../AdmissionStatus/AdmissionStatusSection";

const tileClassName =
  "block min-w-0 rounded-xl border-2 px-3 pb-2 pt-2.5 transition-colors";
const tileLabelClassName = "block truncate text-xs font-semibold sm:text-[13px]";
const tileInputClassName =
  "h-9 w-full min-w-0 bg-transparent text-lg font-bold tabular-nums text-slate-900 outline-none placeholder:font-medium placeholder:text-slate-400 disabled:cursor-not-allowed disabled:text-slate-500";
const groupTitleClassName = "mb-2 text-sm font-semibold text-slate-900";
const gridClassName = "grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3";

/** A box with an amount stands out, so staff can see at a glance what is charged. */
const tileTone = (isFilled: boolean, isLocked: boolean) =>
  isLocked
    ? "border-slate-200 bg-slate-100"
    : `cursor-text focus-within:border-clinic focus-within:ring-2 focus-within:ring-clinic/20 ${
        isFilled
          ? "border-clinic bg-clinic-soft"
          : "border-slate-300 bg-white hover:border-slate-400"
      }`;

interface ChargeTileProps {
  label: string;
  value: number;
  onChange: (amount: number) => void;
  disabled: boolean;
  readOnly?: boolean;
  hint?: string;
  describedBy?: string;
  className?: string;
}

const ChargeTile: React.FC<ChargeTileProps> = ({
  label,
  value,
  onChange,
  disabled,
  readOnly = false,
  hint,
  describedBy,
  className = "",
}) => (
  <label
    className={`${tileClassName} ${tileTone(value > 0, disabled || readOnly)} ${className}`}
  >
    <span
      className={`${tileLabelClassName} ${value > 0 ? "text-clinic-ink" : "text-slate-600"}`}
    >
      {label}
      {hint && <span className="font-normal text-slate-500"> ({hint})</span>}
    </span>
    <span className="flex items-center gap-1.5">
      <span aria-hidden className="text-lg font-medium text-slate-500">
        ৳
      </span>
      <NumberInput
        className={tileInputClassName}
        value={value || ""}
        onChange={(event) => {
          const amount = Number(event.target.value);
          if (Number.isFinite(amount)) onChange(Math.max(0, amount));
        }}
        placeholder="0"
        min="0"
        step="any"
        inputMode="decimal"
        disabled={disabled}
        readOnly={readOnly}
        aria-describedby={describedBy}
      />
    </span>
  </label>
);

type ChargeKey =
  | "serviceCharge"
  | "seatRent"
  | "doctorCharge"
  | "otherCharges"
  | "otCharge"
  | "surgeonCharge"
  | "anesthesiaFee"
  | "assistantDoctorFee"
  | "medicineCharge";

const HOSPITAL_CHARGES: ReadonlyArray<{ key: ChargeKey; label: string }> = [
  { key: "serviceCharge", label: "Service" },
  { key: "seatRent", label: "Room / seat rent" },
  { key: "doctorCharge", label: "Doctor" },
];

const OPERATION_CHARGES: ReadonlyArray<{ key: ChargeKey; label: string }> = [
  { key: "otCharge", label: "OT (theatre)" },
  { key: "surgeonCharge", label: "Surgeon" },
  { key: "anesthesiaFee", label: "Anesthesia" },
  { key: "assistantDoctorFee", label: "Assistant doctor" },
];

const DISCOUNT_TYPES = [
  { type: "percentage", symbol: "%", name: "Discount in percent" },
  { type: "value", symbol: "৳", name: "Discount in taka" },
] as const;

interface FinancialInformationProps {
  medicineBillingEnabled: boolean;
}

const FinancialInformation: React.FC<FinancialInformationProps> = ({
  medicineBillingEnabled,
}) => {
  const financialData: FinancialData = useAdmissionFinancialData();
  const alreadyPaid = useAdmissionAlreadyPaid();
  const admissionInfo = useAdmissionInfo();
  const medicineChargeItems = useAdmissionMedicineChargeItems();
  const { setCharge, setDiscount, setPaidAmount } = useAdmissionActions();
  const discountId = useId();

  const isCanceled = admissionInfo.status === "Canceled";
  const hasItemizedMedicines = medicineChargeItems.length > 0;
  const isRoomMissing =
    financialData.seatRent > 0 && !admissionInfo.seatNumber;
  const discountType = financialData.discountType || "value";

  const roomNoteId = `${discountId}-room`;

  const renderCharge = ({ key, label }: { key: ChargeKey; label: string }) => (
    <ChargeTile
      key={key}
      label={label}
      value={financialData[key]}
      onChange={(amount) => setCharge(key, amount)}
      disabled={isCanceled}
      describedBy={
        key === "seatRent" && isRoomMissing ? roomNoteId : undefined
      }
    />
  );

  return (
    <div>
      <ClinicalSectionHeading icon={Wallet} title="Bill & payment" />

      {isCanceled && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong className="font-semibold">Admission canceled.</strong> All
            charges are ৳0.
            {alreadyPaid
              ? ` The ${formatTaka(alreadyPaid)} already paid will be recorded as a refund when you save. Give this money back to the patient.`
              : null}
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-6">
        <div className="min-w-0 space-y-5">
          <fieldset className="min-w-0">
            <legend className={groupTitleClassName}>Hospital charges</legend>
            <div className={gridClassName}>
              <div className={`${tileClassName} border-clinic-line bg-slate-100`}>
                <span className={`${tileLabelClassName} text-slate-600`}>
                  Admission fee
                </span>
                <span className="flex h-9 items-center justify-between gap-2 text-lg font-bold tabular-nums text-slate-900">
                  {formatTaka(financialData.admissionFee)}
                  <Lock aria-label="Fixed" className="size-4 text-slate-500" />
                </span>
              </div>
              {HOSPITAL_CHARGES.map(renderCharge)}
            </div>
            {isRoomMissing && (
              <p
                id={roomNoteId}
                className="mt-2 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
              >
                <AlertCircle aria-hidden className="size-4 shrink-0" />
                <span>
                  Room number is missing.{" "}
                  <button
                    type="button"
                    onClick={() =>
                      document.getElementById(SEAT_NUMBER_INPUT_ID)?.focus()
                    }
                    className="min-h-6 font-semibold underline underline-offset-2"
                  >
                    Enter room number
                  </button>
                </span>
              </p>
            )}
          </fieldset>

          <fieldset className="min-w-0">
            <legend className={groupTitleClassName}>Operation charges</legend>
            <div className={gridClassName}>
              {OPERATION_CHARGES.map(renderCharge)}
            </div>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className={groupTitleClassName}>Other and discount</legend>
            <div className={gridClassName}>
              <ChargeTile
                label="Other charges"
                value={financialData.otherCharges}
                onChange={(amount) => setCharge("otherCharges", amount)}
                disabled={isCanceled}
                className={medicineBillingEnabled ? "" : "col-span-2"}
              />
              {medicineBillingEnabled && (
                <ChargeTile
                  label="Medicine"
                  hint={hasItemizedMedicines ? "from list" : undefined}
                  value={financialData.medicineCharge}
                  onChange={(amount) => setCharge("medicineCharge", amount)}
                  disabled={isCanceled}
                  readOnly={hasItemizedMedicines}
                />
              )}
              <div
                className={`${tileClassName} col-span-2 flex items-center gap-3 ${tileTone(financialData.discountAmount > 0, isCanceled)}`}
              >
                <label htmlFor={discountId} className="min-w-0 flex-1 cursor-text">
                  <span
                    className={`${tileLabelClassName} ${financialData.discountAmount > 0 ? "text-clinic-ink" : "text-slate-600"}`}
                  >
                    Discount
                  </span>
                  <NumberInput
                    id={discountId}
                    className={tileInputClassName}
                    value={financialData.discountValue ?? ""}
                    onChange={(event) => {
                      const text = event.target.value;
                      setDiscount(
                        discountType,
                        text === "" ? null : Math.max(0, Number(text)),
                      );
                    }}
                    placeholder="0"
                    min="0"
                    max={
                      discountType === "percentage"
                        ? 100
                        : financialData.totalAmount
                    }
                    step="any"
                    inputMode="decimal"
                    disabled={isCanceled}
                  />
                </label>
                <div
                  role="group"
                  aria-label="Discount type"
                  className="flex shrink-0 gap-1 rounded-lg bg-slate-200/70 p-1"
                >
                  {DISCOUNT_TYPES.map(({ type, symbol, name }) => {
                    const isSelected = discountType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        aria-label={name}
                        aria-pressed={isSelected}
                        disabled={isCanceled}
                        onClick={() =>
                          setDiscount(type, financialData.discountValue)
                        }
                        className={`size-10 rounded-md text-base transition-colors focus-visible:outline-2 focus-visible:outline-clinic disabled:cursor-not-allowed disabled:opacity-60 ${
                          isSelected
                            ? "bg-white font-bold text-clinic-ink shadow-sm"
                            : "font-medium text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {symbol}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </fieldset>

          <div
            aria-live="polite"
            className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t-2 border-dashed border-slate-300 pt-4"
          >
            <span className="text-base font-semibold text-slate-900">
              Total bill
              {financialData.discountAmount > 0 && (
                <span className="ml-2 text-sm font-normal tabular-nums text-slate-600">
                  {formatTaka(financialData.totalAmount)} less{" "}
                  {formatTaka(financialData.discountAmount)} discount
                </span>
              )}
            </span>
            <span className="text-2xl font-bold tabular-nums text-slate-900">
              {formatTaka(financialData.grandTotal)}
            </span>
          </div>
        </div>

        <div className="min-w-0 self-start lg:sticky lg:top-0">
          <PaymentCollection
            grandTotal={financialData.grandTotal}
            paidAmount={financialData.paidAmount}
            alreadyPaid={alreadyPaid}
            minimumPaid={financialData.admissionFee}
            minimumLabel="admission fee"
            onPaidAmountChange={setPaidAmount}
            disabled={isCanceled}
          />
        </div>
      </div>
    </div>
  );
};

export default FinancialInformation;
