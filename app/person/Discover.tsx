'use client';
import {useEffect,useRef,useState} from 'react';
import type {PersonFeed} from '../../lib/person';
import {edition,library,type Bite} from './edition';
import s from './person.module.css';

const key='prishstar.discovery.v1';
const empty={saved:[] as string[],hidden:[] as string[],favorites:[] as string[]};
type Prefs=typeof empty;

function Art({index}:{index:number}) {
  return <svg viewBox="0 0 340 130" className={s.art} aria-hidden="true">
    {Array.from({length:19},(_,i)=>index%3===0?
      <ellipse key={i} cx="170" cy="65" rx="107" ry={12+i*2} transform={'rotate('+(i*2-20)+' 170 65)'}/>:
      index%3===1?<path key={i} d={'M0 '+(38+i*4)+' Q85 '+(-52+i*11)+' 170 65 T340 '+(38+i*4)}/>:
      <path key={i} d={'M'+(22+i*4)+' 115 L170 '+(8+i*5)+' L'+(318-i*4)+' 115 Z'}/>)}
  </svg>;
}

function Story({card,index,count,prefs,toggle,move}:{
  card:Bite;index:number;count:number;prefs:Prefs;toggle:(field:keyof Prefs,id:string)=>void;move:(i:number)=>void;
}) {
  const [answer,setAnswer]=useState<number|null>(null);
  const liked=prefs.favorites.includes(card.topic);
  return <article className={s.story} tabIndex={-1} aria-label={card.topic+' '+(index+1)+' of '+count}>
    <div className={s.kicker}>{card.topic}<span>{String(index+1).padStart(2,'0')} / {count}</span></div>
    <Art index={index}/>
    <h3>{card.title}</h3>
    {card.quiz && <div className={s.tools}>{card.quiz.slice(0,2).map((option,i)=>
      <button key={i} aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{option}</button>)}</div>}
    <div aria-live="polite">{(!card.quiz||answer!==null) && <p>{card.quiz && <strong>{answer===card.quiz[2]?'Exactly. ':'Answer · '+card.quiz[card.quiz[2]]+'. '}</strong>}{card.text}</p>}</div>
    {card.url && <a href={card.url} target="_blank" rel="noopener noreferrer">Official program ↗</a>}
    <div className={s.tools}>
      {card.private?<a href="#check-in-heading">Log now ↓</a>:<>
        <button aria-pressed={prefs.saved.includes(card.id)} onClick={()=>toggle('saved',card.id)}>{prefs.saved.includes(card.id)?'Saved ✓':'Save'}</button>
        <button aria-pressed={liked} onClick={()=>toggle('favorites',card.topic)}>{liked?'Following ✓':'More like this'}</button>
        <button onClick={()=>toggle('hidden',card.id)}>Hide</button>
      </>}
      {index>0 && <button aria-label="Previous card" onClick={()=>move(index-1)}>↑</button>}
      <button aria-label="Next card" onClick={()=>move(index+1)}>↓</button>
    </div>
  </article>;
}

export default function Discover({feed,day}:{feed:PersonFeed;day:string}) {
  const [prefs,setPrefs]=useState<Prefs>(empty);
  const [saved,setSaved]=useState(false);
  const [temporary,setTemporary]=useState(false);
  const rail=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const timer=setTimeout(()=>{
      try {
        const data=JSON.parse(localStorage.getItem(key)||'null');
        if(data && Object.keys(empty).every(k=>Array.isArray(data[k])&&data[k].every((v:unknown)=>typeof v==='string'))) setPrefs(data);
      } catch {setTemporary(true);}
    },0);
    return ()=>clearTimeout(timer);
  },[]);
  function update(next:Prefs){
    setPrefs(next);
    try{localStorage.setItem(key,JSON.stringify(next));}catch{setTemporary(true);}
  }
  function toggle(field:keyof Prefs,id:string){
    const list=prefs[field];
    update({...prefs,[field]:list.includes(id)?list.filter(x=>x!==id):[...list,id]});
  }
  function move(index:number){
    const el=rail.current?.children[index] as HTMLElement|undefined;
    if(el && rail.current){rail.current.scrollTop=el.offsetTop;el.focus({preventScroll:true});}
  }
  const cards=saved?library.filter(c=>prefs.saved.includes(c.id)):edition(day,feed,prefs.favorites,prefs.hidden);
  return <section className={s.discover} aria-label="Daily discovery">
    <div className={s.tools}>
      <button aria-pressed={!saved} onClick={()=>setSaved(false)}>For you</button>
      <button aria-pressed={saved} onClick={()=>setSaved(true)}>Saved · {prefs.saved.length}</button>
      <a href="#check-in-heading">Check in ↓</a>
    </div>
    <div ref={rail} key={String(saved)} className={s.rail} aria-label="Swipe up for another card" role="region" tabIndex={0}>
      {cards.map((card,index)=><Story key={card.id} {...{card,index,prefs,toggle,move}} count={cards.length}/>)}
      <article tabIndex={-1} className={s.story}>
        <div className={s.kicker}>PrishStar / Pause</div>
        <h3>{saved?(cards.length?'End of saved cards':'Save a card to revisit it.'):'That’s today’s mix.'}</h3>
        <p>{saved?'Bookmarks live on this device.':'The mix rotates daily. Take a break or add a quick check-in.'}</p>
        <div className={s.tools}><a href="#check-in-heading">Quick check-in ↓</a>
          <button onClick={()=>{if(saved)setSaved(false);else move(0);}}>Back to start</button></div>
      </article>
    </div>
    <small>{temporary?'Preferences are temporary.':'Swipe up · Preferences stay on this device.'}</small>
    {prefs.hidden.length>0 && <button onClick={()=>update({...prefs,hidden:[]})}>Restore hidden ({prefs.hidden.length})</button>}
  </section>;
}
