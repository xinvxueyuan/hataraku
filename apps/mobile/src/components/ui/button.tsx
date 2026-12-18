import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Pressable } from "react-native";
import type { PressableProps } from "react-native";

import { Text } from "#src/components/ui/text.tsx";

const buttonVariants = cva(
  "border-border h-12 min-h-11 flex-row items-center justify-center rounded-xl border px-5 active:opacity-80 disabled:opacity-40",
  {
    defaultVariants: { variant: "default" },
    variants: {
      variant: {
        default: "border-primary bg-primary active:bg-primary",
        outline: "border-border bg-button-white active:bg-secondary",
        secondary: "border-border bg-secondary active:bg-button-white",
      },
    },
  }
);

const labelVariants = cva("text-base font-semibold", {
  defaultVariants: { variant: "default" },
  variants: {
    variant: {
      default: "text-primary-foreground",
      outline: "text-button-white-foreground",
      secondary: "text-secondary-foreground",
    },
  },
});

type ButtonProps = PressableProps &
  VariantProps<typeof buttonVariants> & {
    readonly label: string;
    readonly labelClassName?: string;
  };

export const Button = ({
  className,
  label,
  labelClassName,
  variant,
  ...props
}: ButtonProps) => (
  <Pressable
    accessibilityRole="button"
    className={cn(buttonVariants({ variant }), className)}
    {...props}
  >
    <Text className={cn(labelVariants({ variant }), labelClassName)}>
      {label}
    </Text>
  </Pressable>
);
