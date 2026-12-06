"use client";

import { useEffect, useRef } from "react";
import { ClientPortal } from "@/components/ui/ClientPortal";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Ban, CheckCircle, Info, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  modalVariants,
  backdropVariants,
  preserveLockBodyScroll,
  preserveUnlockBodyScroll,
} from "@/components/ui/modal-animations";

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  children: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onClose: () => void;
  onConfirm: () => void;
  isLoading?: boolean;
  icon?: React.ReactNode;
  variant?:
    | "default"
    | "destructive"
    | "delete"
    | "warning"
    | "success"
    | "info";
  /**
   * Override the overlay's z-index. Use a value higher than the parent
   * modal's z-index when nesting a ConfirmModal inside another modal
   * (for example, set to 100100 when the parent modal is z-100000).
   */
  zIndex?: number;
  manageBodyScroll?: boolean;
}

const getIcon = (
  variant: ConfirmModalProps["variant"] = "default",
  customIcon?: React.ReactNode,
) => {
  if (customIcon) {
    return (
      <div className="flex items-center justify-center h-14 w-14 rounded-2xl bg-clinic-soft text-clinic-ink ring-1 ring-inset ring-clinic-line shrink-0">
        {customIcon}
      </div>
    );
  }

  switch (variant) {
    case "destructive":
      return (
        <div className="flex items-center justify-center h-14 w-14 rounded-2xl bg-red-50 ring-1 ring-inset ring-red-100 shrink-0">
          <Ban className="h-7 w-7 text-red-600" />
        </div>
      );
    case "delete":
      return (
        <div className="flex items-center justify-center h-14 w-14 rounded-2xl bg-red-50 ring-1 ring-inset ring-red-100 shrink-0">
          <Trash2 className="h-7 w-7 text-red-600" />
        </div>
      );
    case "success":
      return (
        <div className="flex items-center justify-center h-14 w-14 rounded-2xl bg-emerald-50 ring-1 ring-inset ring-emerald-100 shrink-0">
          <CheckCircle className="h-7 w-7 text-emerald-600" />
        </div>
      );
    case "info":
      return (
        <div className="flex items-center justify-center h-14 w-14 rounded-2xl bg-clinic-tint ring-1 ring-inset ring-clinic-line shrink-0">
          <Info className="h-7 w-7 text-clinic-ink" />
        </div>
      );
    case "warning":
    case "default":
    default:
      return (
        <div className="flex items-center justify-center h-14 w-14 rounded-2xl bg-amber-50 ring-1 ring-inset ring-amber-200/80 shrink-0">
          <AlertTriangle className="h-7 w-7 text-amber-600" />
        </div>
      );
  }
};

export function ConfirmModal({
  isOpen,
  title,
  children,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onClose,
  onConfirm,
  isLoading = false,
  variant = "default",
  icon,
  zIndex,
  manageBodyScroll = true,
}: ConfirmModalProps) {
  const isLockedRef = useRef(false);

  const handleClose = () => {
    if (!isLoading) {
      onClose();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoading) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isLoading, onClose]);

  useEffect(() => {
    if (!manageBodyScroll) return;

    if (isOpen && !isLockedRef.current) {
      preserveLockBodyScroll();
      isLockedRef.current = true;
    } else if (!isOpen && isLockedRef.current) {
      preserveUnlockBodyScroll();
      isLockedRef.current = false;
    }

    return () => {
      if (isLockedRef.current) {
        preserveUnlockBodyScroll();
        isLockedRef.current = false;
      }
    };
  }, [isOpen, manageBodyScroll]);

  return (
    <ClientPortal>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="confirm-modal-container"
            className="fixed inset-0 z-9999 flex items-center justify-center p-3 sm:p-4 overflow-hidden"
            style={zIndex !== undefined ? { zIndex } : undefined}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <motion.div
              className="fixed inset-0 bg-slate-950/45"
              variants={backdropVariants}
              onClick={handleClose}
            />

            <motion.div
              role="alertdialog"
              aria-modal="true"
              className="clinic-dialog relative w-full max-w-[430px] max-h-[calc(100dvh-1.5rem)] flex flex-col overflow-y-auto rounded-[1.75rem] bg-white"
              variants={modalVariants}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="absolute top-4 right-4 z-10">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isLoading}
                  aria-label="Close"
                  className="flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-clinic-line hover:bg-clinic-soft hover:text-clinic-ink disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-col items-center px-6 pb-6 pt-9 sm:px-7 sm:pb-7 sm:pt-10 text-center">
                <div className="mb-4">{getIcon(variant, icon)}</div>

                <div className="w-full space-y-2 mb-7">
                  <h3 className="text-lg font-semibold text-slate-950 tracking-tight">
                    {title}
                  </h3>
                  <div className="text-slate-600 leading-relaxed text-sm max-w-[96%] mx-auto">
                    {children}
                  </div>
                </div>

                <div className="flex w-full items-center gap-2.5">
                  <Button
                    type="button"
                    onClick={handleClose}
                    disabled={isLoading}
                    className="flex-1 h-11 bg-white border border-slate-200 hover:border-clinic-line hover:bg-clinic-soft text-slate-700 font-semibold rounded-xl transition-colors duration-150 text-sm"
                  >
                    {cancelLabel}
                  </Button>
                  <Button
                    type="button"
                    onClick={onConfirm}
                    disabled={isLoading}
                    className={`flex-1 h-11 font-semibold rounded-xl transition-colors duration-150 text-sm text-white border-none ${
                      variant === "destructive" || variant === "delete"
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-clinic hover:bg-clinic-hover"
                    }`}
                  >
                    {isLoading ? "Processing..." : confirmLabel}
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ClientPortal>
  );
}

export default ConfirmModal;
