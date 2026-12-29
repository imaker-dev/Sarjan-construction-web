import { useEffect, useRef } from "react";

// Remembers the last measured indicator geometry across remounts (e.g. route-based hub tabs)
// so the indicator can still slide smoothly from the previous tab to the new tab.
const lastRectCache = new Map();

/**
 * Shared GPU-accelerated sliding indicator hook used by Sidebar and SlidingTabs.
 *
 * Positions an absolutely placed indicator element behind/under the active item
 * using transform: translate3d(...) + width/height so transitions slide smoothly
 * across items with the standard crisp easing token (--ease-standard).
 *
 * Initial measurement commits without transition so the indicator never flies
 * in from (0, 0) on mount.
 */
export default function useSlidingIndicator({
  activeKey,
  persistKey,
  mode = "pill",
  selector = '[data-sliding-active="true"]',
  resolveTarget,
  insetX = 0,
  underlineHeight = 2,
  settleDelay = 240,
  scrollIntoView = false,
  getBorderRadius,
}) {
  const containerRef = useRef(null);
  const indicatorRef = useRef(null);
  const hasMeasuredRef = useRef(false);
  const resolveTargetRef = useRef(resolveTarget);
  const getBorderRadiusRef = useRef(getBorderRadius);

  useEffect(() => {
    resolveTargetRef.current = resolveTarget;
  }, [resolveTarget]);

  useEffect(() => {
    getBorderRadiusRef.current = getBorderRadius;
  }, [getBorderRadius]);

  useEffect(() => {
    const containerEl = containerRef.current;
    const indicatorEl = indicatorRef.current;
    if (!containerEl || !indicatorEl) return undefined;

    const applyGeometry = (x, y, width, height, radius) => {
      indicatorEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      indicatorEl.style.width = `${width.toFixed(1)}px`;
      indicatorEl.style.height = `${height.toFixed(1)}px`;
      if (radius !== undefined) {
        indicatorEl.style.borderRadius = radius;
      }
      indicatorEl.style.opacity = "1";
    };

    const positionIndicator = () => {
      const target = resolveTargetRef.current
        ? resolveTargetRef.current(containerEl)
        : containerEl.querySelector(selector);

      if (!target) {
        indicatorEl.style.opacity = "0";
        return;
      }

      const targetRect = target.getBoundingClientRect();
      if (targetRect.width < 2 || targetRect.height < 2) {
        indicatorEl.style.opacity = "0";
        return;
      }

      const containerRect = containerEl.getBoundingClientRect();
      const rawX = targetRect.left - containerRect.left + containerEl.scrollLeft;
      const rawY = targetRect.top - containerRect.top + containerEl.scrollTop;

      const nextGeom =
        mode === "underline"
          ? {
              x: rawX + insetX,
              y: containerEl.scrollHeight - underlineHeight,
              width: Math.max(0, targetRect.width - insetX * 2),
              height: underlineHeight,
              radius: undefined,
            }
          : {
              x: rawX,
              y: rawY,
              width: targetRect.width,
              height: targetRect.height,
              radius: getBorderRadiusRef.current
                ? getBorderRadiusRef.current(target)
                : undefined,
            };

      if (!hasMeasuredRef.current) {
        const prevGeom = persistKey ? lastRectCache.get(persistKey) : null;
        if (prevGeom && (prevGeom.x !== nextGeom.x || prevGeom.y !== nextGeom.y || prevGeom.width !== nextGeom.width)) {
          indicatorEl.style.transition = "none";
          applyGeometry(prevGeom.x, prevGeom.y, prevGeom.width, prevGeom.height, prevGeom.radius);
          void indicatorEl.offsetHeight;
          indicatorEl.style.transition = "";
          hasMeasuredRef.current = true;
          applyGeometry(nextGeom.x, nextGeom.y, nextGeom.width, nextGeom.height, nextGeom.radius);
        } else {
          indicatorEl.style.transition = "none";
          applyGeometry(nextGeom.x, nextGeom.y, nextGeom.width, nextGeom.height, nextGeom.radius);
          void indicatorEl.offsetHeight;
          indicatorEl.style.transition = "";
          hasMeasuredRef.current = true;
        }
      } else {
        indicatorEl.style.transition = "";
        applyGeometry(nextGeom.x, nextGeom.y, nextGeom.width, nextGeom.height, nextGeom.radius);
      }

      if (persistKey) {
        lastRectCache.set(persistKey, nextGeom);
      }
    };

    const rafId = window.requestAnimationFrame(() => {
      positionIndicator();
      if (scrollIntoView) {
        const target = resolveTargetRef.current
          ? resolveTargetRef.current(containerEl)
          : containerEl.querySelector(selector);
        if (target && typeof target.scrollIntoView === "function") {
          const parent = containerEl.parentElement;
          if (parent && parent.scrollWidth > parent.clientWidth + 2) {
            target.scrollIntoView({
              behavior: "smooth",
              block: "nearest",
              inline: "nearest",
            });
          }
        }
      }
    });

    const timerId = window.setTimeout(positionIndicator, settleDelay);

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(positionIndicator)
        : null;
    if (observer) observer.observe(containerEl);

    const onTransitionEnd = (e) => {
      if (
        e.propertyName === "grid-template-rows" ||
        e.propertyName === "width" ||
        e.propertyName === "max-width"
      ) {
        positionIndicator();
      }
    };

    containerEl.addEventListener("transitionend", onTransitionEnd);
    window.addEventListener("resize", positionIndicator, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      if (observer) observer.disconnect();
      containerEl.removeEventListener("transitionend", onTransitionEnd);
      window.removeEventListener("resize", positionIndicator);
    };
  }, [activeKey, persistKey, mode, selector, insetX, underlineHeight, settleDelay, scrollIntoView]);

  return { containerRef, indicatorRef };
}
