import type { DemoEntry } from '../catalog-types'
import {TrialBanner, TrialEnded, SubscriptionStatus, DowngradeImpact, CancelFlow, PlanPicker} from './Subscriptions'

export {TrialBanner, TrialEnded, SubscriptionStatus, DowngradeImpact, CancelFlow, PlanPicker}

const entries = [
  {id:'trial-banner',title:'Trial banner',description:'Advance a saved trial to its expiry minute and see how a demo card affects access.',symbol:'TrialBanner',Demo:TrialBanner},
  {id:'trial-ended',title:'Trial ended',description:'Recover saved drafts and sent messages through a one-time extension or plan choice.',symbol:'TrialEnded',Demo:TrialEnded},
  {id:'subscription-status',title:'Subscription status',description:'Schedule or reverse a pause, advance the billing date and inspect the restart receipt.',symbol:'SubscriptionStatus',Demo:SubscriptionStatus},
  {id:'downgrade-impact',title:'Downgrade impact',description:'Choose retained editors, apply a downgrade and test agent and token limits.',symbol:'DowngradeImpact',Demo:DowngradeImpact},
  {id:'cancel-flow',title:'Cancellation flow',description:'Compare a retention offer with cancellation and verify its effect on renewal.',symbol:'CancelFlow',Demo:CancelFlow},
  {id:'plan-picker',title:'Plan picker',description:'Apply a prorated upgrade or annual switch and inspect its dated billing activity.',symbol:'PlanPicker',Demo:PlanPicker},
] as const
export const subscriptionEntries:DemoEntry[]=entries.map(({symbol,...entry})=>({...entry,usage:'import { '+symbol+' } from "./subscriptions"\n\n<'+symbol+' />'}))
