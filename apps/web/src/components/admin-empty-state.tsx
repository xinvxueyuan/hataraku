import type { ReactNode } from "react";

import { Card } from "@hataraku/ui/components/card";

/**
 * The card surface shared by empty settings collections. The caller owns the message and any
 * links or actions placed inside it.
 */
export const AdminEmptyState = ({ children }: { children: ReactNode }) => (
  <Card>
    <div
      className="text-muted-foreground px-4 py-8 text-center text-sm"
      data-slot="admin-empty-state"
    >
      {children}
    </div>
  </Card>
);
