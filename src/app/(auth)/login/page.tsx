"use client";

import React, { useState, useCallback, useRef } from "react";
import Image from "next/image";
import { useAuth } from "@/app/AuthContext";
import { LoginForm } from "./components";
import { MobileLogin } from "./components/MobileLogin";
import { fetchWithCSRF } from "@/lib/fetchWithCSRF";
import styles from "./login-motion.module.css";
import type { LoginFormData, LoginResponse } from "./types";
import type { PortalType } from "@/types/auth";
import {
  Building2,
  Microscope,
  ShieldCheck,
  Users,
  ArrowLeft,
  Stethoscope,
  TestTubes,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { version } from "@/../package.json";

const APP_VERSION = `v${version}`;
const PORTAL_LOGOS: Record<
  PortalType,
  {
    src: string;
    alt: string;
    width: number;
    height: number;
    wrapperClassName: string;
    imageClassName: string;
  }
> = {
  general: {
    src: "/fnh-logo.png",
    alt: "Feroza Nursing Home logo",
    width: 433,
    height: 496,
    wrapperClassName: "border-blue-400/40 bg-blue-950/40",
    imageClassName: "scale-125",
  },
  infertility: {
    src: "/hsi-logo.png",
    alt: "HSI Center logo",
    width: 500,
    height: 500,
    wrapperClassName: "border-emerald-300/30 bg-emerald-950/25",
    imageClassName: "scale-125",
  },
};
const GENERAL_FEATURE_ICONS = [Stethoscope, Users, ShieldCheck] as const;
const INFERTILITY_FEATURE_ICONS = [Microscope, ShieldCheck, TestTubes] as const;

function PortalLogo({
  portal,
  size = "header",
}: {
  portal: PortalType;
  size?: "header" | "rail";
}) {
  const logo = PORTAL_LOGOS[portal];

  return (
    <div
      className={cn(
        "shrink-0 flex items-center justify-center overflow-hidden border",
        size === "rail"
          ? "h-20 w-20 rounded-3xl p-2"
          : "h-12 w-12 rounded-2xl p-1.5 lg:h-14 lg:w-14",
        logo.wrapperClassName,
      )}
    >
      <Image
        src={logo.src}
        alt={logo.alt}
        width={logo.width}
        height={logo.height}
        priority
        className={cn(
          "h-full w-full object-contain",
          logo.imageClassName,
        )}
      />
    </div>
  );
}

function VersionBadge({ portal }: { portal?: PortalType }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center rounded-full border px-3 text-2xs font-black uppercase tracking-[0.22em]",
        portal === "infertility"
          ? "border-emerald-300/20 bg-emerald-950/40 text-emerald-100/70"
          : "border-blue-300/20 bg-slate-950/35 text-blue-100/70",
      )}
    >
      {APP_VERSION}
    </span>
  );
}

function PortalTopBar({
  portal,
  onBack,
}: {
  portal: PortalType;
  onBack: (focusPortalChoice: boolean) => void;
}) {
  return (
    <div className="mb-10 flex items-center justify-between gap-4">
      <button
        type="button"
        onClick={(event) => onBack(event.detail === 0)}
        className="flex items-center gap-2 rounded-full border border-white/5 bg-white/5 px-4 py-2 text-2xs font-bold uppercase tracking-[0.3em] text-white/50 transition-colors hover:border-white/20 hover:text-white"
      >
        <ArrowLeft className="h-3 w-3" />{" "}
        Back to Portals
      </button>
      <VersionBadge portal={portal} />
    </div>
  );
}

function CompactPortalRail({
  portal,
  label,
  description,
}: {
  portal: PortalType;
  label: string;
  description: string;
}) {
  return (
    <div
      className={cn(styles.rail, "absolute inset-0 flex flex-col items-center justify-center gap-4 px-4 text-center")}
    >
      <PortalLogo portal={portal} size="rail" />
      <div className="space-y-1">
        <p className="text-sm font-black uppercase tracking-[0.22em] text-white/80">
          {label}
        </p>
        <p className="mx-auto max-w-[7rem] text-2xs font-bold uppercase leading-relaxed tracking-[0.18em] text-white/35">
          {description}
        </p>
      </div>
    </div>
  );
}

function PortalGhostLogo({ portal }: { portal: PortalType }) {
  const logo = PORTAL_LOGOS[portal];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-1/2 -translate-y-1/2 opacity-[0.08]",
        portal === "general" ? "-right-12" : "-left-12",
      )}
    >
      <Image
        src={logo.src}
        alt=""
        width={logo.width}
        height={logo.height}
        className="h-72 w-72 object-contain opacity-70"
      />
    </div>
  );
}

function FeatureIconRow({
  icons,
  portal,
}: {
  icons: readonly LucideIcon[];
  portal: PortalType;
}) {
  return (
    <div className="-mx-2 hidden overflow-visible px-2 py-2 lg:flex gap-3">
      {icons.map((Icon, index) => (
        <div
          key={`${portal}-feature-${index}`}
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border bg-white/[0.055]",
            portal === "infertility" ? "border-emerald-300/10" : "border-blue-300/10",
          )}
        >
          <Icon
            className={cn(
              "h-5 w-5",
              portal === "infertility" ? "text-emerald-300" : "text-blue-300",
            )}
          />
        </div>
      ))}
    </div>
  );
}

export default function LoginPage() {
  return (
    <>
      {/* Mobile (< lg): segmented-control layout */}
      <div className="lg:hidden">
        <MobileLogin />
      </div>
      {/* Desktop (lg+): two-panel split-screen layout */}
      <div className="hidden w-full lg:block">
        <LoginPageDesktop />
      </div>
    </>
  );
}

function LoginPageDesktop() {
  const { login } = useAuth();
  const [selectedPortal, setSelectedPortal] = useState<PortalType | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nextFocusId = useRef<string | null>(null);

  React.useEffect(() => {
    if (!nextFocusId.current) return;
    document.getElementById(nextFocusId.current)?.focus({ preventScroll: true });
    nextFocusId.current = null;
  }, [selectedPortal]);

  // Sync body background and layout wrapper with selected portal
  React.useEffect(() => {
    const wrapper = document.getElementById("auth-layout-wrapper");

    if (selectedPortal === "infertility") {
      document.documentElement.style.backgroundColor = "#022c22";
      document.body.style.backgroundColor = "#022c22";
      if (wrapper) wrapper.style.backgroundColor = "#022c22";
    } else {
      document.documentElement.style.backgroundColor = "#020617";
      document.body.style.backgroundColor = "#020617";
      if (wrapper) wrapper.style.backgroundColor = "#020617";
    }
    return () => {
      document.documentElement.style.backgroundColor = "";
      document.body.style.backgroundColor = "";
      if (wrapper) wrapper.style.backgroundColor = "";
    };
  }, [selectedPortal]);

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

  const handlePortalClick = (portal: PortalType, fromKeyboard: boolean) => {
    if (selectedPortal !== portal) {
      nextFocusId.current = fromKeyboard ? `desktop-${portal}-username` : null;
      setSelectedPortal(portal);
      setError(null);
    }
  };

  const handleBack = (fromKeyboard: boolean) => {
    nextFocusId.current = fromKeyboard && selectedPortal ? `desktop-choose-${selectedPortal}` : null;
    setSelectedPortal(null);
  };

  return (
      <div className="w-full flex items-center justify-center p-0 sm:p-4 lg:p-6 min-h-screen lg:min-h-0">
        <div
          data-login-stage
          data-portal={selectedPortal ?? "choose"}
          className={cn(styles.stage, "relative grid w-full max-w-[1280px] min-h-[700px] lg:min-h-[640px] lg:h-[min(820px,calc(100dvh-3rem))] overflow-hidden rounded-[2.5rem] border border-white/5 shadow-sm")}
        >
          <div aria-hidden="true" data-login-surface className={styles.surface} />
          {/* ═══════════════ LEFT PANEL: GENERAL HOSPITAL ═══════════════ */}
          <div className="relative z-10 min-w-0 h-full overflow-hidden">
            {selectedPortal !== "general" && (
              <button
                id="desktop-choose-general"
                type="button"
                aria-label="Open General portal"
                onClick={(event) => handlePortalClick("general", event.detail === 0)}
                className="absolute inset-0 z-20 w-full cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-blue-300"
              />
            )}

            {selectedPortal === "infertility" ? (
              <CompactPortalRail
                portal="general"
                label="FNH"
                description="General Portal"
              />
            ) : (
            <div className="relative z-10 flex h-full flex-col p-6 lg:p-14">
              {/* Header */}
              <div className="flex items-center justify-start gap-4">
                <PortalLogo portal="general" />
                <div>
                  <h1 className="text-xl lg:text-2xl font-black text-white tracking-tight uppercase">
                    FNH <span className="text-blue-500">Connect</span>
                  </h1>
                  <p className="text-2xs font-bold text-blue-400/60 uppercase tracking-[0.3em]">
                    Hospital Management
                  </p>
                </div>
              </div>

              <div className="relative flex-1 overflow-hidden">
                  {selectedPortal === "general" ? (
                    <div
                      key="general-active"
                      className={cn(styles.desktopForm, "absolute inset-0 flex flex-col overflow-y-auto")}
                    >
                      <div className="mx-auto my-auto w-full max-w-md">
                        <PortalTopBar
                          portal="general"
                          onBack={handleBack}
                        />
                        <div className="mb-10">
                          <h2 className="text-4xl lg:text-5xl font-black text-white mb-4 tracking-tighter leading-none">
                            General Admissions <br />
                            & Pathology.
                          </h2>
                          <p className="text-blue-200/60 text-sm font-medium leading-relaxed">
                            Access the central system for general patient admissions, pathology records, and hospital operations.
                          </p>
                        </div>
                        <div className="rounded-2xl border border-blue-500/20 bg-[#0f172a] p-6 lg:p-8">
                          <LoginForm
                            onSubmit={handleLogin}
                            isLoading={isLoading}
                            error={error}
                            portal="general"
                            idPrefix="desktop-general-"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      key="general-intro"
                      className={cn(styles.intro, "absolute inset-0 flex flex-col justify-center overflow-visible")}
                    >
                      <PortalGhostLogo portal="general" />
                      <div className="relative z-10 my-auto w-full max-w-[28rem] space-y-7">
                        <div className="max-w-md">
                          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-400/10 px-3 py-1 text-2xs font-black uppercase tracking-[0.3em] text-blue-300">
                            <Building2 className="w-3 h-3" /> System Primary
                          </div>
                          <h2 className="mb-8 text-5xl font-black leading-[0.9] tracking-tighter text-white lg:text-7xl">
                            General <br />
                            <span className="text-blue-500">Operations.</span>
                          </h2>
                          <p className="text-lg font-medium leading-relaxed text-slate-400">
                            Manage admissions, pathology, and hospital-wide patient records in one unified interface.
                          </p>
                        </div>

                        <FeatureIconRow
                          icons={GENERAL_FEATURE_ICONS}
                          portal="general"
                        />

                      </div>
                    </div>
                  )}
              </div>
            </div>
            )}
          </div>

          {/* ═══════════════ RIGHT PANEL: INFERTILITY ═══════════════ */}
          <div className="relative z-10 min-w-0 h-full overflow-hidden">
            {selectedPortal !== "infertility" && (
              <button
                id="desktop-choose-infertility"
                type="button"
                aria-label="Open HSI Center portal"
                onClick={(event) => handlePortalClick("infertility", event.detail === 0)}
                className="absolute inset-0 z-20 w-full cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-emerald-300"
              />
            )}

            {selectedPortal === "general" ? (
              <CompactPortalRail
                portal="infertility"
                label="HSI"
                description="Specialty Portal"
              />
            ) : (
            <div className="relative z-10 flex h-full flex-col p-6 lg:p-14">
              {/* Header */}
              <div className="flex items-center gap-4 justify-start lg:justify-end lg:flex-row-reverse">
                <PortalLogo portal="infertility" />
                <div className="text-right">
                  <h1 className="text-xl lg:text-2xl font-black text-white tracking-tight uppercase">
                     HSI <span className="text-emerald-500">Center</span>
                  </h1>
                  <p className="text-2xs font-bold text-emerald-400/60 uppercase tracking-[0.3em]">
                     Infertility Portal
                  </p>
                </div>
              </div>

              <div className="relative flex-1 overflow-hidden">
                  {selectedPortal === "infertility" ? (
                    <div
                      key="infertility-active"
                      className={cn(styles.desktopForm, "absolute inset-0 flex flex-col overflow-y-auto")}
                    >
                      <div className="mx-auto my-auto w-full max-w-md">
                        <PortalTopBar
                          portal="infertility"
                          onBack={handleBack}
                        />
                        <div className="mb-10 lg:text-left text-right">
                           <h2 className="text-4xl lg:text-5xl font-black text-white mb-4 tracking-tighter leading-none">
                             HSI Center <br />
                             Specialty.
                           </h2>
                           <p className="text-emerald-200/60 text-sm font-medium leading-relaxed">
                             Access the dedicated portal for HSI treatments, related diagnostics, and specialized patient management.
                           </p>
                        </div>
                        <div className="rounded-2xl border border-emerald-500/20 bg-[#022c22] p-6 lg:p-8">
                          <LoginForm
                            onSubmit={handleLogin}
                            isLoading={isLoading}
                            error={error}
                            portal="infertility"
                            idPrefix="desktop-infertility-"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      key="infertility-intro"
                      className={cn(styles.intro, "absolute inset-0 flex flex-col items-end justify-center overflow-visible text-right lg:items-start lg:text-left")}
                    >
                      <PortalGhostLogo portal="infertility" />
                      <div className="relative z-10 my-auto w-full max-w-[28rem] space-y-7">
                        <div className="max-w-md">
                          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1 text-2xs font-black uppercase tracking-[0.3em] text-emerald-300">
                            <Microscope className="w-3 h-3" /> Infertility Care
                          </div>
                           <h2 className="mb-8 text-5xl font-black leading-[0.9] tracking-tighter text-white lg:text-7xl">
                             HSI Center <br />
                             <span className="text-emerald-500">Unit.</span>
                           </h2>
                           <p className="text-lg font-medium leading-relaxed text-slate-400">
                             Dedicated tools for HSI diagnostics, treatment planning, and specialized management.
                           </p>
                        </div>

                        <FeatureIconRow
                          icons={INFERTILITY_FEATURE_ICONS}
                          portal="infertility"
                        />

                      </div>
                    </div>
                  )}
              </div>
            </div>
            )}
          </div>

          {!selectedPortal ? (
            <div className="pointer-events-none absolute bottom-6 left-0 right-0 z-30 flex justify-center">
              <VersionBadge />
            </div>
          ) : null}
        </div>
      </div>
  );
}
