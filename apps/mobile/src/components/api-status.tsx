import { useQuery } from "@tanstack/react-query";
import { View } from "react-native";

import { Text } from "#src/components/ui/text.tsx";
import { api } from "#src/lib/api.ts";

type ApiState = "error" | "ok" | "pending";

const StatusPill = ({ label, state }: { label: string; state: ApiState }) => {
  if (state === "pending") {
    return (
      <View
        accessibilityLabel={label}
        className="border-border bg-background flex-row items-center gap-1.5 self-start rounded-full border px-2.5 py-1"
      >
        <View className="bg-muted-foreground size-1.5 rounded-full" />
        <Text className="text-muted-foreground text-xs">{label}</Text>
      </View>
    );
  }

  if (state === "ok") {
    return (
      <View
        accessibilityLabel={label}
        className="border-border bg-background flex-row items-center gap-1.5 self-start rounded-full border px-2.5 py-1"
      >
        <View className="bg-success size-1.5 rounded-full" />
        <Text className="text-foreground text-xs">{label}</Text>
      </View>
    );
  }

  return (
    <View
      accessibilityLabel={label}
      className="border-border bg-background flex-row items-center gap-1.5 self-start rounded-full border px-2.5 py-1"
    >
      <View className="bg-destructive size-1.5 rounded-full" />
      <Text className="text-destructive text-xs">{label}</Text>
    </View>
  );
};

export const ApiStatus = () => {
  const health = useQuery(api.health.queryOptions());

  if (health.isPending) {
    return <StatusPill label="API 连接中" state="pending" />;
  }

  if (health.isSuccess) {
    return <StatusPill label="API 已连接" state="ok" />;
  }

  return <StatusPill label="API 不可用" state="error" />;
};
