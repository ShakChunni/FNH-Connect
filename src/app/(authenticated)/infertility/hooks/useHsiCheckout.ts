"use client";

import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { openPrintPreview, type PrintPreview } from "@/lib/printPreview";
import { useNotification } from "@/hooks/useNotification";
import { useAuth } from "@/app/AuthContext";
import { generateInfertilityTestReceipt } from "../utils/generateReceipt";
import type { InfertilityTestData } from "../types";

type Saved = { infertilityTest: { id: number; testNumber: string } | null };
type Request = () => Promise<Saved>;

export function useHsiCheckout(onDone: () => void, scope = "registration") {
  const { showNotification } = useNotification();
  const { user } = useAuth();
  const client = useQueryClient();
  const running = useRef(false);
  type Intent = { request: Request; print: boolean; scope: string };
  const pending = useRef(new Map<string, Intent>());
  const scopeKey = `${user?.id ?? "signed-out"}:${scope}`;
  const [isBusy, setBusy] = useState(false);
  const [savedReceipt, setReceipt] = useState<{ scope: string; saved: NonNullable<Saved["infertilityTest"]> } | null>(null);
  const receipt = savedReceipt?.scope === scopeKey ? savedReceipt.saved : null;
  const unconfirmed = !isBusy && pending.current.has(scopeKey);

  async function openReceipt(saved: NonNullable<Saved["infertilityTest"]>, popup: PrintPreview | null) {
    try {
      if (!popup?.isOpen()) throw new Error("Popup unavailable");
      const { data } = await api.get<{ data: InfertilityTestData }>(`/infertility-patients/tests/${saved.id}`);
      await generateInfertilityTestReceipt(data.data, user?.fullName || "Staff", popup);
      showNotification("Receipt opened", "success");
      setReceipt(null);
      onDone();
    } catch {
      popup?.fail("The order is saved. Return to HSI Center and choose Reprint receipt.");
      setReceipt({ scope: scopeKey, saved });
      showNotification("Order and payment details saved. Use Reprint receipt; do not save again.", "error");
    }
  }

  async function run(intent: Intent) {
    if (running.current || intent.scope !== scopeKey) return;
    running.current = true;
    setBusy(true);
    let popup: PrintPreview | null = null;
    try {
      if (intent.print) popup = openPrintPreview("HSI investigation receipt");
      const result = await intent.request();
      pending.current.delete(scopeKey);
      for (const key of ["infertilityPatients", "infertilityTestPatients", "infertility-cash-tracking-shifts", "infertility-cash-tracking-shift-details", "admin-infertility-shifts", "admin-infertility-shift-details", "cash-handover", "session-cash", "dashboard"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
      if (result.infertilityTest) await openReceipt(result.infertilityTest, popup);
      else { popup?.close(); showNotification("HSI patient saved", "success"); onDone(); }
    } catch (error) {
      popup?.close();
      const status = isAxiosError(error) ? error.response?.status : undefined;
      // A network failure or 5xx may have happened after commit; never generate a new key.
      const unclear = !status || status >= 500 || status === 408;
      if (!unclear && !unconfirmed) pending.current.delete(scopeKey);
      const reference = isAxiosError(error) && typeof error.response?.data?.reference === "string" ? ` Ref: ${error.response.data.reference}` : "";
      showNotification(unclear ? `Save not confirmed. Use Retry same save to avoid another charge.${reference}` : error instanceof Error ? error.message : "Unable to save", "error");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return {
    isBusy, unconfirmed, receipt,
    submit(build: (key: string) => Request, print: boolean) {
      if (running.current || !user || receipt || pending.current.has(scopeKey)) return;
      const intent = { request: build(crypto.randomUUID()), print, scope: scopeKey };
      pending.current.set(scopeKey, intent);
      return run(intent);
    },
    retry() { const intent = pending.current.get(scopeKey); if (intent) return run(intent); },
    async reprint() {
      if (!receipt || running.current) return;
      running.current = true;
      setBusy(true);
      try { await openReceipt(receipt, openPrintPreview("HSI investigation receipt")); }
      finally { running.current = false; setBusy(false); }
    },
    dismissReceipt() { setReceipt(null); },
  };
}
