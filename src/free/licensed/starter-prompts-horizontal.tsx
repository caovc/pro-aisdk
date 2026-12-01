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

Source: https://www.aisdkagents.com/r/styles/new-york-v4/starter-prompts-horizontal.json
*/
"use client";

import { useState } from "react";
import type { CSSProperties } from "react";

import { cn } from "./classes";

export interface StarterPrompt {
  id: string;
  /** What gets sent when the prompt is picked. */
  text: string;
  /** What the row says. Defaults to `text`. */
  label?: string;
  /** Tool names this prompt needs. It is hidden until all are available. */
  requires?: string | readonly string[];
  /** Marks a prompt that continues earlier work. These are listed first. */
  recent?: boolean;
  /** A word or two under the prompt, such as "Yesterday" or "Linear". */
  hint?: string;
}

/** Tool names, or an AI SDK tool set whose keys are the names. */
export type StarterPromptTools = readonly string[] | Record<string, unknown>;

const isNameList = (tools: StarterPromptTools): tools is readonly string[] =>
  Array.isArray(tools);

const toolNames = (tools: StarterPromptTools | undefined): Set<string> =>
  new Set(tools && !isNameList(tools) ? Object.keys(tools) : (tools ?? []));

const requiredTools = (prompt: StarterPrompt): readonly string[] => {
  if (prompt.requires === undefined) {
    return [];
  }
  return typeof prompt.requires === "string"
    ? [prompt.requires]
    : prompt.requires;
};

const rank = (prompt: StarterPrompt): number => {
  if (prompt.recent) {
    return 0;
  }
  return requiredTools(prompt).length > 0 ? 1 : 2;
};

/**
 * The prompts worth offering right now: those whose tools are available,
 * with recent work first, then prompts that use a connected tool, then the
 * rest. Order within each group is kept.
 *
 * @example
 * const { sendMessage } = useChat();
 * <StarterPromptsHorizontal
 *   onSelect={(prompt) => sendMessage({ text: prompt.text })}
 *   prompts={PROMPTS}
 *   tools={tools}
 * />
 */
export const pickStarterPrompts = (
  prompts: readonly StarterPrompt[],
  tools?: StarterPromptTools
): StarterPrompt[] => {
  const available = toolNames(tools);
  return prompts
    .filter((prompt) =>
      requiredTools(prompt).every((name) => available.has(name))
    )
    .map((prompt, index) => ({ index, prompt }))
    .sort(
      (left, right) =>
        rank(left.prompt) - rank(right.prompt) || left.index - right.index
    )
    .map((item) => item.prompt);
};

/** A card reads as a title, so a sentence loses its full stop. */
const cardLabel = (prompt: StarterPrompt): string =>
  prompt.label ?? prompt.text.replace(/\.$/u, "");

export interface StarterPromptsHorizontalClassNames {
  root?: string;
  title?: string;
  description?: string;
  list?: string;
  prompt?: string;
  hint?: string;
  more?: string;
}

export interface StarterPromptsHorizontalProps {
  /** The prompts to offer. Left out or empty, with no title, nothing renders. */
  prompts?: readonly StarterPrompt[];
  /** Tools the agent can use now. Prompts that need others stay hidden. */
  tools?: StarterPromptTools;
  /** The heading above the prompts. Leave it out for a bare set of prompts. */
  title?: string;
  /** One quiet line under the title. */
  description?: string;
  /** How many prompts show at once, side by side. */
  max?: number;
  /** Shows placeholder cards while prompts are being worked out. */
  loading?: boolean;
  /** Stops prompts from being picked, while a reply is on its way. */
  disabled?: boolean;
  onSelect?: (prompt: StarterPrompt) => void;
  className?: string;
  classNames?: StarterPromptsHorizontalClassNames;
  /** Handy for overriding the --starter-prompts-* theme vars inline */
  style?: CSSProperties;
}

const NO_PROMPTS: readonly StarterPrompt[] = [];
/** What a screen reader calls the group when there is no title to name it. */
const FALLBACK_LABEL = "Suggested prompts";

const DEFAULT_MAX = 3;
const STAGGER_MS = 50;
const SKELETON_CARDS = ["a", "b", "c", "d", "e", "f"] as const;

const ENTER_CLASS =
  "fade-in-0 slide-in-from-bottom-1 animate-in fill-mode-both duration-300 ease-out motion-reduce:animate-none";

const FOCUS_CLASS =
  "focus-visible:ring-2 focus-visible:ring-ring/50 dark:focus-visible:ring-ring/80 focus-visible:outline-none";

const THEME_VARS = [
  "[--starter-prompts-shadow:0_0_0_1px_rgba(0,0,0,0.06),0_1px_2px_-1px_rgba(0,0,0,0.06),0_2px_4px_0px_rgba(0,0,0,0.04)]",
  "[--starter-prompts-shadow-hover:0_0_0_1px_rgba(0,0,0,0.09),0_2px_4px_-1px_rgba(0,0,0,0.08),0_4px_8px_0px_rgba(0,0,0,0.05)]",
  "dark:[--starter-prompts-shadow:0_0_0_1px_rgba(255,255,255,0.08)]",
  "dark:[--starter-prompts-shadow-hover:0_0_0_1px_rgba(255,255,255,0.16)]",
].join(" ");

/**
 * Side by side when there is room. On a narrow screen the cards keep their
 * width and the row scrolls sideways, snapping card by card.
 */
const ROW_CLASS =
  "m-0 -mx-1 flex list-none snap-x snap-mandatory gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const CELL_CLASS =
  "flex w-[72%] flex-none snap-start @md/starter-prompts:w-auto @md/starter-prompts:min-w-0 @md/starter-prompts:flex-1";

const CARD_CLASS =
  "flex min-h-24 w-full min-w-0 flex-col justify-between gap-3 rounded-2xl p-3";

export const StarterPromptsHorizontal = ({
  prompts = NO_PROMPTS,
  tools,
  title,
  description,
  max = DEFAULT_MAX,
  loading = false,
  disabled = false,
  onSelect,
  className,
  classNames,
  style,
}: StarterPromptsHorizontalProps) => {
  const [turn, setTurn] = useState(0);
  const size = Math.max(1, Math.floor(max));
  const eligible = pickStarterPrompts(prompts, tools);
  const pages = Math.max(1, Math.ceil(eligible.length / size));
  const page = turn % pages;
  const shown = eligible.slice(page * size, page * size + size);
  const hasHeader = Boolean(title || description);

  if (!loading && !hasHeader && eligible.length === 0) {
    return null;
  }

  return (
    <section
      aria-busy={loading}
      aria-label={title ?? FALLBACK_LABEL}
      className={cn(
        THEME_VARS,
        "@container/starter-prompts flex w-full max-w-full min-w-0 flex-col gap-5 text-foreground",
        className,
        classNames?.root
      )}
      data-slot="starter-prompts"
      style={style}
    >
      {hasHeader ? (
        <div className={cn(ENTER_CLASS, "flex flex-col items-center gap-1.5")}>
          {title ? (
            <h2
              className={cn(
                "m-0 text-center text-2xl leading-tight font-semibold tracking-tight text-balance",
                classNames?.title
              )}
              data-slot="starter-prompts-title"
            >
              {title}
            </h2>
          ) : null}
          {description ? (
            <p
              className={cn(
                "m-0 text-center text-sm leading-[1.5] text-pretty text-muted-foreground",
                classNames?.description
              )}
              data-slot="starter-prompts-description"
            >
              {description}
            </p>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <div aria-hidden="true" className={ROW_CLASS}>
          {SKELETON_CARDS.slice(0, size).map((id) => (
            <span className={CELL_CLASS} key={id}>
              <span
                className={cn(
                  CARD_CLASS,
                  "animate-pulse bg-foreground/6 motion-reduce:animate-none"
                )}
              />
            </span>
          ))}
        </div>
      ) : (
        <ul
          className={cn(ROW_CLASS, classNames?.list)}
          data-slot="starter-prompts-list"
          // A new page is a new row, so its cards arrive together.
          key={page}
        >
          {shown.map((prompt, index) => (
            <li
              className={cn(ENTER_CLASS, CELL_CLASS)}
              key={prompt.id}
              style={{ animationDelay: `${(index + 1) * STAGGER_MS}ms` }}
            >
              <button
                className={cn(
                  CARD_CLASS,
                  "cursor-pointer border-0 bg-card text-left text-card-foreground shadow-(--starter-prompts-shadow) transition-[box-shadow,transform] duration-150 ease-out hover:enabled:shadow-(--starter-prompts-shadow-hover) active:enabled:scale-[0.99] disabled:cursor-default disabled:opacity-50 motion-reduce:transition-none",
                  FOCUS_CLASS,
                  classNames?.prompt
                )}
                data-slot="starter-prompts-prompt"
                disabled={disabled}
                onClick={() => {
                  onSelect?.(prompt);
                }}
                type="button"
              >
                <span className="text-sm leading-[1.4] text-pretty">
                  {cardLabel(prompt)}
                </span>
                {prompt.hint ? (
                  <span
                    className={cn(
                      "text-xs leading-4 text-muted-foreground",
                      classNames?.hint
                    )}
                    data-slot="starter-prompts-hint"
                  >
                    {prompt.hint}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}

      {!loading && pages > 1 ? (
        <button
          className={cn(
            "-mt-2 cursor-pointer self-center rounded-[4px] border-0 bg-transparent p-0 text-xs leading-4 font-medium text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground motion-reduce:transition-none",
            FOCUS_CLASS,
            classNames?.more
          )}
          data-slot="starter-prompts-more"
          onClick={() => {
            setTurn(page + 1);
          }}
          type="button"
        >
          More ideas
        </button>
      ) : null}
    </section>
  );
};
