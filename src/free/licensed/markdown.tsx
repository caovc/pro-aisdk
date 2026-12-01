/*
MIT License

Copyright (c) aisdkagents.com

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

Source: https://www.aisdkagents.com/r/styles/new-york-v4/markdown.json
*/
"use client";

import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { createElement, useEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { Streamdown } from "streamdown";
import type { Components } from "streamdown";

import { cn } from "./classes";

export interface MarkdownProps {
  /** The Markdown to render: an assistant text part, a generated answer. */
  text: string;
  /**
   * True while the text is still being written. Markdown that is not closed
   * yet (a bold run, a code fence) renders as it will once it is.
   */
  streaming?: boolean;
  className?: string;
  /** Handy for overriding the --markdown-* theme vars inline */
  style?: CSSProperties;
}

const COPIED_MS = 1600;
const LANGUAGE_RE = /language-([^\s]+)/u;

const THEME_VARS = [
  "[--markdown-well:var(--muted)] dark:[--markdown-well:var(--background)]",
  "[--markdown-hairline:0_0_0_1px_rgba(0,0,0,0.06)] dark:[--markdown-hairline:0_0_0_1px_rgba(255,255,255,0.08)]",
].join(" ");

const FOCUS_CLASS =
  "focus-visible:ring-2 focus-visible:ring-ring/50 dark:focus-visible:ring-ring/80 focus-visible:outline-none";

const HEADING_CLASS =
  "m-0 mt-2 leading-[1.35] font-semibold tracking-[-0.01em] text-balance first:mt-0";

const CELL_CLASS = "px-2.5 py-1.5 text-left align-top";

/** What Streamdown hands every element it draws, on top of its own props. */
type ElementProps = HTMLAttributes<HTMLElement> & { node?: unknown };

/** A plain element with this component's classes, so no Streamdown CSS is needed. */
const element = (tag: string, base: string) => {
  const Element = ({ node: _node, className, ...props }: ElementProps) =>
    createElement(tag, { ...props, className: cn(base, className) });
  Element.displayName = `Markdown.${tag}`;
  return Element;
};

const Link = ({
  node: _node,
  className,
  children,
  ...props
}: ElementProps & { href?: string }) => (
  <a
    {...props}
    className={cn(
      "rounded-sm font-medium text-inherit underline decoration-foreground/25 underline-offset-2 transition-[text-decoration-color] duration-150 ease-out hover:decoration-current motion-reduce:transition-none",
      FOCUS_CLASS,
      className
    )}
    rel="noopener noreferrer"
    target="_blank"
  >
    {children}
  </a>
);

const textOf = (node: ReactNode): string => {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  return Array.isArray(node) ? node.map(textOf).join("") : "";
};

/** A fenced block: the code in a well, with Copy in the corner. */
const CodeBlock = ({
  node: _node,
  className,
  children,
}: ElementProps & { "data-block"?: string }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const code = textOf(children).replace(/\n$/u, "");
  const language = className?.match(LANGUAGE_RE)?.[1];

  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    },
    []
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard is blocked (an insecure page, a denied permission).
      return;
    }
    setCopied(true);
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => {
      setCopied(false);
    }, COPIED_MS);
  };

  return (
    <div
      className="relative min-w-0 rounded-lg bg-(--markdown-well)"
      data-language={language}
      data-slot="markdown-code"
    >
      <pre className="m-0 overflow-x-auto py-2.5 pr-11 pl-3 font-mono text-[0.86em] leading-[1.6] [overflow-wrap:normal] whitespace-pre">
        <code>{code}</code>
      </pre>
      <button
        aria-label={copied ? "Copied" : "Copy code"}
        className={cn(
          "absolute top-1.5 right-1.5 flex size-7 cursor-pointer items-center justify-center rounded-md border-0 bg-(--markdown-well) p-0 text-muted-foreground transition-[background-color,color,scale] duration-150 ease-out hover:bg-foreground/6 hover:text-foreground active:scale-[0.96] motion-reduce:transition-none",
          FOCUS_CLASS
        )}
        onClick={copy}
        title={copied ? "Copied" : "Copy code"}
        type="button"
      >
        <HugeiconsIcon
          aria-hidden="true"
          className="size-3.5"
          icon={copied ? Tick02Icon : Copy01Icon}
          strokeWidth={2}
        />
      </button>
    </div>
  );
};

/** Every element Markdown can produce, drawn with this component's classes. */
const COMPONENTS = {
  a: Link,
  blockquote: element(
    "blockquote",
    "m-0 flex flex-col gap-2 border-0 pl-3 text-muted-foreground shadow-[inset_2px_0_0_0_color-mix(in_oklab,var(--foreground)_14%,transparent)]"
  ),
  code: CodeBlock,
  del: element("del", "text-muted-foreground"),
  em: element("em", "italic"),
  h1: element("h1", cn(HEADING_CLASS, "text-[1.3em]")),
  h2: element("h2", cn(HEADING_CLASS, "text-[1.15em]")),
  h3: element("h3", cn(HEADING_CLASS, "text-[1em]")),
  h4: element("h4", cn(HEADING_CLASS, "text-[1em]")),
  h5: element("h5", cn(HEADING_CLASS, "text-[1em]")),
  h6: element("h6", cn(HEADING_CLASS, "text-[1em] text-muted-foreground")),
  hr: element("hr", "my-1 h-px w-full border-0 bg-foreground/8"),
  img: element("img", "max-w-full rounded-lg"),
  inlineCode: element(
    "code",
    "rounded-[4px] bg-foreground/6 box-decoration-clone px-1 py-px font-mono text-[0.86em]"
  ),
  li: element("li", "pl-0.5 [&>ol]:mt-1 [&>ul]:mt-1"),
  ol: element(
    "ol",
    "m-0 flex list-decimal flex-col gap-1 pl-5 marker:text-muted-foreground"
  ),
  p: element("p", "m-0"),
  strong: element("strong", "font-semibold"),
  table: ({ node: _node, className, children, ...props }: ElementProps) => (
    <div
      className="max-w-full overflow-x-auto rounded-lg shadow-(--markdown-hairline)"
      data-slot="markdown-table"
    >
      <table
        {...props}
        className={cn(
          "w-full border-collapse text-[0.86em] leading-[1.45]",
          className
        )}
      >
        {children}
      </table>
    </div>
  ),
  td: element("td", CELL_CLASS),
  th: element("th", cn(CELL_CLASS, "font-medium")),
  thead: element("thead", "bg-(--markdown-well)"),
  tr: element("tr", "border-t border-foreground/6 first:border-t-0"),
  ul: element(
    "ul",
    "m-0 flex list-disc flex-col gap-1 pl-5 marker:text-muted-foreground"
  ),
} as Components;

const LINK_SAFETY = { enabled: false } as const;

/**
 * Renders a Markdown string the way an assistant writes it: paragraphs, lists,
 * tables, code. Safe on text that is still streaming in.
 */
export const Markdown = ({
  text,
  streaming = false,
  className,
  style,
}: MarkdownProps) => (
  <div
    className={cn(
      THEME_VARS,
      "min-w-0 text-[15px] leading-[1.6] tracking-[-0.005em] [overflow-wrap:anywhere]",
      className
    )}
    data-slot="markdown"
    data-streaming={streaming ? "true" : undefined}
    style={style}
  >
    <Streamdown
      // `space-y-0` drops Streamdown's own block spacing, which only exists
      // in projects that scan its package. The gap is the one spacing rule.
      className="flex min-w-0 flex-col gap-3 space-y-0"
      components={COMPONENTS}
      controls={false}
      isAnimating={streaming}
      linkSafety={LINK_SAFETY}
      parseIncompleteMarkdown={streaming}
    >
      {text}
    </Streamdown>
  </div>
);
