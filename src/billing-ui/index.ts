import type {DemoEntry} from '../catalog-types'
import {CheckoutSummary,UpgradePaywall,InvoiceHistory,UsageMeter} from './Billing'
export {CheckoutSummary,UpgradePaywall,InvoiceHistory,UsageMeter}

const entries = [
  {id:'checkout-summary',title:'Checkout summary',description:'Review seat pricing, unused credit, a promotion and tax before preparing a local estimate.',name:'CheckoutSummary',Demo:CheckoutSummary},
  {id:'upgrade-paywall',title:'Upgrade paywall',description:'Open a feature gate, change the seat count and compare access across billing periods.',name:'UpgradePaywall',Demo:UpgradePaywall},
  {id:'invoice-history',title:'Invoice history',description:'Review open and settled studio invoices, inspect usage lines and download each statement.',name:'InvoiceHistory',Demo:InvoiceHistory},
  {id:'usage-meter',title:'Usage meter',description:'Run token usage through the plan allowance and credits, then preview an upgraded limit.',name:'UsageMeter',Demo:UsageMeter},
]
export const billingUiEntries:DemoEntry[]=entries.map(({name,...entry})=>({...entry,usage:`import { ${name} } from "./billing-ui"\n\n<${name} />`}))
