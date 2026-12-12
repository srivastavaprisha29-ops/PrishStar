'use client';
import {useEffect,useState} from 'react';
import styles from './daily.module.css';

type Summary={tasks:{text:string;done:boolean}[];habits:number;day:string};

export default function DailyPreview({day}:{day:string}) {
  const [summary,setSummary]=useState<Summary|null>(null);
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
    window.addEventListener('pageshow',load);
    return ()=>{controller.abort();window.removeEventListener('focus',load);window.removeEventListener('pageshow',load);};
  },[day]);
  const current=summary?.day===day?summary:null;
  const next=current?.tasks.find(t=>!t.done);
  return (
    <a className={styles.daily} href="/daily">
      <span>✦ Star Planner <b>Open planner ↗</b></span>
      <strong>{next?.text || (current?.tasks.length?'Priorities complete':'Plan your top three')}</strong>
      <small>{current?current.tasks.filter(t=>t.done).length+' / 3 priorities done · '+current.habits+' habits done':'Schedule · Notes · Habit Trail'}</small>
    </a>
  );
}
