import { notificationEntries } from './notifications'
import { onboardingEntries } from './onboarding'
import { settingsEntries } from './settings'
import { collaborationEntries } from './collaboration'
import { accountEntries } from './account'
import { shellEntries } from './shell'
import './patterns.css'

export const workspacePatternEntries = [...shellEntries, ...notificationEntries, ...onboardingEntries, ...settingsEntries, ...collaborationEntries, ...accountEntries]
