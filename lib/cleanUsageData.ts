import type { Row } from './types'

export function cleanUsageData(input: readonly Row[]) {
  const names = new Set(input.map(r => r.service))
  const seen = new Map<string,Row>()
  const quarantined: {date:string,service:string,reason:string}[] = []
  let duplicatesRemoved = 0, negativeCostRows = 0, nullLatencyRows = 0
  for (const row of input) {
    const {date,service} = row
    if (service !== service.toLowerCase() && names.has(service.toLowerCase())) {
      quarantined.push({date,service,reason:'Case collision'})
      continue
    }
    const key = date + '/' + service
    const existing = seen.get(key)
    if (existing) {
      if ((Object.keys(row) as (keyof Row)[]).every(k=>existing[k]===row[k])) duplicatesRemoved++
      else quarantined.push({date,service,reason:'Conflicting values'})
      continue
    }
    seen.set(key,row)
  }
  const rows = [...seen.values()].map(r=>{
    const invalid = r.cost_usd !== null && r.cost_usd < 0
    if (invalid) negativeCostRows++
    if (r.p95_ms === null) nullLatencyRows++
    return {...r,cost_usd:invalid?null:r.cost_usd}
  }).sort((a,b)=>a.date.localeCompare(b.date)||a.service.localeCompare(b.service))
  const days = rows.length ? 1+(Date.parse(rows.at(-1)!.date)-Date.parse(rows[0].date))/86400000 : 0
  return {rows,dataQuality:{totalRows:input.length,cleanRows:rows.length,duplicatesRemoved,
    negativeCostRows,nullLatencyRows,caseCollisions:quarantined.filter(q=>q.reason==='Case collision').length,
    quarantinedRows:quarantined.length,quarantined,sortedAscending:true,
    missingServiceDays:days*new Set(rows.map(r=>r.service)).size-rows.length}}
}
