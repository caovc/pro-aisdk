import type { DemoEntry } from '../catalog-types'
import {TrialBanner, TrialEnded, SubscriptionStatus, DowngradeImpact, CancelFlow, PlanPicker} from './Subscriptions'

export {TrialBanner, TrialEnded, SubscriptionStatus, DowngradeImpact, CancelFlow, PlanPicker}

const entries = [
  {id:'trial-banner',title:'Trial banner',description:'Explore minute-level trial countdowns and the effect of a simulated payment method.',symbol:'TrialBanner',Demo:TrialBanner},
  {id:'trial-ended',title:'Trial ended',description:'Restore a saved message after a trial extension or local plan selection.',symbol:'TrialEnded',Demo:TrialEnded},
  {id:'subscription-status',title:'Subscription status',description:'Review pause dates and reverse scheduled changes to a monthly subscription.',symbol:'SubscriptionStatus',Demo:SubscriptionStatus},
  {id:'downgrade-impact',title:'Downgrade impact',description:'Estimate token overages, choose retained seats and review a pending downgrade.',symbol:'DowngradeImpact',Demo:DowngradeImpact},
  {id:'cancel-flow',title:'Cancellation flow',description:'Explore reason-matched alternatives and reverse a scheduled cancellation.',symbol:'CancelFlow',Demo:CancelFlow},
  {id:'plan-picker',title:'Plan picker',description:'Compare allowances and preview prorated upgrades or renewal-date changes.',symbol:'PlanPicker',Demo:PlanPicker},
] as const
export const subscriptionEntries:DemoEntry[]=entries.map(({symbol,...entry})=>({...entry,usage:'import { '+symbol+' } from "./subscriptions"\n\n<'+symbol+' />'}))
