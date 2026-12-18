import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import {
  cappedRadius,
  controlHeights,
  disabledState,
  focusRing,
  iconSizing,
  iconSizes,
  invalidState,
  pressFeedback,
} from "../lib/recipes.ts";
import { cn } from "../lib/utils.ts";

const buttonVariants = cva(
  `group/button ${focusRing} ${invalidState} ${pressFeedback} ${disabledState} ${iconSizing} inline-flex shrink-0 items-center justify-center border bg-clip-padding font-semibold whitespace-nowrap select-none`,
  {
    variants: {
      variant: {
        default:
          "border-ba-line/70 bg-primary text-primary-foreground shadow-ba-control hover:bg-primary/85 aria-expanded:bg-primary/85",
        outline:
          "border-ba-line bg-button-white text-button-white-foreground shadow-ba-control hover:bg-secondary hover:text-secondary-foreground aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        secondary:
          "border-ba-line/70 bg-secondary text-secondary-foreground shadow-ba-control hover:bg-secondary/90 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "text-foreground hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground border-transparent bg-transparent",
        destructive:
          "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/15 dark:hover:bg-destructive/20 dark:focus-visible:ring-destructive/40",
        link: "text-ring hover:text-ring/80 border-transparent bg-transparent shadow-none",
      },
      size: {
        default: `${controlHeights.default} rounded-button gap-1.5 px-2.5 text-sm has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2`,
        xs: `${controlHeights.xs} gap-1 ${cappedRadius.sm} px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3`,
        sm: `${controlHeights.sm} gap-1 ${cappedRadius.md} text-control px-2.5 in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5`,
        lg: `${controlHeights.lg} rounded-button gap-1.5 px-2.5 text-sm has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2`,
        icon: `${iconSizes.default} rounded-button text-sm`,
        "icon-xs": `${iconSizes.xs} ${cappedRadius.sm} text-sm in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3`,
        "icon-sm": `${iconSizes.sm} ${cappedRadius.md} text-sm in-data-[slot=button-group]:rounded-lg`,
        "icon-lg": `${iconSizes.lg} rounded-button text-sm`,
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
