'use client';
import {useEffect,useRef,useState} from 'react';
import type {PersonFeed} from '../../lib/person';
import {edition,library,type Bite} from './edition';
import {useOpenings} from './useOpenings';
import s from './person.module.css';

const key='prishstar.discovery.v1';
const topics=['art history','classical music','literary fiction','architecture','jazz','French literature','astronomy','philosophy','film history','tango'];
async function discover(day:string,batch:number,signal:AbortSignal,preferred:string[]):Promise<Bite[]> {
 const seed=Math.floor(Date.parse(day+'T00:00Z')/86400000);
 const followed=topics.filter(t=>preferred.includes('Discover · '+t));
 const topic=batch%3===1&&followed.length?followed[(seed+Math.floor(batch/3))%followed.length]:topics[(seed+batch)%topics.length];
 const params=new URLSearchParams({origin:'*',action:'query',format:'json',generator:'search',gsrsearch:topic,gsrnamespace:'0',gsrlimit:'10',gsroffset:String(Math.floor(batch/topics.length)*10+(seed%5)*10),prop:'extracts|pageimages',exintro:'1',explaintext:'1',exsentences:'2',pithumbsize:'640'});
 const res=await fetch('https://en.wikipedia.org/w/api.php?'+params,{signal});
 if(!res.ok)throw Error('Discovery unavailable');
 const data=await res.json() as {query?:{pages?:Record<string,{pageid:number;title:string;extract?:string;thumbnail?:{source:string}}>}};
 if(!data.query?.pages)throw Error('No discoveries');
 return Object.values(data.query.pages).filter(p=>p.extract&&p.extract.trim().length>30).map(p=>({id:'wiki-'+p.pageid,topic:'Discover · '+topic,title:p.title,text:p.extract!.slice(0,420),url:'https://en.wikipedia.org/?curid='+p.pageid,image:p.thumbnail?.source}));
}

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

function Story({card,index,count,prefs,toggle,move,bookmark,isSaved}:{
  bookmark:ReturnType<typeof useOpenings>['bookmark'];isSaved:boolean;
  card:Bite;index:number;count:number;prefs:Prefs;toggle:(field:keyof Prefs,id:string)=>void;move:(i:number)=>void;
}) {
  const [answer,setAnswer]=useState<number|null>(null);
  const liked=prefs.favorites.includes(card.topic);
  return <article data-discovery-id={card.id.startsWith("wiki-")?card.id:undefined} className={s.story} data-format={card.image?"visual":card.private?"personal":card.quiz?"quiz":"editorial"} tabIndex={-1} aria-label={card.topic+' '+(index+1)+' of '+count}>
    <div className={s.kicker}>{card.topic}<span>{Math.max(5,Math.ceil(card.text.split(/\s+/).length/3))} sec · {String(index+1).padStart(2,'0')}</span></div>
    {card.image?<img src={card.image} alt="" loading="lazy" className={s.reelImage}/>:<Art index={index}/>}
    <h3>{card.title}</h3>
    {card.quiz && <div className={s.tools}>{card.quiz.slice(0,2).map((option,i)=>
      <button key={i} aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{option}</button>)}</div>}
    <div aria-live="polite">{(!card.quiz||answer!==null) && <p>{card.quiz && <strong>{answer===card.quiz[2]?'Exactly. ':'Answer · '+card.quiz[card.quiz[2]]+'. '}</strong>}{card.text}</p>}</div>
    {card.url && <a href={card.url} target="_blank" rel="noopener noreferrer">{card.job?'View listing ↗':card.id.startsWith('wiki-')?'Read source ↗':'Official program ↗'}</a>}
    {card.job && isSaved && <label className={s.due}>My deadline
      <input type="date" value={card.date||''} onChange={e=>{if(card.job) bookmark(card.job,e.target.value);}}/>
    </label>}
    <div className={s.tools}>
      {card.private?<a href="#check-in-heading">Log now ↓</a>:<>
        <button aria-pressed={isSaved} onClick={()=>card.job?bookmark(card.job):toggle('saved',card.id)}>{isSaved?'Saved ✓':'Save'}</button>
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
  const [view,setView]=useState<'mix'|'saved'|'jobs'>('mix');
  const saved=view==='saved';
  const jobs=view==='jobs';
  const openings=useOpenings(day);
  const [temporary,setTemporary]=useState(false);
  const rail=useRef<HTMLDivElement>(null);
  const [external,setExternal]=useState<Bite[]>([]);
  const [history,setHistory]=useState<string[]>([]);
  const [archive,setArchive]=useState<Bite[]>([]);
  const [ready,setReady]=useState(false);
  const preferred=useRef<string[]>([]);
  const [batch,setBatch]=useState(0);
  const [loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(false);
  const sentinel=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!ready)return;
    const controller=new AbortController();
    discover(day,batch,controller.signal,preferred.current).then(cards=>{
      if(controller.signal.aborted)return;
      setExternal(previous=>{const known=new Set(previous.map(c=>c.id));return [...previous,...cards.filter(c=>!known.has(c.id))];});
      setFailed(false);
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[day,batch,ready]);
  function more(){setLoading(true);setFailed(false);setBatch(n=>n+1);}
  useEffect(()=>{
    if(view!=='mix'||loading||failed||!sentinel.current||!rail.current||typeof IntersectionObserver==='undefined')return;
    const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){observer.disconnect();setLoading(true);setBatch(n=>n+1);}}, {root:rail.current,rootMargin:'160px'});
    observer.observe(sentinel.current);return ()=>observer.disconnect();
  },[view,loading,failed,batch,external.length]);

  useEffect(()=>{
    const timer=setTimeout(()=>{
      try {
        const data=JSON.parse(localStorage.getItem(key)||'null');
        if(data && Object.keys(empty).every(k=>Array.isArray(data[k])&&data[k].every((v:unknown)=>typeof v==='string'))) {setPrefs(data);preferred.current=data.favorites;}
        const seen=JSON.parse(localStorage.getItem(key+'.seen')||'[]');
        if(Array.isArray(seen))setHistory(seen.filter(x=>typeof x==='string').slice(-2000));
        const stored=JSON.parse(localStorage.getItem(key+'.archive')||'[]');
        if(Array.isArray(stored))setArchive(stored.filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.text==='string'&&typeof x.topic==='string'));
      } catch {setTemporary(true);}
      setReady(true);
    },0);
    return ()=>clearTimeout(timer);
  },[]);
  function update(next:Prefs){
    setPrefs(next);preferred.current=next.favorites;
    const kept=[...archive,...external.filter(c=>!archive.some(a=>a.id===c.id))].filter(c=>next.saved.includes(c.id));
    setArchive(kept);
    try{localStorage.setItem(key+'.archive',JSON.stringify(kept));}catch{setTemporary(true);}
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
  const savedCards=[...openings.saved,...[...library,...archive,...external.filter(c=>!archive.some(a=>a.id===c.id))].filter(c=>prefs.saved.includes(c.id))];
  const visible=openings.cards.filter(c=>!prefs.hidden.includes(c.id));
  const mix=edition(day,feed,prefs.favorites,prefs.hidden);
  const fresh=visible.filter(c=>!c.date||c.date>=day);
  const count=prefs.favorites.includes('Opportunities')?2:1;
  if(fresh.length) mix.splice(2,0,...fresh.slice(0,count));
  const discovered=external.filter(c=>!prefs.hidden.includes(c.id)).sort((a,b)=>Number(history.includes(a.id))-Number(history.includes(b.id)));
  const seenNow=useRef(new Set<string>());
  useEffect(()=>{
    if(!ready||view!=='mix'||!rail.current||typeof IntersectionObserver==='undefined')return;
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){const id=(entry.target as HTMLElement).dataset.discoveryId;if(entry.isIntersecting&&id&&!seenNow.current.has(id)){seenNow.current.add(id);}}
      try{const prior=JSON.parse(localStorage.getItem(key+'.seen')||'[]');const ids=Array.isArray(prior)?prior.filter(x=>typeof x==='string'):[];localStorage.setItem(key+'.seen',JSON.stringify([...new Set([...ids,...seenNow.current])].slice(-2000)));}catch{setTemporary(true);}
    },{root:rail.current,threshold:0.65});
    rail.current.querySelectorAll('[data-discovery-id]').forEach(el=>observer.observe(el));return ()=>observer.disconnect();
  },[ready,view,external.length,prefs.hidden.length]);
  const cards=saved?savedCards:jobs?visible:[...mix.slice(0,3),...discovered.slice(0,5),...mix.slice(3),...discovered.slice(5)];
  return <section className={s.discover} aria-label="Daily discovery">
    <div className={s.tools}>
      <button aria-pressed={view==='mix'} onClick={()=>setView('mix')}>For you</button>
      <button aria-pressed={jobs} onClick={()=>setView('jobs')}>Internships</button>
      <button aria-pressed={saved} onClick={()=>setView('saved')}>Saved · {savedCards.length}</button>
      <a href="#check-in-heading">Check in ↓</a>
    </div>
    {jobs && <div className={s.boardInfo}>
      <small role="status">{openings.status}</small>
      <button onClick={openings.reload}>Refresh</button>
      <small>Technical internships · Bengaluru, Paris and remote roles first. Verify eligibility and dates on the listing. Save to add a deadline.</small>
    </div>}
    <div ref={rail} key={view} className={s.rail} aria-label="Swipe up for another card" role="region" tabIndex={0}>
      {cards.map((card,index)=><Story key={card.id} bookmark={openings.bookmark} isSaved={savedCards.some(item=>item.id===card.id)} {...{card,index,prefs,toggle,move}} count={cards.length}/>)}
      <article tabIndex={-1} className={s.story}>
        <div className={s.kicker}>PrishStar / Pause</div>
        <h3>{jobs?(cards.length?'End of matches':'Internship radar'):saved?(cards.length?'End of saved cards':'Save a card to revisit it.'):'Discover more'}</h3>
        <p>{jobs?'Check the daily mix for research and open-source programs.':saved?'Bookmarks live on this device.':'Fresh cultural discovery from Wikipedia, alongside your personal insights.'}</p>
        {view==='mix' && <button ref={sentinel} disabled={loading} onClick={more}>{loading?'Loading discoveries…':failed?'Retry discovery':'Load more discoveries'}</button>}
        <div className={s.tools}><a href="#check-in-heading">Quick check-in ↓</a>
          <button onClick={()=>{if(saved||jobs)setView('mix');else move(0);}}>Back to start</button></div>
      </article>
    </div>
    <small>{temporary||openings.temporary?'Preferences are temporary.':'Swipe up · Viewing history and preferences stay on this device.'}</small>
    {prefs.hidden.length>0 && <button onClick={()=>update({...prefs,hidden:[]})}>Restore hidden ({prefs.hidden.length})</button>}
  </section>;
}
