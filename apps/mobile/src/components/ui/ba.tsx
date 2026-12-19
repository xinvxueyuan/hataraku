import { cn } from "cn";
import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "#src/components/ui/text.tsx";

/** The short cyan bar that marks a surface as a BA card or content row. */
export const AccentBar = ({ className }: { className?: string }) => (
  <View
    accessibilityElementsHidden
    className={cn("bg-primary w-1 self-stretch rounded-full", className)}
    importantForAccessibility="no-hide-descendants"
  />
);

/** A section heading with the short yellow underline from the BA web language. */
export const SectionHeading = ({
  children,
  className,
  underlineClassName,
}: {
  children: ReactNode;
  className?: string;
  underlineClassName?: string;
}) => (
  <View className="gap-1.5">
    <Text
      className={cn(
        "text-foreground text-2xl font-bold tracking-tight",
        className
      )}
    >
      {children}
    </Text>
    <View
      accessibilityElementsHidden
      className={cn("bg-highlight h-1 w-14 rounded-full", underlineClassName)}
      importantForAccessibility="no-hide-descendants"
    />
  </View>
);

/** The compact light-blue pill used for kinds, counts and badges. */
export const Chip = ({
  children,
  className,
  textClassName,
}: {
  children: ReactNode;
  className?: string;
  textClassName?: string;
}) => (
  <View
    className={cn(
      "border-ba-line bg-secondary self-start rounded-full border px-2.5 py-1",
      className
    )}
  >
    <Text
      className={cn(
        "text-secondary-foreground text-xs font-semibold",
        textClassName
      )}
    >
      {children}
    </Text>
  </View>
);
