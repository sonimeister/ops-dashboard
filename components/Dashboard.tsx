'use client'
import {useState,useEffect} from 'react'
import type {cleanUsageData} from '../lib/cleanUsageData'
import type {aggregate} from '../lib/aggregateUsage'
import type {detectTrends} from '../lib/detectTrends'
type Metrics=ReturnType<typeof aggregate>
type Service=Metrics & {name:string,region:string,trend:ReturnType<typeof detectTrends>,daily:{date:string,requests:number}[]}
type Data={names:string[],services:Service[],alerts:Service[],period:{start:string,end:string},summary:Metrics,dataQuality:ReturnType<typeof cleanUsageData>['dataQuality']}
const num=(n:number)=>n.toLocaleString('en-US')
const pct=(n:number|null)=>n===null?'—':n.toFixed(2)+'%'
const ms=(n:number|null)=>n===null?'—':num(Math.round(n))+' ms'
const usd=(n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD'})
const date=(s:string)=>new Date(s).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
export default function Dashboard(){
 const [days,setDays]=useState('30'),[service,setService]=useState('')
 const [data,setData]=useState<Data>(),[error,setError]=useState(false)
 useEffect(()=>{
  const controller=new AbortController()
  setError(false)
  fetch('/api/usage?days='+days+(service?'&service='+encodeURIComponent(service):''),{signal:controller.signal})
    .then(r=>{if(!r.ok)throw Error();return r.json()})
    .then(d=>{if(!controller.signal.aborted)setData(d)})
    .catch(()=>{if(!controller.signal.aborted)setError(true)})
  return ()=>controller.abort()
 },[days,service])
 if(error)return <main>Usage data unavailable. <button onClick={()=>location.reload()}>Retry</button></main>
 if(!data)return <main>Loading service usage…</main>
 const {summary:s,services,alerts,dataQuality:q,period}=data
 return <><header><nav><span className="logo" aria-hidden="true">⌁</span> Ops Pulse <span className="nav-divider"/> <span className="nav-subtitle">Service operations</span> <span className="ml-auto text-sm font-normal text-slate-500">Data through {date(period.end)}</span></nav></header>
 <main><section className="flex flex-wrap justify-between items-end gap-4">
 <div><div className="eyebrow">MORNING OPERATIONS</div><h1>Service overview</h1><p>{date(period.start)} – {date(period.end)}</p></div>
 <div className="flex flex-wrap gap-2"><select aria-label="Service" value={service} onChange={e=>setService(e.target.value)}>
 <option value="">All services</option>{data.names.map(n=><option key={n}>{n}</option>)}</select>
 <div className="switch">{['7','14','30'].map(n=><button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>{n}d</button>)}</div></div></section>
 <div aria-live="polite">{alerts.map(({name,trend:t})=><aside key={name}>
 <div className="alert-heading"><strong>⚠︎ &nbsp; Needs Attention</strong><span className="service-tag">{name}</span></div>
 <div>{t.errors&&<>Error rate rose from {pct(t.before.errorRate)} to <b>{pct(t.after.errorRate)}</b>. </>}
 {t.latency&&<>Average daily P95 rose from {ms(t.before.p95)} to <b>{ms(t.after.p95)}</b>.</>}</div>
 <div className="alert-bottom"><small>Last 7 days vs prior 7 days</small><button onClick={()=>setService(name)}>Filter to {name} →</button></div></aside>)}</div>
 <section className="kpi-grid grid sm:grid-cols-3 gap-4 my-5">
 {[[ 'Total requests',num(s.requests),services.length+(services.length===1?' service':' services')],
 ['Weighted error rate',pct(s.errorRate),num(s.errors)+' errors'],['Total cost',usd(s.cost),'Valid costs in USD']].map(([label,value,detail])=>
 <article key={label}><div className="metric-label"><p>{label}</p><span aria-hidden="true">{label==='Total requests'?'↗':label==='Total cost'?'$':'%'}</span></div><h2>{value}</h2><p>{detail}</p></article>)}</section>
 <section className="panel"><div className="flex flex-wrap items-center justify-between gap-2 p-5"><strong>Service breakdown</strong><p>{services.length} {services.length===1?'service':'services'} · Last 7d vs prior 7d</p></div>
 <div className="desktop-table overflow-x-auto"><table><thead><tr>{['Service','Requests','Errors','Error rate','Avg daily P95','Cost','Trend'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{services.map(r=><tr key={r.name}><td><div className="service-cell"><span className="service-icon" aria-hidden="true">{r.name.slice(0,2).toUpperCase()}</span><div><b>{r.name}</b><p>{r.region}</p></div></div></td><td>{num(r.requests)}</td><td>{num(r.errors)}</td><td>{pct(r.errorRate)}</td><td>{ms(r.p95)}</td><td>{usd(r.cost)}</td><td><span data-status={r.trend.status}>{r.trend.status}</span></td></tr>)}</tbody></table></div><div className="mobile-services">{services.map(r=><div className="mobile-service" key={r.name}><div className="mobile-service-heading"><div><b>{r.name}</b><p>{r.region}</p></div><span data-status={r.trend.status}>{r.trend.status}</span></div><dl>{[['Requests',num(r.requests)],['Errors',num(r.errors)],['Error rate',pct(r.errorRate)],['Avg daily P95',ms(r.p95)],['Cost',usd(r.cost)]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>)}</div></section>
 <details><summary><span>Data quality <span className="quality-count">{q.quarantinedRows + q.duplicatesRemoved + q.negativeCostRows + q.nullLatencyRows} flagged records</span></span><span className="quality-meta">{q.cleanRows} / {q.totalRows} retained · Full dataset</span></summary>
 <p>{q.duplicatesRemoved} duplicate removed · {q.nullLatencyRows} missing latency values skipped · {q.negativeCostRows} negative cost excluded · {q.missingServiceDays} missing service-day</p>
 {q.quarantined.map((r,i)=><p key={i}>Quarantined {r.service} on {r.date} — {r.reason}</p>)}</details>
 <footer><span>Ops Pulse · Morning review</span><span>USD · Dates in UTC · Daily observations</span></footer></main></>
}
