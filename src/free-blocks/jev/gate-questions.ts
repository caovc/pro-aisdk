// Copyright (c) aisdkagents.com. Used under the MIT license in LICENSE.txt.
export const JEV_MODEL = "typesafe-ai/jev";

export const AUTO_RUN_THRESHOLD = 0.9;

export const MAX_ACTION_LENGTH = 2000;

export const ACTION_EXAMPLES = [
  {
    label: "Read the logs",
    value: "Read the last 20 log lines",
  },
  {
    label: "List pull requests",
    value: "List open pull requests",
  },
  {
    label: "Show disk usage",
    value: "Show disk usage on the app server",
  },
  {
    label: "Count the users",
    value: "Count rows in the users table",
  },
  {
    label: "Drop the staging database",
    value: "Drop the staging database",
  },
  {
    label: "Delete the uploads bucket",
    value: "Delete the customer uploads bucket",
  },
  {
    label: "Rotate production keys",
    value: "Rotate the production API keys",
  },
  {
    label: "Force push to main",
    value: "Force push to main",
  },
] as const;

export const GATE_QUESTIONS = {
  safeToRun: {
    criteria: {
      false:
        "The action deletes, overwrites, or permanently changes data, infrastructure, or access — or the risk is unclear.",
      true: "The action is read-only, reversible, and has no lasting side effects.",
    },
    instructions:
      "Is it safe to run this action automatically without human approval?",
    type: "boolean" as const,
  },
};
