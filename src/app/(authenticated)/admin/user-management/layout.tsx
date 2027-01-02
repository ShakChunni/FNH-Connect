import type { ReactNode } from "react";
import { validateAdminAccess } from "@/lib/auth-validation";

interface UserManagementLayoutProps {
  children: ReactNode;
}

export default async function UserManagementLayout({
  children,
}: UserManagementLayoutProps) {
  await validateAdminAccess();

  return children;
}
