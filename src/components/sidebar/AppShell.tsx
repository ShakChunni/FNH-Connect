"use client";

import React from "react";
import { MotionConfig } from "framer-motion";
import SidebarLayout from "./SidebarLayout";
import { Header } from "@/components/header";
import { useAuth } from "@/app/AuthContext";

interface AppShellProps {
  title: string;
  children: React.ReactNode;
}

export default function AppShell({ title, children }: AppShellProps) {
  const { portal } = useAuth();
  const isInfertility = portal === "infertility";

  // Sync overscroll background color with portal theme
  React.useEffect(() => {
    const html = document.documentElement;
    html.classList.add("clinic-ui");
    html.classList.toggle("infertility-portal", isInfertility);
    return () => {
      html.classList.remove("clinic-ui", "infertility-portal");
    };
  }, [isInfertility]);

  return (
    <MotionConfig reducedMotion="user">
      <div className={isInfertility ? "clinic-ui infertility-theme" : "clinic-ui"}>
        <SidebarLayout>
          <div className="flex flex-1 flex-col overflow-hidden min-w-0">
            <Header />
            <main className="flex-1 overflow-y-auto px-2 pb-8 pt-4 sm:px-4 sm:pt-6 lg:px-8 lg:pb-10 lg:pt-8 w-full max-w-full overflow-x-hidden min-w-0">
              <div className="mx-auto w-full max-w-[1400px] overflow-hidden min-w-0">
                {children}
              </div>
            </main>
          </div>
        </SidebarLayout>
      </div>
    </MotionConfig>
  );
}
