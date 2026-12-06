"use client";

import { useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useMounted } from "@/hooks/useMounted";
import { useDynamicDropdownPosition } from "@/hooks/use-dynamic-dropdown-position";
import type { DropdownPortalProps } from "../../types/dropdownPortal";
import { DURATION, tween } from "@/lib/motion";

const dropdownVariants = {
  hidden: (direction: "up" | "down") => ({
    opacity: 0,
    y: direction === "down" ? -4 : 4,
    scale: 0.98,
  }),
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: tween(DURATION.fast),
  },
  exit: (direction: "up" | "down") => ({
    opacity: 0,
    y: direction === "down" ? -3 : 3,
    scale: 0.985,
    transition: tween(0.11),
  }),
};

/**
 * DropdownPortal - Renders dropdown content as a fixed-position portal to document.body.
 * Synchronously measures placement before animating so menus open cleanly with zero flicker.
 */
export function DropdownPortal({
  isOpen,
  onClose,
  buttonRef,
  children,
  className = "",
  matchButtonWidth = true,
  withContainerStyles = true,
}: DropdownPortalProps) {
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mounted = useMounted();

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const { positionStyle, animationDirection, isPositioned } =
    useDynamicDropdownPosition(
      isOpen,
      buttonRef,
      dropdownRef,
      onClose,
      matchButtonWidth,
    );

  // Close dropdown on click outside or Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        onCloseRef.current();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, buttonRef]);

  const dropdownContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="dropdown-portal-panel"
          ref={dropdownRef}
          custom={animationDirection}
          variants={dropdownVariants}
          initial="hidden"
          animate={isPositioned ? "visible" : "hidden"}
          exit="exit"
          style={{
            ...positionStyle,
            zIndex: 110000,
            transformOrigin:
              animationDirection === "down" ? "top center" : "bottom center",
          }}
          className={`max-w-[calc(100vw-1.25rem)] ${
            withContainerStyles
              ? "bg-white border border-slate-200/80 rounded-xl shadow-[0_12px_32px_rgba(15,23,42,0.14)] overflow-hidden ring-1 ring-slate-950/5"
              : ""
          } ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return <>{mounted && createPortal(dropdownContent, document.body)}</>;
}
