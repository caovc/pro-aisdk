# Workspace membership components

Each component is a standalone React preview with fictional records and local state. All email addresses use example domains. These previews can be imported by name from the directory index. Mount a fresh instance to restart a scenario.

| Public description | Local route and interaction check | Remaining integration |
| --- | --- | --- |
| [Members table](https://www.aisdkagents.com/ai-components/members-table) | `#members-table` · Confirm the last owner is protected. Promote a second owner and verify removal becomes available. Renew a pending invitation. | Authenticated server mutators, durable member history, delivery events |
| [Invite members](https://www.aisdkagents.com/ai-components/invite-members) | `#invite-members` · Paste an invalid address, a duplicate and a new address. Repair the input, review the seat count and create one local invitation. | Real seat limits, email delivery, per-address retry and token issuance |
| [Role editor](https://www.aisdkagents.com/ai-components/role-editor) | `#role-editor` · Duplicate a built-in policy. Edit permissions, model tier and monthly allowance. Save a valid draft and assign it to the sample team member. | Multi-role permission matrix, durable custom role definitions, server enforcement and usage metering |
| [Access request](https://www.aisdkagents.com/ai-components/access-request) | `#access-request` · Request publishing access. Decline with a reason, revise and resubmit, then approve and reopen the protected action. | Integration with authentication, actual provider refusals, owner notifications and audit trail |
| [Workspace switcher](https://www.aisdkagents.com/ai-components/workspace-switcher) | `#workspace-switcher` · Simulate a switch failure, check the former selection, join a pending invitation and create a unique workspace. | Asynchronous server switch, real workspace isolation and persistence |
| [Invite accept](https://www.aisdkagents.com/ai-components/invite-accept) | `#invite-accept` · Try a mismatched identity and inactive invite. Match the recipient and redeem the pending local invitation once. | Server-validated invite tokens, expiry timestamps, authenticated identity and redirect |

Reference scope derives from the six publicly visible descriptions observed on 2026-12-02. The demos have original layouts, rules, copy and fixtures. Each route has a usage snippet. Five membership unit tests cover roster invariants, email normalization, redemption, naming and spending limits. Chromium checked six workflows including invalid inputs, local transitions and a 360 px viewport.
