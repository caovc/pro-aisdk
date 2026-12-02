import { spendEntries } from './Spend'
export * from './Spend'
import { governanceEntries } from './Governance'
import { identityEntries } from './Identity'
export * from './Governance'
export * from './Identity'
import { apiEntries } from './Api'
export * from './Api'
import { inboxEntries } from './Inbox'
import { approvalEntries } from './Approvals'
export * from './Inbox'
export * from './Approvals'
export const adminPatternEntries = [
  ...spendEntries,
  ...governanceEntries,
  ...identityEntries,
  ...apiEntries,
  ...inboxEntries,
  ...approvalEntries,
]
