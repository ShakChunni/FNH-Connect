import { canAccessApplicationPath, type PortalAccessType } from "@/lib/roles";
import type { DashboardSource } from "@/app/(authenticated)/dashboard/types";

export const DASHBOARD_WORKSPACES: Record<DashboardSource, {
  label: string;
  tab: string;
  metric: string;
  href: string;
  portal: PortalAccessType;
}> = {
  admissions: {
    label: "General Admission",
    tab: "Admissions",
    metric: "Admissions recorded",
    href: "/general-admission",
    portal: "general",
  },
  pathology: {
    label: "Pathology",
    tab: "Pathology",
    metric: "Pathology orders",
    href: "/pathology",
    portal: "general",
  },
  chamber: {
    label: "Doctor Chamber",
    tab: "Chamber",
    metric: "Chamber visits",
    href: "/doctor-chamber",
    portal: "general",
  },
  hsi: {
    label: "HSI Center",
    tab: "HSI",
    metric: "HSI orders",
    href: "/infertility",
    portal: "infertility",
  },
};

export function getDashboardSources(role: string): DashboardSource[] {
  return (Object.keys(DASHBOARD_WORKSPACES) as DashboardSource[]).filter(source => {
    const workspace = DASHBOARD_WORKSPACES[source];
    return canAccessApplicationPath(role, workspace.portal, workspace.href);
  });
}
