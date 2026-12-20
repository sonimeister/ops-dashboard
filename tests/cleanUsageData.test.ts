import {test,expect} from 'vitest'
import {cleanUsageData as clean} from '../lib/cleanUsageData'
import {aggregate} from '../lib/aggregateUsage'
import data from '../data/service-usage.json'
const r=data[0]
test('sorts, removes duplicates and preserves input',()=>{
 const input=[data.at(-1)!,r,r]
 const copy=structuredClone(input)
 expect(clean(input).rows).toEqual([r,input[0]])
 expect(input).toEqual(copy)
})
test('excludes only invalid fields',()=>{
 const bad={...r,date:'2026-11-01',p95_ms:null,cost_usd:-20}
 expect(aggregate(clean([r,bad]).rows)).toMatchObject({cost:r.cost_usd,p95:r.p95_ms,requests:r.requests*2})
 expect(aggregate(clean([bad]).rows).p95).toBeNull()
})
test('canonical payment record wins regardless of order',()=>{
 const pair=data.filter(x=>x.date==='2026-10-19'&&x.service.toLowerCase()==='payments-api')
 for(const rows of [pair,[...pair].reverse()]){
 expect(clean(rows).rows).toEqual([expect.objectContaining({service:'payments-api',requests:95398})])
 }
})
test('dataset audit',()=>{
 expect(clean(data).dataQuality).toMatchObject({cleanRows:239,duplicatesRemoved:1,negativeCostRows:1,nullLatencyRows:2,caseCollisions:1,missingServiceDays:1,quarantinedRows:1})
})
