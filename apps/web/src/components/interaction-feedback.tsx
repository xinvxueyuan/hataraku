"use client";

import { useEffect } from "react";

export const InteractionFeedback = () => {
  useEffect(() => {
    const active = new Set<HTMLElement>();

    const remove = (element: HTMLElement) => {
      active.delete(element);
      element.remove();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (
        event.button !== 0 ||
        event.pointerType !== "mouse" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        !(event.target instanceof Element)
      ) {
        return;
      }

      const control = event.target.closest(
        'button, a[href], summary, [role="button"]'
      );

      if (
        control === null ||
        control.matches(":disabled, [aria-disabled='true']")
      ) {
        return;
      }

      const feedback = document.createElement("div");
      feedback.className = "interaction-feedback";
      feedback.setAttribute("aria-hidden", "true");
      feedback.style.setProperty("--feedback-x", `${event.clientX}px`);
      feedback.style.setProperty("--feedback-y", `${event.clientY}px`);
      const ring = document.createElement("span");
      ring.className = "interaction-feedback-ring";
      feedback.append(ring);
      (control.closest("dialog") ?? document.body).append(feedback);
      active.add(feedback);
      ring.addEventListener(
        "animationend",
        () => {
          remove(feedback);
        },
        {
          once: true,
        }
      );
      window.setTimeout(() => {
        remove(feedback);
      }, 600);
    };

    document.addEventListener("pointerdown", onPointerDown, { passive: true });

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);

      for (const element of active) {
        remove(element);
      }
    };
  }, []);

  return null;
};
