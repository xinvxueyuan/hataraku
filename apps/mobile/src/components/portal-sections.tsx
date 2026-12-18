import { cn } from "cn";
import { ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { Keyboard, Pressable, View, useWindowDimensions } from "react-native";

import { ApiStatus } from "#src/components/api-status.tsx";
import { AccentBar, Chip, SectionHeading } from "#src/components/ui/ba.tsx";
import { Button } from "#src/components/ui/button.tsx";
import { Input } from "#src/components/ui/input.tsx";
import { Text } from "#src/components/ui/text.tsx";
import { PORTAL_FEED_LINKS, PORTAL_NAV_LINKS } from "#src/lib/portal-home.ts";
import type {
  PortalDocument,
  PortalHome,
  PortalModule,
  PortalPost,
} from "#src/lib/portal-home.ts";

type OpenPath = (href: string) => void;

export const PortalHero = ({
  hero,
  onOpen,
  onSearch,
}: {
  hero: PortalHome["hero"];
  onOpen: OpenPath;
  onSearch: (query: string) => void;
}) => {
  const [query, setQuery] = useState("");
  const { width } = useWindowDimensions();
  const { cta, ctaHref } = hero;

  const submitSearch = () => {
    Keyboard.dismiss();
    onSearch(query);
  };

  return (
    <View className="gap-5">
      <View className="gap-3">
        {hero.badge === null ? null : <Chip>{hero.badge}</Chip>}
        <Text
          className={
            width < 360
              ? "text-foreground text-5xl leading-none font-bold tracking-tight"
              : "text-foreground text-6xl leading-none font-bold tracking-tight"
          }
        >
          {hero.heading}
        </Text>
      </View>
      <View className="gap-3">
        {hero.tagline === null ? null : (
          <Text className="text-foreground text-xl leading-7 font-medium">
            {hero.tagline}
          </Text>
        )}
        {hero.description === null ? null : (
          <Text className="text-muted-foreground text-base leading-7">
            {hero.description}
          </Text>
        )}
      </View>

      <View className="border-border bg-card flex-row items-center gap-2 rounded-2xl border p-2">
        <Input
          accessibilityLabel="搜索关键词"
          autoCapitalize="none"
          autoCorrect={false}
          className="h-11 flex-1 border-0 bg-transparent px-3 text-sm"
          onChangeText={setQuery}
          onSubmitEditing={submitSearch}
          placeholder="输入关键词"
          returnKeyType="search"
          value={query}
        />
        <Button
          className="h-11 rounded-xl px-4"
          label="搜索"
          labelClassName="text-sm font-semibold"
          onPress={submitSearch}
          variant="secondary"
        />
      </View>

      {cta === null || ctaHref === null ? null : (
        <View className="flex-row flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            className="h-11 min-h-11 rounded-xl px-5"
            label={cta}
            labelClassName="text-sm font-semibold"
            onPress={() => {
              onOpen(ctaHref);
            }}
          />
          {hero.meta === null ? null : (
            <Text className="text-muted-foreground text-xs">{hero.meta}</Text>
          )}
        </View>
      )}
    </View>
  );
};

export const RecentWriting = ({
  onOpen,
  posts,
}: {
  onOpen: OpenPath;
  posts: readonly PortalPost[];
}) => (
  <View className="gap-3">
    <View className="flex-row items-center justify-between gap-4">
      <SectionHeading className="text-base" underlineClassName="w-8">
        最近写作
      </SectionHeading>
      <Pressable
        accessibilityRole="link"
        className="min-h-11 justify-center rounded-lg px-1 active:opacity-60"
        hitSlop={8}
        onPress={() => {
          onOpen("/blog");
        }}
      >
        <Text className="text-ring text-xs font-semibold">全部 →</Text>
      </Pressable>
    </View>
    {posts.length === 0 ? (
      <View className="border-border bg-card rounded-xl border p-4">
        <Text className="text-muted-foreground text-sm leading-6">
          还没有文章。先从写作开始。
        </Text>
      </View>
    ) : (
      <View className="gap-2">
        {posts.map((post, index) => (
          <Pressable
            accessibilityRole="link"
            className="border-border bg-card active:bg-muted flex-row items-stretch gap-3 rounded-xl border p-3 active:opacity-90"
            key={post.id}
            onPress={() => {
              onOpen(post.href);
            }}
          >
            <AccentBar />
            <View className="min-w-0 flex-1 gap-1.5">
              <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
                {post.date === null ? null : (
                  <Text className="text-muted-foreground text-xs">
                    {post.date}
                  </Text>
                )}
                {post.readingMinutes === null ? null : (
                  <Text className="text-muted-foreground text-xs">
                    {post.readingMinutes} 分钟
                  </Text>
                )}
              </View>
              <Text
                className={cn(
                  "text-foreground leading-snug font-bold tracking-tight",
                  index === 0 ? "text-xl" : "text-lg"
                )}
              >
                {post.title}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    )}
  </View>
);

export const RecentDocument = ({
  doc,
  onOpen,
}: {
  doc: PortalDocument;
  onOpen: OpenPath;
}) => (
  <Pressable
    accessibilityRole="link"
    className="border-border bg-card active:bg-muted flex-row items-stretch gap-3 rounded-xl border p-3.5 active:opacity-90"
    onPress={() => {
      onOpen(doc.href);
    }}
  >
    <AccentBar />
    <View className="min-w-0 flex-1 gap-1.5">
      <View className="gap-1">
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <Text className="text-muted-foreground text-sm">{doc.label}</Text>
          {doc.date === null ? null : (
            <Text className="text-muted-foreground text-sm">{doc.date}</Text>
          )}
        </View>
        <View
          accessibilityElementsHidden
          className="bg-highlight h-0.5 w-8 rounded-full"
          importantForAccessibility="no-hide-descendants"
        />
      </View>
      <Text className="text-foreground text-xl leading-snug font-bold tracking-tight">
        {doc.title}
      </Text>
    </View>
  </Pressable>
);

export const ContentIndex = ({
  modules,
  onOpen,
}: {
  modules: readonly PortalModule[];
  onOpen: OpenPath;
}) => (
  <View className="gap-4">
    <View className="gap-2">
      <SectionHeading>内容索引</SectionHeading>
      <Text className="text-muted-foreground text-sm leading-6">
        从最近一次记录进入，再沿目录继续阅读。
      </Text>
    </View>
    <View className="gap-2">
      {modules.map((module) => (
        <Pressable
          accessibilityRole="link"
          className="border-border bg-card active:bg-muted flex-row items-stretch gap-3 rounded-xl border p-4 active:opacity-90"
          key={module.key}
          onPress={() => {
            onOpen(module.href);
          }}
        >
          <AccentBar />
          <View className="min-w-0 flex-1 gap-1.5">
            <View className="flex-row items-center justify-between gap-3">
              <Text className="text-foreground text-xl font-bold tracking-tight">
                {module.label}
              </Text>
              {module.meta === null ? null : (
                <Chip className="self-center py-0.5" textClassName="text-xs">
                  {module.meta}
                </Chip>
              )}
            </View>
            <Text className="text-muted-foreground text-sm leading-6">
              {module.description}
            </Text>
          </View>
          <ChevronRight className="text-muted-foreground mt-1" size={18} />
        </Pressable>
      ))}
    </View>
  </View>
);

const FooterLinks = ({
  links,
  onOpen,
}: {
  links: readonly { href: string; label: string }[];
  onOpen: OpenPath;
}) => (
  <View className="flex-row flex-wrap">
    {links.map((link) => (
      <Pressable
        accessibilityRole="link"
        className="active:bg-muted min-h-11 w-1/2 justify-center rounded-lg px-1 active:opacity-80"
        key={link.href}
        onPress={() => {
          onOpen(link.href);
        }}
      >
        <Text className="text-muted-foreground text-sm">{link.label}</Text>
      </Pressable>
    ))}
  </View>
);

export const PortalFooter = ({
  home,
  onOpen,
}: {
  home: PortalHome;
  onOpen: OpenPath;
}) => (
  <View className="border-border gap-7 border-t pt-8">
    <View className="gap-2">
      <Text className="text-foreground text-lg font-bold tracking-tight">
        {home.footer.title}
      </Text>
      {home.footer.description === null ? null : (
        <Text className="text-muted-foreground text-sm leading-6">
          {home.footer.description}
        </Text>
      )}
    </View>
    <View className="gap-5">
      <FooterLinks links={PORTAL_NAV_LINKS} onOpen={onOpen} />
      <FooterLinks links={PORTAL_FEED_LINKS} onOpen={onOpen} />
    </View>
    <View className="border-border flex-row flex-wrap items-center gap-3 border-t pt-4">
      <Text className="text-muted-foreground text-xs">
        © {home.brand.name} · 把代码、学习与生活写成可读的记录
      </Text>
      <ApiStatus />
    </View>
  </View>
);
