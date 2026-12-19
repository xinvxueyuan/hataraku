"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type {
  ComponentProps,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
} from "react";

import { Button } from "@hataraku/ui/components/button";

/**
 * The two pieces every admin form repeats: the failure banner and the save/delete row.
 *
 * Keeping them here means a failed procedure reads the same on all four writing surfaces, and the
 * forms themselves stay about their fields.
 */
export const FormFailure = ({
  className = "",
  message,
}: {
  className?: string;
  message: string | null;
}) =>
  message === null ? null : (
    <p
      className={`border-destructive/40 bg-destructive/5 text-destructive rounded-md border px-3 py-2 text-sm ${className}`}
      role="alert"
    >
      {message}
    </p>
  );

/** The first failure among the form's mutations, or `null` when all of them are idle. */
export const firstFailure = (errors: (Error | null)[]): string | null =>
  errors
    .map((error) => (error === null ? null : error.message))
    .find((message) => message !== null) ?? null;

/** An optional text field: an empty box means "no value", not an empty string. */
export const optionalText = (value: string): string | null =>
  value.trim() === "" ? null : value.trim();

/** A comma-separated tag field as the list of non-empty tags the API accepts. */
export const splitTags = (value: string): string[] =>
  value.split(",").flatMap((tag) => {
    const trimmed = tag.trim();

    return trimmed === "" ? [] : [trimmed];
  });

/** A textarea holding one value per line, for image-key lists. */
export const splitLines = (value: string): string[] =>
  value.split("\n").flatMap((line) => {
    const trimmed = line.trim();

    return trimmed === "" ? [] : [trimmed];
  });

type ButtonProps = ComponentProps<typeof Button>;

/**
 * Warns before the tab closes while `dirty` holds. The visible marker covers the in-app navigation
 * the browser cannot intercept.
 */
export const useUnloadGuard = (dirty: boolean) => {
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
      }
    };

    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [dirty]);
};

/**
 * Whether a form differs from the last saved snapshot.
 *
 * The snapshot is taken when the save starts, not when it succeeds: an edit made while the request
 * is in flight is not part of what was stored, so it must stay flagged as unsaved.
 */
export const useUnsavedChanges = (
  snapshot: string,
  isPending: boolean,
  isSuccess: boolean
): boolean => {
  const [baseline, setBaseline] = useState(snapshot);
  const pendingSnapshot = useRef("");
  const capturing = useRef(false);

  useEffect(() => {
    if (isPending) {
      if (!capturing.current) {
        pendingSnapshot.current = snapshot;
        capturing.current = true;
      }
    } else {
      if (isSuccess && capturing.current) {
        setBaseline(pendingSnapshot.current);
      }

      capturing.current = false;
    }
  }, [isPending, isSuccess, snapshot]);

  const dirty = snapshot !== baseline;

  useUnloadGuard(dirty);

  return dirty;
};

/**
 * A destructive action that asks once before it runs.
 *
 * The editor forms use `FormActions`; this is the same confirmation for a row action, where a
 * misclick would otherwise delete a post, a photo or a release with no second look. The prompt
 * expires on its own, so a row left in the confirming state cannot be deleted by a later stray
 * click.
 */
export const ConfirmDeleteButton = ({
  ariaLabel,
  className = "",
  confirmLabel = "确认删除",
  confirmSize = "default",
  disabled = false,
  icon,
  label = "删除",
  onConfirm,
  size = "default",
  variant = "ghost",
}: {
  ariaLabel?: string;
  className?: string;
  confirmLabel?: string;
  confirmSize?: ButtonProps["size"];
  disabled?: boolean;
  icon?: ReactNode;
  label?: string;
  onConfirm: () => void;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
}) => {
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmationRef = useRef<HTMLSpanElement>(null);
  const restoreFocusRef = useRef(false);
  const dialogId = useId();

  const closeConfirmation = useCallback((restoreFocus: boolean) => {
    if (
      restoreFocus ||
      (confirmationRef.current?.contains(document.activeElement) ?? false)
    ) {
      restoreFocusRef.current = true;
    }

    setConfirming(false);
  }, []);

  const cancelOnEscape = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeConfirmation(true);
      }
    },
    [closeConfirmation]
  );

  useEffect(() => {
    if (confirming) {
      cancelRef.current?.focus();

      return;
    }

    if (restoreFocusRef.current) {
      restoreFocusRef.current = false;
      triggerRef.current?.focus();
    }
  }, [confirming]);

  useEffect(() => {
    const timer = confirming
      ? window.setTimeout(() => {
          closeConfirmation(false);
        }, 5000)
      : undefined;

    return () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [closeConfirmation, confirming]);

  if (!confirming) {
    return (
      <Button
        aria-label={ariaLabel}
        aria-controls={dialogId}
        aria-haspopup="dialog"
        className={className}
        disabled={disabled}
        focusableWhenDisabled={disabled}
        onClick={() => {
          setConfirming(true);
        }}
        ref={triggerRef}
        size={size}
        type="button"
        variant={variant}
      >
        {icon ?? label}
      </Button>
    );
  }

  return (
    <span
      aria-label={ariaLabel === undefined ? "确认删除" : `确认${ariaLabel}`}
      className={`inline-flex items-center gap-2 ${className}`}
      id={dialogId}
      ref={confirmationRef}
      role="alertdialog"
    >
      <Button
        disabled={disabled}
        onClick={() => {
          closeConfirmation(true);
        }}
        onKeyDown={cancelOnEscape}
        ref={cancelRef}
        size={confirmSize}
        type="button"
        variant="outline"
      >
        取消
      </Button>
      <Button
        disabled={disabled}
        onClick={() => {
          closeConfirmation(true);
          onConfirm();
        }}
        onKeyDown={cancelOnEscape}
        size={confirmSize}
        type="button"
        variant="destructive"
      >
        {confirmLabel}
      </Button>
    </span>
  );
};

export const FormActions = ({
  dirty,
  deleteLabel,
  isCreating,
  isDeleting,
  isSaving,
  onDelete,
  previewHref,
  submitLabel,
}: {
  dirty?: boolean;
  deleteLabel?: string;
  isCreating?: boolean;
  isDeleting?: boolean;
  isSaving: boolean;
  onDelete?: () => void;
  previewHref?: string;
  submitLabel: string;
}) => {
  const deleting = isDeleting === true;
  const busy = isSaving || isCreating === true || deleting;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button disabled={busy} type="submit">
        {submitLabel}
      </Button>

      {previewHref === undefined ? null : (
        <Button
          nativeButton={false}
          render={
            <a
              aria-label="预览"
              href={previewHref}
              rel="noopener noreferrer"
              target="_blank"
            />
          }
          variant="outline"
        >
          预览
        </Button>
      )}

      <output aria-live="polite" className="text-muted-foreground text-xs">
        {dirty === true ? "有未保存的更改" : ""}
      </output>

      {deleteLabel === undefined || onDelete === undefined ? null : (
        <ConfirmDeleteButton
          className="ml-auto"
          disabled={busy}
          label={deleteLabel}
          onConfirm={onDelete}
          variant="destructive"
        />
      )}
    </div>
  );
};
