import type { PersonFeed } from '../../lib/person';
import { metrics, ratingMetrics, type Metric } from '../../lib/person';

export type Bite = {
  id: string; topic: string; title: string; text: string;
  job?: import("../../lib/boards").Opening; date?: string; url?: string; quiz?: [string,string,number]; private?: boolean;
};
export const library: Bite[] = [
  {id:'tail',topic:'Systems',title:'Fast on average. Slow for whom?',text:'Sort 100 requests by latency. The 95th time is the nearest-rank p95. Five requests can still be slower. That’s why a smooth average can hide a frustrating wait.'},
  {id:'frame',topic:'Systems',title:'You have 16.7 milliseconds.',text:'At 60 frames per second, that’s the entire budget for one frame. A 25 ms hand-tracking step on the rendering thread can already make a gesture feel late.'},
  {id:'cache',topic:'Systems',title:'Which loop gets the head start?',quiz:['Across a row','Down a column',0],text:'In a large row-major array, adjacent columns share cache lines. Walking across a row typically makes better use of each memory fetch.'},
  {id:'ista',topic:'Opportunities',title:'Find a lab in Austria.',text:'ISTA’s year-round scientific internships accept applications from computer science undergraduates. Pick a group, read one recent paper and write down the experiment you’d like to extend. Funding and approval are required.',url:'https://phd.ista.ac.at/scientific-internships/'},
  {id:'gsoc',topic:'Opportunities',title:'Start with one small issue.',text:'For Google Summer of Code, look for a mentoring organization whose tools you already use. Reproduce a bug and ask about it before drafting a proposal. Check the current cycle on the official site.',url:'https://summerofcode.withgoogle.com/how-it-works/'},
  {id:'train',topic:'French',title:'“J’ai raté mon train.”',quiz:['I missed my train','I rated my train',0],text:'Rater can mean to miss. Try changing just the last word. “J’ai raté mon bus.”'},
  {id:'library',topic:'French',title:'A Parisian false friend.',quiz:['Une librairie is a library','It’s a bookshop',1],text:'Buy a novel at une librairie. Borrow one at une bibliothèque. Both are excellent places to lose an afternoon.'},
  {id:'walk',topic:'French',title:'On se balade ?',text:'“Shall we go for a stroll?” A balade is a walk. Add an extra L and a ballade becomes a song or poem.'},
  {id:'turn',topic:'Racecraft',title:'Twice the speed. Same bend.',quiz:['2× acceleration','4× acceleration',1],text:'Centripetal acceleration is speed squared divided by radius. Doubling speed through the same curve requires four times the inward acceleration.'},
  {id:'split',topic:'Racecraft',title:'Where did the lap go?',text:'A driver gains 0.2 seconds in sector one, loses 0.4 in sector two and gains 0.1 in sector three. The lap is slower by 0.1. Start the telemetry review in sector two.'},
  {id:'drag',topic:'Racecraft',title:'The last few km/h are expensive.',text:'With air density and drag coefficient fixed, aerodynamic drag scales with speed squared. Power to overcome that drag scales with speed cubed.'},
  {id:'bits',topic:'Networks',title:'How many addresses in a /27?',quiz:['32','27',0],text:'Five bits remain after the 27-bit IPv4 prefix. That gives 32 addresses, typically 30 usable hosts.'},
  {id:'dns',topic:'Networks',title:'Why can a second visit feel faster?',text:'A cached DNS answer can save a lookup. A reused connection can also skip a fresh handshake. Those are separate shortcuts.'},
  {id:'ttl',topic:'Networks',title:'A packet with one hop left.',quiz:['The router forwards it','The router drops it',1],text:'A forwarding router decrements IPv4 TTL. At zero it discards the packet. Traceroute uses that behavior to reveal hops.'},
  {id:'scene',topic:'Studio',title:'Write the room without naming it.',text:'Pick three details from where you are. A sound, a temperature, a trace someone left. Turn them into a two-sentence opening scene.'},
  {id:'cover',topic:'Studio',title:'Give a book a soundtrack.',text:'Choose a novel. Find one song for its first sentence and another for its last. What changed between them?'},
  {id:'light',topic:'Studio',title:'Look for a film still.',text:'Put the screen down for ten seconds. Find the brightest patch of light in the room. What would you leave outside the frame?'}
];

export function edition(day: string, feed: PersonFeed, favorites: string[], hidden: string[]): Bite[] {
  const seed = Math.floor(Date.parse(day+'T00:00Z')/86400000);
  const rotate = <T,>(xs:T[]) => xs.length ? xs.slice(seed%xs.length).concat(xs.slice(0,seed%xs.length)) : [];
  const pool = library.filter(c=>!hidden.includes(c.id));
  const groups = rotate([...new Set(pool.map(c=>c.topic))]);
  const picks = groups.map(topic=>rotate(pool.filter(c=>c.topic===topic))[0]);
  const extra = rotate(pool).find(c=>favorites.includes(c.topic) && !picks.includes(c));
  if(extra) picks.splice(2,0,extra);
  const logs = feed.week.filter(x=>x.days>0 && Object.prototype.hasOwnProperty.call(metrics,x.metric) && !['custom','note'].includes(x.metric));
  const stat = rotate(logs)[0];
  if(stat) {
    const key=stat.metric as Metric;
    const {label,unit}=metrics[key];
    const avg=key==='sleep'||ratingMetrics.includes(key);
    const perDay=Number((stat.value/stat.days).toFixed(2));
    picks.splice(1,0,{id:'personal',topic:'Your week',private:true,
      title:label+' · '+Number(stat.value.toFixed(2))+' '+unit,
      text:(avg?'Average':'Total')+' across '+stat.days+' logged '+(stat.days===1?'day':'days')+' in the last week. '+(!avg && stat.days>1?'That’s '+perDay+' '+unit+' per logged day. ':'')+'Missing days aren’t counted as zero.'});
  }
  return picks;
}
