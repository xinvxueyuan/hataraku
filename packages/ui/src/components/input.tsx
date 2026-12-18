import { Input as InputPrimitive } from "@base-ui/react/input";
import * as React from "react";

import { disabledState, focusRing, invalidState } from "../lib/recipes.ts";
import { cn } from "../lib/utils.ts";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        `border-input bg-card text-foreground shadow-ba-control file:text-foreground placeholder:text-muted-foreground ${focusRing} ${invalidState} ${disabledState} disabled:bg-muted disabled:text-muted-foreground h-8 w-full min-w-0 rounded-lg border px-2.5 py-1 text-base transition-colors file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-semibold disabled:cursor-not-allowed md:text-sm`,
        className
      )}
      {...props}
    />
  );
}

export { Input };
