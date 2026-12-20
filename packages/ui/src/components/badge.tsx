import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";

import { focusRing, invalidState } from "../lib/recipes.ts";
import { cn } from "../lib/utils.ts";

const badgeVariants = cva(
  `group/badge ${focusRing} ${invalidState} inline-flex min-h-5 w-fit max-w-full min-w-0 items-center justify-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold wrap-anywhere whitespace-normal has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:pointer-events-none [&>svg]:size-3!`,
  {
    variants: {
      variant: {
        default:
          "border-ba-line/70 bg-primary text-primary-foreground [a]:hover:bg-primary/85",
        secondary:
          "border-ba-line/70 bg-secondary text-secondary-foreground [a]:hover:bg-secondary/90",
        destructive:
          "border-destructive/30 bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/15 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/15",
        outline:
          "border-ba-line bg-button-white text-button-white-foreground [a]:hover:bg-secondary [a]:hover:text-secondary-foreground",
        ghost:
          "text-muted-foreground hover:bg-accent hover:text-accent-foreground border-transparent bg-transparent",
        link: "text-ring hover:text-ring/80 border-transparent bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

export { Badge, badgeVariants };
