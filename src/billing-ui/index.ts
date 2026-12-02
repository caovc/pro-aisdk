import type {DemoEntry} from '../catalog-types'
import {CheckoutSummary,UpgradePaywall,InvoiceHistory,UsageMeter} from './Billing'
export {CheckoutSummary,UpgradePaywall,InvoiceHistory,UsageMeter}

const entries = [
  {id:'checkout-summary',title:'Checkout summary',description:'Review seat pricing, unused credit, a promotion and tax and download a saved estimate.',name:'CheckoutSummary',Demo:CheckoutSummary},
  {id:'upgrade-paywall',title:'Upgrade paywall',description:'Open a feature gate, change the seat count and preview persistent feature access with measured usage.',name:'UpgradePaywall',Demo:UpgradePaywall},
  {id:'invoice-history',title:'Invoice history',description:'Review open and settled studio invoices, import measured usage, reconcile cents and download PDF or JSON statements.',name:'InvoiceHistory',Demo:InvoiceHistory},
  {id:'usage-meter',title:'Usage meter',description:'Inspect monthly imported usage against plan allowances and credits, or exercise local scenarios.',name:'UsageMeter',Demo:UsageMeter},
]
export const billingUiEntries:DemoEntry[]=entries.map(({name,...entry})=>({...entry,usage:`import { ${name} } from "./billing-ui"\n\n<${name} />`}))
