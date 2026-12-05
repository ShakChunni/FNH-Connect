"use client";

import { useCallback, useEffect, useRef } from "react";
import { openPrintPreview, type PrintPreview } from "@/lib/printPreview";
import { useNotification } from "@/hooks/useNotification";

/** Reserve the tab on Save, without making a blocked print interrupt the save. */
export function useSavePrintPreview(label: string) {
  const pending = useRef<PrintPreview | null>(null);
  const { showNotification } = useNotification();
  const dismissPreview = useCallback(() => {
    pending.current?.close();
    pending.current = null;
  }, []);
  useEffect(() => dismissPreview, [dismissPreview]);

  const startPreview = useCallback(() => {
    dismissPreview();
    pending.current = openPrintPreview(label);
  }, [dismissPreview, label]);

  const printSaved = useCallback((print: (preview: PrintPreview) => Promise<void>) => {
    const preview = pending.current;
    pending.current = null;
    const notify = () => showNotification("Saved successfully. To print, open the record and choose Print.", "info");
    if (!preview?.isOpen()) {
      notify();
      return;
    }
    void print(preview).catch(() => {
      preview.fail("The record is saved. Return to FNH Connect and print from the record.");
      notify();
    });
  }, [showNotification]);

  return { startPreview, dismissPreview, printSaved };
}
