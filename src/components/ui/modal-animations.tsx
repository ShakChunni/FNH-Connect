"use client";

import { motion, Variants } from "framer-motion";
import { DURATION, tween } from "@/lib/motion";

export const modalVariants: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.985,
    y: 6,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: tween(DURATION.base),
  },
  exit: {
    opacity: 0,
    scale: 0.985,
    y: 4,
    transition: tween(DURATION.fast),
  },
};

/**
 * Opacity only. The dim colour comes from the backdrop's className
 * (standard: `bg-slate-950/45`), so it is never overridden here.
 */
export const backdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: tween(DURATION.base) },
  exit: { opacity: 0, transition: tween(DURATION.fast) },
};

export const ModalBackdrop = motion.div;

export const ModalContent = motion.div;

// Ref-counted body scroll lock prevents nested modals from unlocking each other
// and avoids mutating `documentElement.style.overflowY = "scroll"`, which caused
// a 1-frame layout reflow flicker whenever a modal opened.
let scrollLockCount = 0;
let previousBodyOverflow = "";
let previousBodyPaddingRight = "";

const acquireScrollLock = () => {
  if (typeof window === "undefined") return;
  scrollLockCount += 1;
  if (scrollLockCount > 1) return;

  const scrollbarWidth =
    window.innerWidth - document.documentElement.clientWidth;
  previousBodyOverflow = document.body.style.overflow;
  previousBodyPaddingRight = document.body.style.paddingRight;

  document.body.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    document.body.style.paddingRight = `${scrollbarWidth}px`;
  }
};

const releaseScrollLock = () => {
  if (typeof window === "undefined") return;
  if (scrollLockCount === 0) return;
  scrollLockCount -= 1;
  if (scrollLockCount > 0) return;

  document.body.style.overflow = previousBodyOverflow;
  document.body.style.paddingRight = previousBodyPaddingRight;
};

export const lockBodyScroll = acquireScrollLock;
export const unlockBodyScroll = releaseScrollLock;
export const preserveLockBodyScroll = acquireScrollLock;
export const preserveUnlockBodyScroll = releaseScrollLock;
