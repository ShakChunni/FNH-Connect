import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, XCircle, Info, Loader2, X } from "lucide-react";
import { DURATION, tween } from "@/lib/motion";

interface NotificationProps {
  message: string;
  type: "success" | "error" | "info" | "loading";
  timestamp?: number;
  duration?: number;
  onClose: () => void;
}

// Errors stay up long enough to actually read; success is a quick confirmation.
const DEFAULT_DURATION: Record<NotificationProps["type"], number> = {
  success: 3000,
  info: 4000,
  error: 7000,
  loading: 0,
};

const TYPE_STYLES = {
  success: { icon: CheckCircle, badge: "bg-emerald-400/15 text-emerald-300 ring-emerald-300/20" },
  error: { icon: XCircle, badge: "bg-red-400/15 text-red-300 ring-red-300/20" },
  info: { icon: Info, badge: "bg-blue-400/15 text-blue-300 ring-blue-300/20" },
  loading: { icon: Loader2, badge: "bg-fnh-yellow/15 text-fnh-yellow ring-fnh-yellow/20" },
} as const;

const Notification: React.FC<NotificationProps> = ({
  message,
  type,
  onClose,
  duration,
}) => {
  const [visible, setVisible] = useState(true);
  const styles = TYPE_STYLES[type] ?? TYPE_STYLES.info;
  const IconComponent = styles.icon;
  const timeout = duration ?? DEFAULT_DURATION[type];

  useEffect(() => {
    if (type === "loading" || !timeout) return;
    const timer = setTimeout(() => setVisible(false), timeout);
    return () => clearTimeout(timer);
  }, [type, timeout]);

  return (
    <AnimatePresence onExitComplete={onClose}>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0, transition: tween(DURATION.slow) }}
          exit={{ opacity: 0, y: 3, transition: tween(DURATION.fast) }}
          role={type === "error" ? "alert" : "status"}
          className="flex w-full items-center gap-3 rounded-[1.375rem] border border-white/15 bg-fnh-navy-dark bg-gradient-to-br from-white/[0.07] to-transparent py-3 pl-3.5 pr-2.5 shadow-[0_12px_32px_-10px_rgba(2,6,23,0.65)] sm:w-auto sm:min-w-[280px] sm:max-w-md"
        >
          <span
            aria-hidden="true"
            className={`flex size-9 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ${styles.badge}`}
          >
            <IconComponent className={`size-[1.125rem] ${type === "loading" ? "animate-spin" : ""}`} />
          </span>
          <span className="min-w-0 flex-1 wrap-break-word text-sm font-medium leading-snug text-white">
            {message}
          </span>
          <button
            type="button"
            onClick={() => setVisible(false)}
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/5 text-white/70 transition-colors duration-150 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80"
            aria-label="Close notification"
          >
            <X className="size-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Notification;
