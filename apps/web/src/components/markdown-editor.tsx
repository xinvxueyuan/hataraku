"use client";

import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  codeBlockPlugin,
  codeMirrorPlugin,
  CreateLink,
  headingsPlugin,
  InsertCodeBlock,
  InsertThematicBreak,
  listsPlugin,
  ListsToggle,
  markdownShortcutPlugin,
  MDXEditor,
  quotePlugin,
  Separator,
  thematicBreakPlugin,
  toolbarPlugin,
  UndoRedo,
} from "@mdxeditor/editor";
import { useEffect, useId, useRef } from "react";

import "@mdxeditor/editor/style.css";

/**
 * Languages the code-block picker offers. MDXEditor needs a display name per fence language, and a
 * fence whose language is not listed falls back to a plain block, so the list is explicit.
 */
const CODE_BLOCK_LANGUAGES = {
  bash: "Bash",
  js: "JavaScript",
  json: "JSON",
  text: "Text",
  ts: "TypeScript",
};

/**
 * What the toolbar can insert. Headings, lists, quotes, links, code blocks and thematic breaks cover
 * what this blog publishes; anything else is still reachable by typing Markdown directly.
 */
const PLUGINS = [
  headingsPlugin(),
  listsPlugin(),
  quotePlugin(),
  thematicBreakPlugin(),
  codeBlockPlugin({ defaultCodeBlockLanguage: "text" }),
  codeMirrorPlugin({ codeBlockLanguages: CODE_BLOCK_LANGUAGES }),
  markdownShortcutPlugin(),
  toolbarPlugin({
    toolbarContents: () => (
      <>
        <UndoRedo />
        <Separator />
        <BoldItalicUnderlineToggles />
        <Separator />
        <BlockTypeSelect />
        <ListsToggle />
        <Separator />
        <CreateLink />
        <InsertCodeBlock />
        <InsertThematicBreak />
      </>
    ),
  }),
];

/**
 * The Markdown editor.
 *
 * Loaded on demand with `ssr: false` from `post-editor`: Lexical and CodeMirror are large and only
 * run in the browser, so the admin list page never pays for them. The editor reads and writes plain
 * Markdown, which is exactly what the renderer compiles — no JSX, no component props.
 *
 * The visible label is a button that focuses the editing surface, and the ids that tie the two
 * together come from `useId`, so two editors on one page keep distinct, valid targets.
 */
export const MarkdownEditor = ({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (markdown: string) => void;
  value: string;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorId = useId();
  const labelId = useId();

  useEffect(() => {
    const container = containerRef.current;

    // MDXEditor may replace its contenteditable element, so the observer stays connected and labels
    // whichever element is currently mounted.
    const labelEditor = (root: HTMLElement) => {
      const editor = root.querySelector<HTMLElement>(
        '[contenteditable="true"]'
      );

      if (
        editor === null ||
        (editor.id === editorId &&
          editor.getAttribute("aria-labelledby") === labelId)
      ) {
        return;
      }

      editor.id = editorId;
      editor.setAttribute("aria-labelledby", labelId);
    };

    const observer = new MutationObserver(() => {
      if (container !== null) {
        labelEditor(container);
      }
    });

    if (container !== null) {
      labelEditor(container);
      observer.observe(container, { childList: true, subtree: true });
    }

    return () => {
      observer.disconnect();
    };
  }, [editorId, labelId]);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-2">
      <button
        className="flex cursor-pointer items-center gap-2 text-left text-sm leading-none font-medium select-none"
        id={labelId}
        onClick={() => {
          containerRef.current
            ?.querySelector<HTMLElement>('[contenteditable="true"]')
            ?.focus();
        }}
        type="button"
      >
        {label}
      </button>
      <div className="border-border bg-card text-card-foreground shadow-surface rounded-card min-w-0 border">
        <div className="contents" ref={containerRef}>
          <MDXEditor
            contentEditableClassName="prose prose-neutral dark:prose-invert max-w-none min-h-[22rem] px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
            markdown={value}
            onChange={onChange}
            plugins={PLUGINS}
          />
        </div>
      </div>
    </div>
  );
};
