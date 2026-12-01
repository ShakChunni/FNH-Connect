"use client";

import React, { useCallback, useState } from "react";
import {
  Building2,
  Microscope,
  ShieldCheck,
  Users,
  Stethoscope,
  TestTubes,
  Check,
} from "lucide-react";
import { useAuth } from "@/app/AuthContext";
import { fetchWithCSRF } from "@/lib/fetchWithCSRF";
import styles from "../login-motion.module.css";
import { LoginForm } from "./LoginForm";
import { cn } from "@/lib/utils";
import type { LoginFormData, LoginResponse } from "../types";
import type { PortalType } from "@/types/auth";
import { version } from "@/../package.json";

const APP_VERSION = `v${version}`;

const PORTAL_META: Record<
  PortalType,
  {
    label: string;
    title: string;
    description: string;
    accentText: string;
    accentBg: string;
    accentRing: string;
    accentBorder: string;
    icon: React.ComponentType<{ className?: string }>;
    pills: Array<{ icon: React.ComponentType<{ className?: string }>; label: string }>;
  }
> = {
  general: {
    label: "General",
    title: "General Admissions & Pathology",
    description:
      "Access the central system for general patient admissions, pathology records, and hospital operations.",
    accentText: "text-blue-400",
    accentBg: "bg-blue-500",
    accentRing: "ring-blue-500/40",
    accentBorder: "border-blue-500/40",
    icon: Building2,
    pills: [
      { icon: Stethoscope, label: "Admissions" },
      { icon: Users, label: "Patients" },
      { icon: ShieldCheck, label: "Secure" },
    ],
  },
  infertility: {
    label: "HSI Center",
    title: "HSI Center Specialty",
    description:
      "Access the dedicated portal for HSI treatments, related diagnostics, and specialized patient management.",
    accentText: "text-emerald-400",
    accentBg: "bg-emerald-500",
    accentRing: "ring-emerald-500/40",
    accentBorder: "border-emerald-500/40",
    icon: Microscope,
    pills: [
      { icon: Microscope, label: "Diagnostics" },
      { icon: ShieldCheck, label: "Secure" },
      { icon: TestTubes, label: "Lab" },
    ],
  },
};

export function MobileLogin() {
  const { login } = useAuth();
  const [selectedPortal, setSelectedPortal] = useState<PortalType>("general");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = useCallback(
    async (formData: LoginFormData) => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetchWithCSRF("/api/auth/login", {
          method: "POST",
          body: JSON.stringify(formData),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            errorData.error ||
              errorData.message ||
              "Login failed. Please try again.",
          );
        }

        const data: LoginResponse = await response.json();

        if (!data.success || !data.user) {
          throw new Error(data.error || "Login failed. Please try again.");
        }

        await login(data.user);
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "An unexpected error occurred. Please try again.";
        setError(errorMessage);
        console.error("Login error:", err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [login],
  );

  const handlePortalChange = (portal: PortalType) => {
    if (selectedPortal === portal) return;
    setSelectedPortal(portal);
    setError(null);
  };

  const meta = PORTAL_META[selectedPortal];
  const PortalIcon = meta.icon;

  return (
    <div className="min-h-dvh w-full bg-[#020617] text-white relative overflow-x-hidden">
      {/* ── Safe-area aware header ── */}
      <header
        className="px-5 pb-3 flex items-center justify-between"
        style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}
      >
        <div className="leading-tight">
          <p className="text-lg font-black tracking-tight text-white">
            Welcome
          </p>
          <p className="mt-1 text-2xs font-bold uppercase tracking-[0.22em] text-white/45">
            Select a portal to sign in
          </p>
        </div>
        <p className="text-2xs font-bold uppercase tracking-[0.25em] text-white/30">
          Secure
        </p>
      </header>

      {/* ── Main content ── */}
      <main
        className="px-5 pb-6"
        style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
      >
        {/* Portal Segmented Control */}
        <div className="mt-2 mb-5">
          <div
            role="tablist"
            aria-label="Select portal"
            onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const nextPortal = event.key === "Home" ? "general"
                : event.key === "End" ? "infertility"
                : selectedPortal === "general" ? "infertility" : "general";
              handlePortalChange(nextPortal);
              event.currentTarget.querySelector<HTMLButtonElement>(`#mobile-tab-${nextPortal}`)?.focus();
            }}
            className="relative grid grid-cols-2 gap-1.5 p-1.5 bg-white/5 border border-white/10 rounded-2xl"
          >
            <span
              aria-hidden="true"
              data-portal={selectedPortal}
              className={cn(styles.tabIndicator, selectedPortal === "infertility" ? "bg-emerald-700" : "bg-blue-600")}
            />
            {(Object.keys(PORTAL_META) as PortalType[]).map((portal) => {
              const isActive = selectedPortal === portal;
              const portalMeta = PORTAL_META[portal];
              const Icon = portalMeta.icon;
              return (
                <button
                  key={portal}
                  id={`mobile-tab-${portal}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={isActive ? "mobile-portal-content" : undefined}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => handlePortalChange(portal)}
                  className={cn(
                    "relative h-12 px-3 rounded-xl text-xs font-black uppercase tracking-wider",
                    "flex items-center justify-center gap-2",
                    "transition-colors duration-200 cursor-pointer select-none",
                    "focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#020617]",
                    isActive
                      ? cn(
                          "text-white",
                          portal === "infertility"
                            ? "focus:ring-emerald-500"
                            : "focus:ring-blue-500",
                        )
                      : "text-white/60 hover:text-white hover:bg-white/5 focus:ring-white/20",
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate">{portalMeta.label}</span>
                  {isActive && (
                    <Check className="w-3.5 h-3.5 absolute top-1.5 right-1.5 opacity-70" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div
          key={selectedPortal}
          id="mobile-portal-content"
          role="tabpanel"
          aria-labelledby={`mobile-tab-${selectedPortal}`}
          className={styles.mobileContent}
        >
          <div className="mb-5">
            <div className="flex items-start gap-3">
              <div
                className={cn(
                  "shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center border",
                  "bg-white/5 border-white/10",
                )}
              >
                <PortalIcon className={cn("w-6 h-6", meta.accentText)} />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-black tracking-tight leading-tight text-white">
                  {meta.title}
                </h1>
                <p className="mt-1 text-xs text-white/60 leading-relaxed">
                  {meta.description}
                </p>
              </div>
            </div>

            {/* Feature pills */}
            <div className="mt-4 flex flex-wrap gap-2">
              {meta.pills.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full",
                    "bg-white/5 border border-white/10",
                    "text-2xs font-black uppercase tracking-wider text-white/70",
                  )}
                >
                  <Icon className={cn("w-3 h-3", meta.accentText)} />
                  {label}
                </div>
              ))}
            </div>
          </div>

          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border bg-slate-900",
              meta.accentBorder,
            )}
          >
            <div className="p-5">
              <LoginForm
                onSubmit={handleLogin}
                isLoading={isLoading}
                error={error}
                portal={selectedPortal}
                idPrefix="mobile-"
              />
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-2xs font-bold uppercase tracking-[0.28em] text-white/30">
          {APP_VERSION}
        </p>
      </main>
    </div>
  );
}
