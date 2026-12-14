"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * ` / ` opens search from anywhere.
 *
 * Pages that already render a search field keep focus in place; every other page moves to `/search`
 * with a marker the form consumes once focusable. No modifier keys are intercepted, so browser and
 * OS shortcuts keep their meaning.
 */
export const GlobalSearchShortcut = () => {
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }

      const { target } = event;

      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      if (document.querySelector("dialog[open], details[open]") !== null) {
        return;
      }

      const existing = document.querySelector("#search-input");

      event.preventDefault();

      if (existing instanceof HTMLInputElement) {
        existing.focus();

        return;
      }

      router.push("/search?focus=1");
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [router]);

  return null;
};
