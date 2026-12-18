import { useRouter } from "expo-router";
import { ChevronRight, ListChecks, X } from "lucide-react-native";
import { Modal, Pressable, ScrollView, View } from "react-native";

import { Text } from "#src/components/ui/text.tsx";
import { UserMenu } from "#src/components/user-menu.tsx";
import { apiUrl } from "#src/env.ts";
import { openPortalUrl } from "#src/lib/browser.ts";
import {
  PORTAL_BROWSE_LINKS,
  PORTAL_NAV_LINKS,
  portalUrl,
} from "#src/lib/portal-home.ts";

const MENU_GROUPS = [
  {
    links: PORTAL_NAV_LINKS,
    title: "站点",
  },
  {
    links: PORTAL_BROWSE_LINKS,
    title: "继续浏览",
  },
] as const;

export const PortalMenu = ({
  onClose,
  signedIn,
  visible,
}: {
  onClose: () => void;
  signedIn: boolean;
  visible: boolean;
}) => {
  const router = useRouter();

  const follow = (href: string) => {
    onClose();

    if (href === "/") {
      return;
    }

    if (href === "/search") {
      router.push("/search");

      return;
    }

    void openPortalUrl(portalUrl(apiUrl, href));
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View className="bg-overlay flex-1 justify-end">
        <Pressable
          accessibilityLabel="关闭菜单"
          accessibilityRole="button"
          className="flex-1"
          onPress={onClose}
        />
        <View className="bg-card border-border max-h-[86%] rounded-t-3xl border border-b-0 px-5 pt-5">
          <View className="flex-row items-center justify-between">
            <View className="gap-1.5">
              <Text
                accessibilityRole="header"
                className="text-foreground text-xl font-bold tracking-tight"
              >
                浏览夜行栈
              </Text>
              <View
                accessibilityElementsHidden
                className="bg-highlight h-1 w-14 rounded-full"
                importantForAccessibility="no-hide-descendants"
              />
            </View>
            <Pressable
              accessibilityLabel="关闭菜单"
              accessibilityRole="button"
              className="border-border bg-card active:bg-muted size-11 items-center justify-center rounded-full border active:opacity-80"
              hitSlop={4}
              onPress={onClose}
            >
              <X className="text-foreground" size={20} />
            </Pressable>
          </View>
          <ScrollView
            className="mt-3 shrink"
            contentContainerClassName="gap-7 pb-10"
            showsVerticalScrollIndicator={false}
          >
            {MENU_GROUPS.map((group) => (
              <View className="gap-2" key={group.title}>
                <Text className="text-muted-foreground text-xs font-semibold tracking-widest">
                  {group.title}
                </Text>
                <View className="flex-row flex-wrap">
                  {group.links.map((link) => (
                    <View className="w-1/2 p-1" key={link.href}>
                      <Pressable
                        accessibilityRole="link"
                        className="border-border bg-card active:bg-muted min-h-11 flex-row items-center justify-between gap-2 rounded-xl border px-3 py-2 active:opacity-90"
                        onPress={() => {
                          follow(link.href);
                        }}
                      >
                        <Text className="text-foreground text-sm font-medium">
                          {link.label}
                        </Text>
                        <ChevronRight
                          className="text-muted-foreground"
                          size={14}
                        />
                      </Pressable>
                    </View>
                  ))}
                </View>
              </View>
            ))}

            <View className="border-border gap-3 border-t pt-5">
              <Text className="text-muted-foreground text-xs font-semibold tracking-widest">
                账号
              </Text>
              {signedIn ? (
                <View className="gap-3">
                  <UserMenu onSignedOut={onClose} />
                  <Pressable
                    accessibilityRole="link"
                    className="border-border bg-card active:bg-muted min-h-11 flex-row items-center gap-2 rounded-xl border px-3 active:opacity-90"
                    onPress={() => {
                      onClose();
                      router.push("/todos");
                    }}
                  >
                    <ListChecks className="text-ring" size={18} />
                    <Text className="text-foreground text-sm font-semibold">
                      待办事项
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  className="border-primary bg-primary min-h-11 flex-row items-center justify-center rounded-xl border px-4 active:opacity-80"
                  onPress={() => {
                    onClose();
                    router.push("/login");
                  }}
                >
                  <Text className="text-primary-foreground text-sm font-semibold">
                    登录
                  </Text>
                </Pressable>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
