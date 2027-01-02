import type { ReactNode } from "react";
import { validateSystemAdminAccess } from "@/lib/auth-validation";

export default async function ActivityLogsLayout({ children }: { children: ReactNode }) {
  await validateSystemAdminAccess();

  return children;
}
