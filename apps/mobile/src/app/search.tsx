import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { Keyboard, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AccentBar, Chip } from "#src/components/ui/ba.tsx";
import { Button } from "#src/components/ui/button.tsx";
import { Input } from "#src/components/ui/input.tsx";
import { Text } from "#src/components/ui/text.tsx";
import { apiUrl } from "#src/env.ts";
import { api } from "#src/lib/api.ts";
import { openPortalUrl } from "#src/lib/browser.ts";
import {
  formatPortalDate,
  portalUrl,
  searchPortalUrl,
} from "#src/lib/portal-home.ts";
import { SEARCH_KIND_LABELS, searchHitHref } from "#src/lib/search-hit.ts";
import type { SearchHit } from "#src/lib/search-hit.ts";

const openHit = (hit: SearchHit) => {
  void openPortalUrl(portalUrl(apiUrl, searchHitHref(hit)));
};

const SearchHitRow = ({ hit }: { hit: SearchHit }) => {
  const date = formatPortalDate(hit.publishedAt);

  return (
    <Pressable
      accessibilityRole="link"
      className="border-border bg-card active:bg-muted flex-row items-stretch gap-3 rounded-xl border p-4 active:opacity-90"
      onPress={() => {
        openHit(hit);
      }}
    >
      <AccentBar />
      <View className="min-w-0 flex-1 gap-1.5">
        <View className="flex-row flex-wrap items-center gap-2">
          <Chip className="py-0.5" textClassName="text-xs">
            {SEARCH_KIND_LABELS[hit.kind]}
          </Chip>
          {date === null ? null : (
            <Text className="text-muted-foreground text-xs">{date}</Text>
          )}
          {hit.readingMinutes === undefined ||
          hit.readingMinutes === null ? null : (
            <Text className="text-muted-foreground text-xs">
              {hit.readingMinutes} 分钟
            </Text>
          )}
        </View>
        <Text className="text-foreground text-xl leading-snug font-bold tracking-tight">
          {hit.title}
        </Text>
        {hit.description === null || hit.description === undefined ? null : (
          <Text className="text-muted-foreground text-sm leading-6">
            {hit.description}
          </Text>
        )}
        {hit.snippet === null ||
        hit.snippet === undefined ||
        hit.snippet.text === hit.description ? null : (
          <Text className="text-muted-foreground text-sm leading-6">
            {hit.snippet.text}
          </Text>
        )}
      </View>
      <ChevronRight className="text-muted-foreground mt-1" size={18} />
    </Pressable>
  );
};

const Search = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string | string[] }>();

  const initialQuery = Array.isArray(params.q)
    ? (params.q[0] ?? "")
    : (params.q ?? "");

  const [query, setQuery] = useState(initialQuery);
  const [submitted, setSubmitted] = useState(initialQuery.trim());

  const result = useQuery({
    ...api.search.query.queryOptions({
      input: { page: 1, pageSize: 50, q: submitted },
    }),
    enabled: submitted !== "",
    retry: false,
    staleTime: 60_000,
  });

  const hits = result.data?.items ?? [];

  const submitSearch = () => {
    const next = query.trim();

    Keyboard.dismiss();
    setSubmitted(next);
    router.setParams({ q: next });
  };

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();

      return;
    }

    router.replace("/");
  };

  const renderResults = () => {
    if (submitted === "") {
      return (
        <View className="border-border bg-card rounded-2xl border p-4">
          <Text className="text-muted-foreground text-sm leading-6">
            输入关键词，搜索文章、微言、项目与工具箱。
          </Text>
        </View>
      );
    }

    if (result.isPending) {
      return (
        <View className="border-border bg-card rounded-2xl border p-4">
          <Text className="text-muted-foreground text-sm">正在搜索…</Text>
        </View>
      );
    }

    if (result.isError) {
      return (
        <View className="border-border bg-card gap-3 rounded-2xl border p-4">
          <Text className="text-destructive text-sm">
            搜索暂时不可用，请稍后再试。
          </Text>
          <Button
            className="h-11 self-start rounded-xl px-4"
            label="重试"
            labelClassName="text-sm font-semibold"
            onPress={() => {
              void result.refetch();
            }}
            variant="outline"
          />
        </View>
      );
    }

    if (hits.length === 0) {
      return (
        <View className="border-border bg-card rounded-2xl border p-4">
          <Text className="text-muted-foreground text-sm leading-6">
            {`没有找到与「${submitted}」匹配的内容。`}
          </Text>
        </View>
      );
    }

    return (
      <View className="gap-3">
        <Text className="text-muted-foreground text-sm">
          找到 {result.data?.total ?? hits.length} 条结果
        </Text>
        <View className="gap-3">
          {hits.map((hit) => (
            <SearchHitRow hit={hit} key={`${hit.kind}-${hit.id}`} />
          ))}
        </View>
        {(result.data?.total ?? 0) > hits.length ? (
          <Button
            className="h-11 self-start rounded-xl px-4"
            label="在网页中查看全部结果"
            labelClassName="text-sm font-semibold"
            onPress={() => {
              void openPortalUrl(searchPortalUrl(apiUrl, submitted));
            }}
            variant="secondary"
          />
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView
      className="bg-background flex-1"
      edges={["top", "right", "bottom", "left"]}
    >
      <View className="border-border bg-card flex-row items-center gap-2 border-b px-2 py-2">
        <Pressable
          accessibilityLabel="返回"
          accessibilityRole="button"
          className="border-border bg-card active:bg-muted size-11 items-center justify-center rounded-full border active:opacity-80"
          hitSlop={4}
          onPress={goBack}
        >
          <ChevronLeft className="text-foreground" size={22} />
        </Pressable>
        <View className="gap-1">
          <Text
            accessibilityRole="header"
            className="text-foreground text-xl font-bold tracking-tight"
          >
            搜索
          </Text>
          <View
            accessibilityElementsHidden
            className="bg-highlight h-1 w-10 rounded-full"
            importantForAccessibility="no-hide-descendants"
          />
        </View>
      </View>
      <ScrollView
        className="bg-background flex-1"
        contentContainerClassName="bg-background pt-5 pb-12"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-2xl gap-6 self-center px-4">
          <View className="border-border bg-card flex-row items-center gap-2 rounded-2xl border p-2">
            <Input
              accessibilityLabel="搜索关键词"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus={initialQuery === ""}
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

          {renderResults()}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Search;
