import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { QueryProvider } from "#src/components/query-provider.tsx";
import { TodoList } from "#src/components/todo-list.tsx";
import { getQueryClient, serverApi } from "#src/server/query.ts";
import { getSession } from "#src/server/session.ts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "待办",
};

const TodosPage = async () => {
  if (!(await getSession())) {
    redirect("/login?redirect=%2Ftodos");
  }

  const queryClient = getQueryClient();
  await queryClient.query(serverApi.todos.list.queryOptions());

  return (
    <QueryProvider>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <TodoList />
      </HydrationBoundary>
    </QueryProvider>
  );
};

export default TodosPage;
