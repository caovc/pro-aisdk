// Copyright (c) aisdkagents.com. Used under the MIT license in LICENSE.txt.
import type { CatalogItem } from "./catalog.ts";

export const JEV_MODEL = "typesafe-ai/jev";

export const MATCH_FLOOR = 0.7;

export const MIN_QUERY_LENGTH = 3;

export const MAX_QUERY_LENGTH = 200;

export const SEARCH_DEBOUNCE_MS = 400;

export const QUERY_EXAMPLES = [
  { label: "Wear", query: "things you can wear" },
  { label: "Food", query: "food" },
  { label: "Sound", query: "things that make sound" },
  { label: "Sport", query: "used in a sport" },
  { label: "Sweet", query: "something sweet" },
  { label: "Head", query: "worn on the head" },
  { label: "Tools", query: "a tool you can hold" },
] as const;

const MATCH_CRITERIA = {
  false: "The item is unrelated to the query, or the link is only a pun.",
  true: "Someone searching this query would expect this item in the results.",
} as const;

export function buildFilterQuestions(items: readonly CatalogItem[]) {
  const questions: Record<
    string,
    {
      criteria: typeof MATCH_CRITERIA;
      instructions: string;
      type: "boolean";
    }
  > = {};

  for (const item of items) {
    questions[item.id] = {
      criteria: MATCH_CRITERIA,
      instructions: `Does "${item.label}" match the query? ${item.hint}`,
      type: "boolean",
    };
  }

  return questions;
}
