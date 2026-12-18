"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * `/`, `Ctrl+K` and `Cmd+K` open search from anywhere.
 *
 * Pages that already render a search field keep focus in place; every other page moves to
 * `/search` with a marker the form consumes once focusable. Editable targets and open menus/dialogs
 * keep their own key handling.
 */
export const GlobalSearchShortcut = () => {
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isSlash =
        event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey;

      const isCommandK =
        event.key.toLowerCase() === "k" &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey;

      if ((!isSlash && !isCommandK) || event.defaultPrevented) {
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
