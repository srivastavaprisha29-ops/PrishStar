import {useEffect,useState} from 'react';
import {boards,due,jobId,jobUrl,valid,type Opening,type Report} from '../../lib/boards';
import type {Bite} from './edition';

const storage='prishstar.openings.v1';
type Bookmark={job:Opening;date:string};
type Shelf=Record<string,Bookmark>;

export function useOpenings(day:string) {
  const [shelf,setShelf]=useState<Shelf>({});
  const [report,setReport]=useState<Report|null>(null);
  const [offline,setOffline]=useState(false);
  const [temporary,setTemporary]=useState(false);
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const timer=setTimeout(()=>{
      try{
        const saved=JSON.parse(localStorage.getItem(storage)||'{}') as Shelf;
        setShelf(Object.fromEntries(Object.entries(saved).filter(([id,b])=>valid(b?.job)&&jobId(b.job)===id&&typeof b.date==='string')));
      }catch{setTemporary(true);}
    },0);
    return ()=>clearTimeout(timer);
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/opportunities',{signal:controller.signal,cache:'no-store'})
      .then(async response=>{
        if(!response.ok) throw new Error();
        const data=await response.json() as Report;
        if(!Array.isArray(data.jobs)||!data.jobs.every(valid)||!Array.isArray(data.failed)) throw new Error();
        if(!controller.signal.aborted){setReport(data);setOffline(false);}
      }).catch(()=>{if(!controller.signal.aborted){setReport(null);setOffline(true);}});
    return ()=>controller.abort();
  },[day,refresh]);
  function write(next:Shelf){
    setShelf(next);
    try{localStorage.setItem(storage,JSON.stringify(next));}catch{setTemporary(true);}
  }
  function bookmark(job:Opening,date?:string){
    const id=jobId(job);
    const next={...shelf};
    if(next[id] && date===undefined) delete next[id];
    else next[id]={job,date:date||''};
    write(next);
  }
  const jobs=report?.jobs||[];
  const active=new Map(jobs.map(j=>[jobId(j),j]));
  function card(job:Opening):Bite {
    const id=jobId(job);
    const date=shelf[id]?.date||'';
    const status=active.has(id)?'':(!report||report.failed.includes(job.board))?' · Availability unverified':' · No longer in the matching results';
    return {id,topic:'Opportunities',title:job.title,url:jobUrl(job),job,date,
      text:boards[job.board]+' · '+job.location+status+(date?' · '+due(date,day):'')};
  }
  const saved=Object.values(shelf).sort((a,b)=>{
    const sortKey=(d:string)=>!d?'1':d<day?'2'+d:'0'+d;
    return sortKey(a.date).localeCompare(sortKey(b.date));
  }).map(({job})=>card(active.get(jobId(job))||job));
  const status=offline?'Boards unavailable. Showing saved and curated cards.':!report?'Checking internship boards…':
    jobs.length+' matches · '+new Date(report.checked).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+
    (report.failed.length?' · Unavailable: '+report.failed.map(b=>boards[b]).join(', '):' · 3 boards checked');
  return {cards:jobs.map(card),saved,bookmark,temporary,status,reload:()=>{
    setOffline(false);setReport(null);setRefresh(x=>x+1);
  }};
}
