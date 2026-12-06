"use client";

import { Plus } from "lucide-react";
import { WorkspaceAction } from "@/components/ui/WorkspaceControls";

export function NewPatientButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return <WorkspaceAction icon={Plus} onClick={onClick} disabled={disabled}>New Patient</WorkspaceAction>;
}

export default NewPatientButton;
