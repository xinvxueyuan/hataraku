import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import type { ScrollViewInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PortalHeader } from "#src/components/portal-header.tsx";
import { PortalMenu } from "#src/components/portal-menu.tsx";
import {
  ContentIndex,
  PortalFooter,
  PortalHero,
  RecentDocument,
  RecentWriting,
} from "#src/components/portal-sections.tsx";
import { apiUrl } from "#src/env.ts";
import { api } from "#src/lib/api.ts";
import { authClient } from "#src/lib/auth-client.ts";
import { openPortalUrl } from "#src/lib/browser.ts";
import { buildPortalHome, portalUrl } from "#src/lib/portal-home.ts";

const HOME_QUERY = {
  retry: false,
  staleTime: 60_000,
} as const;

const openPath = (href: string) => {
  if (href === "/") {
    return;
  }

  const target = /^https?:\/\//u.test(href) ? href : portalUrl(apiUrl, href);

  void openPortalUrl(target);
};

const Home = () => {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const profile = useQuery({
    ...api.site.profile.queryOptions(),
    ...HOME_QUERY,
  });

  const writing = useQuery({
    ...api.posts.list.queryOptions({ input: { page: 1, pageSize: 3 } }),
    ...HOME_QUERY,
  });

  const projects = useQuery({
    ...api.content.projects.list.queryOptions({
      input: { page: 1, pageSize: 1 },
    }),
    ...HOME_QUERY,
  });

  const albums = useQuery({
    ...api.media.albums.list.queryOptions({
      input: { page: 1, pageSize: 1 },
    }),
    ...HOME_QUERY,
  });

  const tools = useQuery({
    ...api.content.tools.list.queryOptions({
      input: { page: 1, pageSize: 1 },
    }),
    ...HOME_QUERY,
  });

  const devices = useQuery({
    ...api.media.devices.list.queryOptions({
      input: { page: 1, pageSize: 1 },
    }),
    ...HOME_QUERY,
  });

  const skills = useQuery({
    ...api.content.skills.list.queryOptions(),
    ...HOME_QUERY,
  });

  const friends = useQuery({
    ...api.content.friends.list.queryOptions(),
    ...HOME_QUERY,
  });

  const home = buildPortalHome({
    albums: albums.data,
    devices: devices.data,
    friends: friends.data,
    profile: profile.data,
    projects: projects.data,
    skills: skills.data,
    tools: tools.data,
    writing: writing.data,
  });

  const handleOpen = (href: string) => {
    if (href === "/") {
      scrollRef.current?.scrollTo({ y: 0 });

      return;
    }

    if (href === "/search") {
      router.push("/search");

      return;
    }

    openPath(href);
  };

  const search = (query: string) => {
    const next = query.trim();

    if (next === "") {
      router.push("/search");

      return;
    }

    router.push({ params: { q: next }, pathname: "/search" });
  };

  return (
    <SafeAreaView
      className="bg-background flex-1"
      edges={["top", "right", "bottom", "left"]}
    >
      <PortalHeader
        name={home.brand.name}
        onOpenMenu={() => {
          setMenuOpen(true);
        }}
      />
      <ScrollView
        className="bg-background flex-1"
        contentContainerClassName="bg-background pt-6 pb-12"
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-2xl gap-9 self-center px-4">
          <View className="border-border gap-8 border-b pb-8">
            <PortalHero
              hero={home.hero}
              onOpen={handleOpen}
              onSearch={search}
            />
            <View className="gap-7">
              <RecentWriting onOpen={handleOpen} posts={home.writing.posts} />
              {home.recentDoc === null ? null : (
                <RecentDocument doc={home.recentDoc} onOpen={handleOpen} />
              )}
            </View>
          </View>
          <ContentIndex modules={home.modules} onOpen={handleOpen} />
          <PortalFooter home={home} onOpen={handleOpen} />
        </View>
      </ScrollView>
      <PortalMenu
        onClose={() => {
          setMenuOpen(false);
        }}
        signedIn={session !== null}
        visible={menuOpen}
      />
    </SafeAreaView>
  );
};

export default Home;
