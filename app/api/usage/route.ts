import raw from '../../../data/service-usage.json'
import {cleanUsageData} from '../../../lib/cleanUsageData'
import {aggregate,offset} from '../../../lib/aggregateUsage'
import {detectTrends} from '../../../lib/detectTrends'

export function GET(req:Request){
  const params=new URL(req.url).searchParams
  const days=params.get('days')??'30',service=params.get('service')
  const {rows,dataQuality}=cleanUsageData(raw)
  const names=[...new Set(rows.map(r=>r.service))]
  if(!['7','14','30'].includes(days))return Response.json({error:'Choose 7, 14 or 30 days'},{status:400})
  if(service!==null&&!names.includes(service))return Response.json({error:'Unknown service'},{status:400})
  const end=rows.at(-1)!.date,start=offset(end,1-Number(days))
  const selected=rows.filter(r=>!service||r.service===service)
  const windowRows=selected.filter(r=>r.date>=start)
  const services=names.filter(n=>!service||service===n).map(name=>{
    const history=selected.filter(r=>r.service===name)
    const period=history.filter(r=>r.date>=start)
    return {name,...aggregate(period),region:history[0].region,trend:detectTrends(history,end),
      daily:period.map(r=>({date:r.date,requests:r.requests}))}
  }).sort((a,b)=>Number(b.trend.status==='Alert')-Number(a.trend.status==='Alert')||b.requests-a.requests)
  return Response.json({names,period:{start,end},summary:aggregate(windowRows),services,
    alerts:services.filter(s=>s.trend.status==='Alert'),dataQuality})
}
