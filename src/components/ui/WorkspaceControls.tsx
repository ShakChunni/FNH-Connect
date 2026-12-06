import { type ButtonHTMLAttributes, type ReactNode } from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function WorkspaceAction({ icon: Icon, children, className, variant = "primary", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  return (
    <button {...props} type={props.type ?? "button"} className={cn(
      "inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto",
      variant === "primary"
        ? "border-transparent bg-clinic text-white shadow-xs hover:bg-clinic-hover"
        : "border-clinic-line bg-white text-clinic-ink hover:bg-clinic-soft",
      className,
    )}>
      <Icon aria-hidden className="size-4 shrink-0" /> {children}
    </button>
  );
}

