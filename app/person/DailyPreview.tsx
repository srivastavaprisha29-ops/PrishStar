'use client';
import {useEffect,useState,useRef} from 'react';
import styles from './daily.module.css';

type Summary={tasks:{text:string;done:boolean}[];habits:number;day:string};

export default function DailyPreview({day}:{day:string}) {
  const [summary,setSummary]=useState<Summary|null>(null);
  const [expanded,setExpanded]=useState(false);
  const frame=useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      try {
        const res=await fetch('/daily?summary='+day,{signal:controller.signal,cache:'no-store'});
        if(!res.ok) throw Error();
        const data=await res.json() as Omit<Summary,'day'>;
        if(!controller.signal.aborted) setSummary({...data,day});
      } catch {if(!controller.signal.aborted)setSummary(null);}
    }
    void load();
    window.addEventListener('focus',load);
    const refresh=setInterval(()=>{if(expanded&&document.visibilityState==='visible')void load();},15000);
    window.addEventListener('pageshow',load);
    return ()=>{clearInterval(refresh);controller.abort();window.removeEventListener('focus',load);window.removeEventListener('pageshow',load);};
  },[day,expanded]);
  const current=summary?.day===day?summary:null;
  const next=current?.tasks.find(t=>!t.done);
  return (
    <section aria-label="Integrated Star Planner"><button type="button" className={styles.daily} style={{width:"100%",textAlign:"left",borderRadius:0}} aria-expanded={expanded} aria-controls="embedded-star-planner" onClick={()=>setExpanded(v=>!v)}>
      <span>✦ Star Planner <b>{expanded?"Collapse ↑":"Expand planner ↓"}</b></span>
      <strong>{next?.text || (current?.tasks.length?'Priorities complete':'Plan your top three')}</strong>
      <small>{current?current.tasks.filter(t=>t.done).length+' / 3 priorities done · '+current.habits+' habits done':'Schedule · Notes · Habit Trail'}</small>
    </button>
      {expanded && <div id="embedded-star-planner"><iframe ref={frame} title="Star Planner — tasks, schedule and habits" src="/daily" loading="lazy" style={{width:"100%",height:"min(82vh, 900px)",minHeight:420,border:"1px solid #a14c7f",background:"#100a13"}}/><small>Changes use your existing planner account. <a href="/daily" target="_blank" rel="noopener noreferrer">Open full planner if needed</a></small></div>}
    </section>
  );
}
