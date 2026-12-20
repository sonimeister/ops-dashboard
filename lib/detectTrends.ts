import {aggregate,offset} from './aggregateUsage'
import type {Row} from './types'

function rises(before:number|null,after:number|null,min:number){
  return before!==null && after!==null && after>=before*1.5 && after>=before+min
}
export function detectTrends(rows:Row[],end:string){
  const start=offset(end,-13), split=offset(end,-6)
  const prior=rows.filter(r=>r.date>=start&&r.date<split)
  const latest=rows.filter(r=>r.date>=split&&r.date<=end)
  const before=aggregate(prior),after=aggregate(latest)
  const complete=prior.length===7&&latest.length===7
  const errors=complete&&rises(before.errorRate,after.errorRate,0.5)
  const latency=complete&&rises(before.p95,after.p95,100)
  return {before,after,errors,latency,status:errors||latency?'Alert':complete?'Stable':'Insufficient data'}
}
