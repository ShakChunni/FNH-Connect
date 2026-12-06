import { RefObject, useEffect, useLayoutEffect, useState, useRef } from "react";

const UNMEASURED_STYLE: React.CSSProperties = {
  position: "fixed",
  top: "-9999px",
  left: "-9999px",
  visibility: "hidden",
  pointerEvents: "none",
};

/**
 * Dynamically positions a portaled dropdown relative to its trigger button using
 * fixed viewport coordinates. Never writes inline `opacity` so Framer Motion owns
 * entrance/exit opacity transitions without fighting React inline styles.
 */
export const useDynamicDropdownPosition = (
  isOpen: boolean,
  buttonRef: RefObject<HTMLElement | null>,
  dropdownRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  matchButtonWidth: boolean = true,
) => {
  const [positionStyle, setPositionStyle] =
    useState<React.CSSProperties>(UNMEASURED_STYLE);
  const [animationDirection, setAnimationDirection] = useState<"up" | "down">(
    "down",
  );
  const [isPositioned, setIsPositioned] = useState(false);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    if (!isOpen) {
      // Preserve last measured top/left/width while Framer Motion plays its exit
      // animation so the menu fades out in place instead of jumping off-screen.
      setIsPositioned(false);
      return;
    }

    const SCROLL_DEBOUNCE_MS = 100;
    const openedAt = Date.now();
    const VIEWPORT_MARGIN = 10;
    const VERTICAL_OFFSET = 6;

    const updatePosition = () => {
      const buttonEl = buttonRef.current;
      const dropdownEl = dropdownRef.current;
      if (!buttonEl || !dropdownEl) return;

      const buttonRect = buttonEl.getBoundingClientRect();
      const dropdownHeight = dropdownEl.offsetHeight;
      if (dropdownHeight === 0) return;

      const dropdownWidth = matchButtonWidth
        ? Math.max(buttonRect.width, dropdownEl.offsetWidth)
        : dropdownEl.offsetWidth;

      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;
      const spaceBelow = viewportHeight - buttonRect.bottom - VIEWPORT_MARGIN;
      const spaceAbove = buttonRect.top - VIEWPORT_MARGIN;

      let top: number;
      if (spaceBelow >= dropdownHeight || spaceBelow >= spaceAbove) {
        top = Math.min(
          buttonRect.bottom + VERTICAL_OFFSET,
          viewportHeight - dropdownHeight - VIEWPORT_MARGIN,
        );
        top = Math.max(VIEWPORT_MARGIN, top);
        setAnimationDirection("down");
      } else {
        top = Math.max(
          VIEWPORT_MARGIN,
          buttonRect.top - dropdownHeight - VERTICAL_OFFSET,
        );
        setAnimationDirection("up");
      }

      let left = buttonRect.left;
      if (left + dropdownWidth > viewportWidth - VIEWPORT_MARGIN) {
        left = buttonRect.right - dropdownWidth;
      }
      if (left < VIEWPORT_MARGIN) {
        left = Math.max(
          VIEWPORT_MARGIN,
          viewportWidth - dropdownWidth - VIEWPORT_MARGIN,
        );
      }
      left = Math.max(VIEWPORT_MARGIN, left);

      setPositionStyle({
        position: "fixed",
        top: `${Math.round(top)}px`,
        left: `${Math.round(left)}px`,
        ...(matchButtonWidth ? { width: `${Math.round(buttonRect.width)}px` } : {}),
        visibility: "visible",
        pointerEvents: "auto",
      });
      setIsPositioned(true);
    };

    const observer = new ResizeObserver(updatePosition);
    if (dropdownRef.current) {
      observer.observe(dropdownRef.current);
    }
    if (buttonRef.current) {
      observer.observe(buttonRef.current);
    }

    updatePosition();
    const rafId = window.requestAnimationFrame(updatePosition);

    const handleScroll = (event: Event) => {
      if (Date.now() - openedAt < SCROLL_DEBOUNCE_MS) {
        return;
      }
      if (
        !dropdownRef.current ||
        dropdownRef.current.contains(event.target as Node)
      ) {
        return;
      }
      if (buttonRef.current?.contains(event.target as Node)) {
        return;
      }
      onCloseRef.current();
    };

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", handleScroll, true);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [isOpen, buttonRef, dropdownRef, matchButtonWidth]);

  return { positionStyle, animationDirection, isPositioned };
};
