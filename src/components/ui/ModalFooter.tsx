"use client";

import React from "react";
import { Loader2 } from "lucide-react";

interface ModalFooterProps {
  /** Cancel button handler */
  onCancel: () => void;
  /** Submit button handler */
  onSubmit: () => void;
  /** Show loading state */
  isSubmitting?: boolean;
  /** Disable submit button (e.g., validation failed) */
  isDisabled?: boolean;
  /** Custom cancel button text */
  cancelText?: string;
  /** Custom submit button text */
  submitText?: string;
  /** Custom loading text */
  loadingText?: string;
  /** Optional icon for submit button */
  submitIcon?: React.ElementType;
  /** Button color theme */
  theme?: "blue" | "indigo" | "purple" | "green" | "red" | "portal";
}

// Save/submit is blue across the app; green confirms money/completion; red destroys.
const buttonColors = {
  blue: "bg-blue-600 hover:bg-blue-700",
  indigo: "bg-blue-600 hover:bg-blue-700",
  purple: "bg-blue-600 hover:bg-blue-700",
  green: "bg-emerald-600 hover:bg-emerald-700",
  red: "bg-red-600 hover:bg-red-700",
  portal: "bg-clinic hover:bg-clinic-hover",
};

export function ModalFooter({
  onCancel,
  onSubmit,
  isSubmitting = false,
  isDisabled = false,
  cancelText = "Cancel",
  submitText = "Submit",
  loadingText = "Saving...",
  submitIcon: SubmitIcon,
  theme = "blue",
}: ModalFooterProps) {
  const isButtonDisabled = isSubmitting || isDisabled;

  return (
    <div className="clinic-modal-footer rounded-b-[inherit] px-4 py-3 sm:px-6 sm:py-4">
      <div className="flex flex-wrap justify-end gap-2 sm:gap-3">
        {/* Cancel button */}
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="min-h-10 flex-1 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:border-clinic-line hover:bg-clinic-soft disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:px-5"
        >
          {cancelText}
        </button>

        {/* Submit button */}
        <button
          type="button"
          onClick={onSubmit}
          disabled={isButtonDisabled}
          className={`flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:px-5 ${buttonColors[theme]}`}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 motion-safe:animate-spin" />
              <span>{loadingText}</span>
            </>
          ) : (
            <>
              {SubmitIcon && (
                <SubmitIcon className="w-4 h-4" />
              )}
              <span>{submitText}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default ModalFooter;
