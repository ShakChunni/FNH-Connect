"use client";

import type { ReactNode } from "react";
import { ModalShell } from "./ModalShell";

export function ClinicalOverviewShell({ isOpen, onClose, label, compact = false, children }: {
  isOpen: boolean;
  onClose: () => void;
  label: string;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={label}
      className={`clinic-dialog w-full max-h-[92dvh] rounded-2xl sm:rounded-3xl ${compact ? "max-w-3xl" : "h-[min(92dvh,54rem)] max-w-6xl"}`}
    >
      {children}
    </ModalShell>
  );
}
