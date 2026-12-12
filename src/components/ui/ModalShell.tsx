"use client";

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useMounted } from "@/hooks/useMounted";
import {
  modalVariants,
  backdropVariants,
  preserveLockBodyScroll,
  preserveUnlockBodyScroll,
} from "@/components/ui/modal-animations";

// Tracks open ModalShell instances in stacking order so Escape only closes the topmost modal.
const openModalStack: symbol[] = [];

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  overlayClassName?: string;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  children,
  ariaLabel,
  className = "w-full max-w-5xl h-[92dvh] sm:h-[90%] rounded-2xl",
  overlayClassName = "z-9999",
}) => {
  const mounted = useMounted();
  const isLockedRef = useRef(false);
  const modalIdRef = useRef<symbol | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    if (!modalIdRef.current) {
      modalIdRef.current = Symbol("modal-shell");
    }
    const modalId = modalIdRef.current;
    openModalStack.push(modalId);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (openModalStack[openModalStack.length - 1] !== modalId) return;
      // Allow an open select listbox inside this modal to consume Escape first
      if (document.querySelector('[role="listbox"]')) return;

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      onCloseRef.current();
    };

    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      const idx = openModalStack.lastIndexOf(modalId);
      if (idx !== -1) {
        openModalStack.splice(idx, 1);
      }
    };
  }, [isOpen]);

  useEffect(() => {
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
  }, [isOpen]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="modal-shell-container"
          className={`fixed inset-0 flex items-center justify-center p-2 sm:p-4 overflow-hidden ${overlayClassName}`}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <motion.div
            className="fixed inset-0 bg-slate-950/45"
            variants={backdropVariants}
            onClick={(e) => {
              e.stopPropagation();
              onCloseRef.current();
            }}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            className={`clinic-dialog relative bg-white flex flex-col overflow-hidden ${className}`}
            onClick={(e) => e.stopPropagation()}
            variants={modalVariants}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
