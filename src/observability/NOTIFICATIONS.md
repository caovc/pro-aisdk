# Workspace notifications

Quality run recording and workspace audit entries generate real events on this device. Each event and its source record are written to the same IndexedDB transaction. Run completion and a triggered quality rule produce distinct topics. Re-importing an unchanged quality snapshot reuses the existing result. Recording an audit entry produces a workspace-change event. Existing browser records load with the original default preferences.

The delivery matrix captures the enabled channels when an event occurs. Muted events do not enqueue retroactively. The inbox displays eligible in-app events and the queue shows held events and outstanding external handoffs. Acknowledging, archiving, restoring, and undoing the most recent inbox change survive reloads. Mark-all-read affects unarchived in-app items. Email, Slack and push remain exportable outbox entries. Those channels require a service worker or a trusted delivery server with recipient addresses, consent and provider configuration.

The weekly schedule uses IANA timezone rules. Each selected weekday identifies the start of a window. A Monday 21:00–07:00 window includes Tuesday morning and releases exactly at 07:00. Calendar tests use real UTC instants through skipped and repeated local hours. A one-hour pause can overlap the weekly window. The priority override releases quality alerts immediately. Changing a schedule recalculates the release time for held events. A tab on a notification route drains eligible events on a timer or when reopened. The fixed UTC test clock drives all three routes and their source events. Closed tabs require a background service for unattended external delivery.

## Browser verification

Chromium opened the three upstream public light previews on December 2, 2026 and rendered each independently authored local card at 1360 and 390 px. A compact, dismissible inbox with grouped dates and one-line rows, a four-channel matrix, and selected weekday pills with overnight times mirror the public layouts. Local screenshots alone supply the checked-in covers.

Run `node --test src/observability/notification-data.test.ts` for weekday ownership, DST, priority, mute, duplicate event IDs, queue release and undo. Run `CHROMIUM_PATH=/path/to/chromium node src/observability/notifications.browser.mjs` to exercise the complete route flow. Set `SMOKE_SITE_URL` to target a built site.

| Route | Browser evidence | External dependency |
| --- | --- | --- |
| `notification-center` | Generated quality completion and alert held in the second tab. Bypass and clock advancement delivered the respective events. Archive persisted through reload and undo restored the item. Bulk acknowledgment and undo preserved the unread count. | Server inbox, multi-account remote synchronization and delivery receipts. |
| `notification-preferences` | Enabled audit in-app delivery and completion email. Preferences survived reload. A real saved audit event appeared in the other tab, and the email handoff remained visible in the outbox. Muted test events produced no inbox entry. | Address resolution, Slack installation, push registration and email transport. |
| `quiet-hours` | Monday-only New York 21:00–07:00 captured events at Tuesday 03:30 UTC, with release at Tuesday 12:00 UTC. The priority option released the quality alert immediately. | Unattended background processing when the browser is closed. |

## Public delivery workflow checks

The public detail pages describe these remaining interactions alongside the verified behavior.

- The inbox groups real quality and audit events by date, retains read/archive state and supports undo. Public features still open include approvals and mentions, a needs-action filter, infinite pagination and an AI SDK chat activity adapter. [Public notification-center description](https://www.aisdkagents.com/ai-components/notification-center)
- The four-channel matrix persists and routes events. The public matrix additionally offers setup for unavailable channels, explains mandatory cells, toggles a whole column and routes on the server. [Public notification-preferences description](https://www.aisdkagents.com/ai-components/notification-preferences)
- Hourly pause, weekly IANA scheduling, DST, queue release and a quality-alert override are tested. The public control also pauses until tomorrow or Monday, permits approval events through and applies scheduling in the background on the server. [Public quiet-hours description](https://www.aisdkagents.com/ai-components/quiet-hours)
