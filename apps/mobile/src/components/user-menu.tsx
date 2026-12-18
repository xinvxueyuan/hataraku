import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react-native";
import { Alert, Pressable, View } from "react-native";

import { Text } from "#src/components/ui/text.tsx";
import { authClient } from "#src/lib/auth-client.ts";

export const UserMenu = ({ onSignedOut }: { onSignedOut?: () => void }) => {
  const { data: session } = authClient.useSession();
  const queryClient = useQueryClient();

  const signOut = useMutation({
    mutationFn: async () => {
      const result = await authClient.signOut();

      if (result.error) {
        throw new Error(result.error.message ?? result.error.statusText);
      }
    },
    onError: () => {
      Alert.alert("退出失败", "请稍后再试。");
    },
    onSuccess: () => {
      // The next account must not briefly see the previous account's cached rows.
      queryClient.clear();
      onSignedOut?.();
    },
  });

  if (!session) {
    return null;
  }

  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="text-muted-foreground flex-1 text-sm" numberOfLines={1}>
        {session.user.email}
      </Text>
      <Pressable
        accessibilityLabel="退出登录"
        accessibilityRole="button"
        className="border-border bg-card active:bg-muted size-11 items-center justify-center rounded-full border active:opacity-80"
        disabled={signOut.isPending}
        hitSlop={8}
        onPress={() => {
          signOut.mutate();
        }}
      >
        <LogOut className="text-foreground" size={20} />
      </Pressable>
    </View>
  );
};
