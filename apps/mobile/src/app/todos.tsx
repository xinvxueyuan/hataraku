import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Circle, CircleCheck, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { AccentBar } from "#src/components/ui/ba.tsx";
import { Button } from "#src/components/ui/button.tsx";
import { Input } from "#src/components/ui/input.tsx";
import { Text } from "#src/components/ui/text.tsx";
import { api } from "#src/lib/api.ts";

const Separator = () => <View className="border-border ml-12 border-t" />;

const emptyTitle = ({
  isError,
  isPending,
}: {
  isError: boolean;
  isPending: boolean;
}) => {
  if (isError) {
    return "加载待办失败。";
  }

  return isPending ? "加载中…" : "还没有待办。";
};

const Todos = () => {
  const [title, setTitle] = useState("");
  const queryClient = useQueryClient();
  const todos = useQuery(api.todos.list.queryOptions());

  const invalidateTodos = {
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: api.todos.key() });
    },
  };

  const createTodo = useMutation(
    api.todos.create.mutationOptions(invalidateTodos)
  );

  const updateTodo = useMutation(
    api.todos.update.mutationOptions(invalidateTodos)
  );

  const deleteTodo = useMutation(
    api.todos.delete.mutationOptions(invalidateTodos)
  );

  const mutationError =
    createTodo.error ?? updateTodo.error ?? deleteTodo.error;

  const done = (todos.data ?? []).filter((todo) => todo.completed).length;

  return (
    <View className="bg-background flex-1 gap-4 px-5 pt-5">
      <View className="border-border bg-card flex-row items-center gap-2 rounded-2xl border p-2">
        <Input
          accessibilityLabel="新待办"
          className="h-11 flex-1 border-0 bg-transparent px-3"
          onChangeText={setTitle}
          placeholder="接下来要做什么？"
          value={title}
        />
        <Button
          className="h-11 min-h-11 rounded-xl px-4"
          disabled={createTodo.isPending || title.trim() === ""}
          label="添加"
          labelClassName="text-sm font-semibold"
          onPress={() => {
            createTodo.mutate(
              { title },
              {
                onSuccess: () => {
                  setTitle("");
                },
              }
            );
          }}
        />
      </View>
      {mutationError === null ? null : (
        <Text className="text-destructive text-sm">
          {mutationError.message}
        </Text>
      )}
      {todos.data !== undefined && todos.data.length > 0 && (
        <Text className="text-muted-foreground text-sm">
          已完成 {done} / {todos.data.length}
        </Text>
      )}
      <FlatList
        contentContainerClassName="border-border bg-card mb-8 overflow-hidden rounded-2xl border"
        data={todos.data ?? []}
        ItemSeparatorComponent={Separator}
        keyExtractor={(todo) => String(todo.id)}
        ListEmptyComponent={
          <View className="items-center gap-1 px-4 py-10">
            <Text
              className={
                todos.isError ? "text-destructive font-medium" : "font-medium"
              }
            >
              {emptyTitle(todos)}
            </Text>
            {todos.isSuccess && (
              <Text className="text-muted-foreground text-center text-sm">
                新添加的待办会通过 API 保存。
              </Text>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View className="flex-row items-stretch gap-1 pr-2">
            <AccentBar className="my-3 ml-3" />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.completed }}
              className="active:bg-muted min-h-11 flex-1 flex-row items-center gap-3 py-3 pl-2 active:opacity-80"
              onPress={() => {
                updateTodo.mutate({ completed: !item.completed, id: item.id });
              }}
            >
              {item.completed ? (
                <CircleCheck className="text-success" size={22} />
              ) : (
                <Circle className="text-muted-foreground" size={22} />
              )}
              <Text
                className={
                  item.completed
                    ? "text-muted-foreground flex-1 line-through"
                    : "flex-1"
                }
              >
                {item.title}
              </Text>
            </Pressable>
            <Pressable
              accessibilityLabel={`删除 ${item.title}`}
              accessibilityRole="button"
              className="active:bg-muted size-11 items-center justify-center rounded-full active:opacity-80"
              hitSlop={4}
              onPress={() => {
                deleteTodo.mutate({ id: item.id });
              }}
            >
              <Trash2 className="text-muted-foreground" size={18} />
            </Pressable>
          </View>
        )}
      />
    </View>
  );
};

export default Todos;
