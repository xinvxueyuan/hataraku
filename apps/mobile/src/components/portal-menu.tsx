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
        <View className="bg-background border-border max-h-[86%] rounded-t-3xl border-t px-5 pt-5">
          <View className="flex-row items-center justify-between">
            <Text
              accessibilityRole="header"
              className="text-foreground text-xl font-semibold tracking-tight"
            >
              浏览夜行栈
            </Text>
            <Pressable
              accessibilityLabel="关闭菜单"
              accessibilityRole="button"
              className="size-11 items-center justify-center rounded-full active:opacity-60"
              hitSlop={4}
              onPress={onClose}
            >
              <X className="text-muted-foreground" size={20} />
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
                <View className="border-border flex-row flex-wrap border-t">
                  {group.links.map((link) => (
                    <Pressable
                      accessibilityRole="link"
                      className="border-border min-h-11 w-1/2 flex-row items-center justify-between gap-2 border-b pr-3 active:opacity-60"
                      key={link.href}
                      onPress={() => {
                        follow(link.href);
                      }}
                    >
                      <Text className="text-foreground text-sm">
                        {link.label}
                      </Text>
                      <ChevronRight
                        className="text-muted-foreground"
                        size={14}
                      />
                    </Pressable>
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
                    className="border-border min-h-11 flex-row items-center gap-2 rounded-lg border px-3 active:opacity-60"
                    onPress={() => {
                      onClose();
                      router.push("/todos");
                    }}
                  >
                    <ListChecks className="text-primary" size={18} />
                    <Text className="text-foreground text-sm">待办事项</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  className="bg-primary min-h-11 flex-row items-center justify-center rounded-lg px-4 active:opacity-80"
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
