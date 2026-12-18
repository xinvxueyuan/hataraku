"use client";

import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { useState } from "react";
import type { SubmitEvent } from "react";

import { Button } from "@hataraku/ui/components/button";
import { Card, CardContent } from "@hataraku/ui/components/card";
import { Checkbox } from "@hataraku/ui/components/checkbox";
import { Input } from "@hataraku/ui/components/input";
import { Trash2 } from "@hataraku/ui/icons";

import { api } from "#src/lib/api.ts";

export const TodoList = () => {
  const [title, setTitle] = useState("");
  const queryClient = useQueryClient();
  const { data: todos } = useSuspenseQuery(api.todos.list.queryOptions());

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

  const done = todos.filter((todo) => todo.completed).length;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    createTodo.mutate(
      { title },
      {
        onSuccess: () => {
          setTitle("");
        },
      }
    );
  };

  return (
    <section className="grid gap-6">
      <div className="flex items-end justify-between gap-4">
        <div className="grid gap-1">
          <h1 className="ba-section-title font-heading text-foreground text-5xl font-bold tracking-tight">
            待办
          </h1>
          <p className="text-muted-foreground text-sm">仅当前账号可见。</p>
        </div>
        {todos.length > 0 && (
          <p className="text-muted-foreground text-sm tabular-nums">
            已完成 {done} / {todos.length}
          </p>
        )}
      </div>
      <Card>
        <CardContent>
          <form className="flex gap-2" onSubmit={handleSubmit}>
            <Input
              aria-label="新待办"
              onChange={(event) => {
                setTitle(event.target.value);
              }}
              placeholder="接下来要做什么？"
              value={title}
            />
            <Button disabled={createTodo.isPending} type="submit">
              添加
            </Button>
          </form>
        </CardContent>
        {todos.length === 0 ? (
          <div className="grid gap-1 border-t px-4 pt-10 pb-6 text-center">
            <p className="text-sm font-medium">还没有待办。</p>
            <p className="text-muted-foreground text-sm">
              新添加的待办会通过 API 保存。
            </p>
          </div>
        ) : (
          <ul className="-mb-4 divide-y border-t">
            {todos.map((todo) => (
              <li
                className="hover:bg-muted/40 flex items-center gap-3 px-4 py-2.5 transition-colors"
                key={todo.id}
              >
                <Checkbox
                  aria-label={todo.title}
                  checked={todo.completed}
                  onCheckedChange={(completed) => {
                    updateTodo.mutate({ completed, id: todo.id });
                  }}
                />
                <span
                  className={
                    todo.completed
                      ? "text-muted-foreground decoration-muted-foreground/50 flex-1 text-sm line-through"
                      : "flex-1 text-sm"
                  }
                >
                  {todo.title}
                </span>
                <Button
                  aria-label={`删除 ${todo.title}`}
                  onClick={() => {
                    deleteTodo.mutate({ id: todo.id });
                  }}
                  size="icon-sm"
                  variant="ghost"
                >
                  <Trash2 className="text-muted-foreground" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
};
