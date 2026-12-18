"use client";

import { useEffect } from "react";

const INTERACTIVE_SELECTOR = 'button, a[href], summary, [role="button"]';
const NO_PULSE_SELECTOR = "[data-ba-no-pulse]";
const DISABLED_SELECTOR = ":disabled, [disabled], [aria-disabled='true']";
const PULSE_TIMEOUT_MS = 650;
const MAX_LIVE_PULSES = 4;

const prefersReducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface CreatedPulse {
  pulse: HTMLDivElement;
  ring: HTMLSpanElement;
}

const createPulse = (clientX: number, clientY: number): CreatedPulse => {
  const pulse = document.createElement("div");

  pulse.className = "ba-click-pulse";
  pulse.setAttribute("aria-hidden", "true");
  pulse.style.setProperty("--ba-pulse-x", `${String(clientX)}px`);
  pulse.style.setProperty("--ba-pulse-y", `${String(clientY)}px`);

  const ring = document.createElement("span");

  ring.className = "ba-click-pulse-ring";
  ring.setAttribute("aria-hidden", "true");

  const core = document.createElement("span");

  core.className = "ba-click-pulse-core";
  core.setAttribute("aria-hidden", "true");

  pulse.append(ring, core);

  return { pulse, ring };
};

/**
 * A restrained confirmation pulse for primary mouse presses on interactive controls.
 *
 * The component renders nothing in React: the listener creates a transient fixed node inside the
 * nearest open dialog (so it paints in the dialog's top layer) or `document.body`. CSS owns the
 * motion, and `animationend` plus a timeout fallback remove the node so a missed animation event
 * cannot leave decoration behind.
 */
export const BaClickPulse = () => {
  useEffect(() => {
    const livePulses = new Map<HTMLElement, () => void>();

    const removePulse = (pulse: HTMLElement) => {
      const cleanup = livePulses.get(pulse);

      if (cleanup === undefined) {
        return;
      }

      livePulses.delete(pulse);
      cleanup();
      pulse.remove();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || event.pointerType !== "mouse") {
        return;
      }

      if (prefersReducedMotion()) {
        return;
      }

      const { target } = event;

      if (!(target instanceof Element)) {
        return;
      }

      if (target.closest(NO_PULSE_SELECTOR) !== null) {
        return;
      }

      const control = target.closest(INTERACTIVE_SELECTOR);

      if (!(control instanceof HTMLElement)) {
        return;
      }

      if (control.matches(DISABLED_SELECTOR)) {
        return;
      }

      if (livePulses.size >= MAX_LIVE_PULSES) {
        const oldest = livePulses.keys().next().value;

        if (oldest instanceof HTMLElement) {
          removePulse(oldest);
        }
      }

      const { pulse, ring } = createPulse(event.clientX, event.clientY);

      const host = control.closest("dialog") ?? document.body;

      host.append(pulse);

      let timeout = 0;

      const onAnimationEnd = (animationEvent: AnimationEvent) => {
        if (animationEvent.target === ring) {
          removePulse(pulse);
        }
      };

      const cleanup = () => {
        window.clearTimeout(timeout);
        ring.removeEventListener("animationend", onAnimationEnd);
      };

      livePulses.set(pulse, cleanup);
      timeout = window.setTimeout(() => {
        removePulse(pulse);
      }, PULSE_TIMEOUT_MS);
      ring.addEventListener("animationend", onAnimationEnd);
    };

    document.addEventListener("pointerdown", onPointerDown, { passive: true });

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);

      for (const pulse of livePulses.keys()) {
        removePulse(pulse);
      }
    };
  }, []);

  return null;
};
