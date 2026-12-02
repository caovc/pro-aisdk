import { useEffect } from 'react'
import { usePlanningRecord } from '../planning/record'
import { qualitySeed } from './quality-data'
import { deliverySeed, releaseDue, type Delivery } from './notification-data'

export const useQuality = () => usePlanningRecord('observability-quality-v1',qualitySeed)

export function useDelivery() {
  const [record,update,ready]=useQuality()
  const delivery=record.delivery??deliverySeed
  const nextDue=delivery.items.reduce((earliest,row)=>row.due?Math.min(earliest,Date.parse(row.due)):earliest,Infinity)
  useEffect(()=>{
    if(!Number.isFinite(nextDue))return
    const now=delivery.clock?Date.parse(delivery.clock):Date.now()
    if(delivery.clock && now<nextDue)return
    const timeout=window.setTimeout(()=>{
      const at=new Date().toISOString()
      update(current=>{
        const before=current.delivery??deliverySeed, next=releaseDue(before,at)
        return before===next?current:{...current,delivery:next}
      })
    },Math.min(2147483647,Math.max(0,nextDue-now)))
    return ()=>window.clearTimeout(timeout)
  },[delivery.clock,nextDue,update])
  function change(apply:(current:Delivery)=>Delivery) {
    update(current=>({...current,delivery:apply(current.delivery??deliverySeed)}))
  }
  return [delivery,change,ready] as const
}
