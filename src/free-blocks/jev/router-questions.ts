// Copyright (c) aisdkagents.com. Used under the MIT license in LICENSE.txt.
export const JEV_MODEL = "typesafe-ai/jev";

export const MAX_MESSAGE_LENGTH = 2000;

export const CONFIDENCE_FLOOR = 0.6;

export const SELECTED_PROBABILITY_FLOOR = 0.7;

export const DEPARTMENTS = [
  "billing",
  "technical",
  "account",
  "other",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const DEPARTMENT_CRITERIA = {
  account: "Login, permissions, and profile changes",
  billing: "Charges, invoices, and refunds",
  other: "Anything that does not fit the other teams",
  technical: "Bugs, outages, and integration failures",
} as const satisfies Record<Department, string>;

export const MESSAGE_EXAMPLES = [
  "I was charged twice this month. Please refund the extra charge.",
  "The Stripe webhook has been failing for three days and checkouts are down.",
  "Can you look at this? Not sure if it's my account or a billing glitch.",
] as const;

export const ROUTER_QUESTIONS = {
  department: {
    criteria: DEPARTMENT_CRITERIA,
    instructions: "Which team should handle this message?",
    type: "choice" as const,
  },
};
