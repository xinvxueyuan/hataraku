import { Menu } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { Text } from "#src/components/ui/text.tsx";

export const PortalHeader = ({
  name,
  onOpenMenu,
}: {
  name: string;
  onOpenMenu: () => void;
}) => (
  <View className="border-border bg-card flex-row items-center justify-between border-b px-4 py-3">
    <View className="min-w-0 flex-row items-center gap-2.5">
      <View
        accessibilityElementsHidden
        className="bg-primary size-5 shrink-0 items-center justify-center rounded-md"
        importantForAccessibility="no-hide-descendants"
      >
        <View className="bg-primary-foreground h-0.5 w-3 rounded-full" />
      </View>
      <Text className="text-foreground truncate text-lg font-bold tracking-tight">
        {name}
      </Text>
    </View>
    <Pressable
      accessibilityLabel="打开菜单"
      accessibilityRole="button"
      className="border-border bg-card active:bg-muted min-h-11 flex-row items-center gap-2 rounded-xl border px-3 active:opacity-80"
      hitSlop={4}
      onPress={onOpenMenu}
    >
      <Menu className="text-foreground" size={16} />
      <Text className="text-foreground text-sm font-semibold">菜单</Text>
    </Pressable>
  </View>
);
