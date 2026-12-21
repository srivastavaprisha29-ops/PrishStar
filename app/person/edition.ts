import type { PersonFeed } from '../../lib/person';
import { metrics, ratingMetrics, type Metric } from '../../lib/person';

export type Bite = {
  id: string; topic: string; title: string; text: string; image?: string;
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
  const personal=personalCards(day,feed).filter(c=>!hidden.includes(c.id));
  const remaining=rotate(pool).filter(c=>!picks.includes(c));
  const combined:Bite[]=[];
  const discovery=[...picks,...remaining];
  for(let i=0;i<Math.max(personal.length,discovery.length);i++){if(personal[i])combined.push(personal[i]);if(discovery[i])combined.push(discovery[i]);}
  return combined.filter(c=>!hidden.includes(c.id));
}

const guidance: Partial<Record<Metric,[string,string,string]>> = {
 fruit:["Try a fruit you enjoy.","Fruit can contribute fibre and micronutrients.","A serving count alone does not describe your diet."],
 vegetables:["Try a different vegetable with a meal.","Variety can help broaden nutrient intake.","Logs do not establish nutritional adequacy."],
 pages:["Save one idea from your reading.","Recall helps turn reading into learning.","Page counts do not measure comprehension."],
 french:["Use one new phrase aloud.","Active recall reinforces vocabulary.","Minutes alone do not establish proficiency."],
 research:["Write one testable question.","Clear questions help guide experiments.","Time spent is not evidence of a result."],
 coding:["Finish one small testable task.","Feedback helps reveal misunderstandings.","Hours do not measure code quality."],
 music:["Explore a contrasting musical genre.","Comparing styles can sharpen listening.","Listening time does not measure enjoyment."],
 guitar:["Practise a difficult phrase slowly.","Focused repetition can build fluency.","Stop if playing causes pain."],
 art:["Try a small study of light or colour.","Observation builds visual vocabulary.","Creative work need not be measured by output."],
 quiet:["Make room for a quiet activity you enjoy.","Unstructured time can be restorative.","Quiet time is a preference, not an obligation."],
 journaling:["Write one observation and one question.","Reflection can help clarify priorities.","You need not record private details."],
 sleep:['Protect a consistent bedtime.','Sleep supports attention and memory.','A single short night does not establish a sleep disorder.'],
 water:['Keep water accessible during work.','Hydration supports normal bodily function.','Needs vary with activity, weather and health; logs may be incomplete.'],
 focus:['Choose one concrete deliverable for your next session.','A defined outcome makes focused time easier to evaluate.','Time logged does not prove work quality.'],
 scrolling:['Try replacing one optional scrolling session with a chosen activity.','Intentional breaks can make attention easier to manage.','Recreation is not inherently wasted time.'],
 reading:['Write one sentence about what you learned.','Retrieval helps consolidate learning.','Minutes alone do not measure comprehension.'],
 workout:['Choose movement that fits your recovery and schedule.','Regular movement supports health.','Avoid treating a single log as a fitness assessment.'],
 mood:['Notice the context around your rating.','Reflection can help identify recurring situations.','A rating is not a mental health diagnosis.'],
 stress:['Identify one manageable next action or take a break.','Breaking tasks down can reduce perceived overload.','Persistent distress deserves appropriate support.'],
 energy:['Match demanding work to when you feel alert.','Energy varies across the day.','A low rating alone cannot establish a medical cause.'],
 caffeine:['Notice whether late caffeine affects your sleep.','Caffeine can interfere with sleep.','Cup sizes and caffeine content vary.']
};
export function personalCards(day:string,feed:PersonFeed):Bite[] {
 const cards:Bite[]=[];
 for(const stat of feed.week){
  if(!stat.days||!Object.prototype.hasOwnProperty.call(metrics,stat.metric)||['custom','note'].includes(stat.metric))continue;
  const metric=stat.metric as Metric;
  const spec=metrics[metric];
  const average=metric==='sleep'||ratingMetrics.includes(metric);
  const value=Number(stat.value.toFixed(2));
  const base=spec.label+': '+value+' '+spec.unit+' ('+(average?'average':'total')+' across '+stat.days+' logged days).';
  const advice=guidance[metric];
  cards.push({id:day+'-'+metric+'-observation',topic:'Your patterns',title:spec.label+' in your week',text:base+' Missing days are not zero.',private:true});
  if(advice){
   cards.push({id:day+'-'+metric+'-action',topic:'Your next action',title:advice[0],text:base+' '+advice[1],private:true});
   cards.push({id:day+'-'+metric+'-caution',topic:'Your perspective',title:'What '+spec.label.toLowerCase()+' cannot tell you',text:base+' '+advice[2],private:true});
  }
 }
 return cards;
}
const recommendations:Bite[]=[
 {id:'book-ddia',topic:'Books',title:'Designing Data-Intensive Applications',text:'Martin Kleppmann. Explore replication and consistency if you enjoy systems engineering. Try explaining one trade-off after reading.'},
 {id:'book-money',topic:'Books',title:'The Psychology of Money',text:'Morgan Housel. Explore how behavior shapes financial decisions; reflect on one habit rather than treating anecdotes as investment advice.'},
 {id:'book-deep',topic:'Books',title:'Deep Work',text:'Cal Newport. Try one distraction-free session and evaluate whether it helps your own work.'},
 {id:'music-satie',topic:'Music',title:'Gymnopédie No. 1',text:'Erik Satie. A quiet piano piece to try during a reading break.'},
 {id:'music-debussy',topic:'Music',title:'Clair de Lune',text:'Claude Debussy. Try this impressionist piano piece for a reflective evening.'},
 {id:'music-bach',topic:'Music',title:'Goldberg Variations',text:'J. S. Bach. Explore how a musical idea changes through variations.'},
 {id:'food-variety',topic:'Nutrition',title:'Build variety into your meals',text:'Consider a mix of vegetables, fruit, grains and protein sources that suit your preferences. One meal cannot establish nutritional adequacy.'},
 {id:'food-log',topic:'Nutrition',title:'What did you actually eat?',text:'Use a note to record meals and preferences. Food descriptions are more informative than a guessed calorie total.'}
];
library.push(...recommendations);

// Short cultural discovery cards, curated for variety.
library.push(...[
  {
    "id": "culture-books-0",
    "topic": "Books",
    "title": "White Nights — Dostoevsky",
    "text": "A short story about loneliness, imagination and fleeting intimacy."
  },
  {
    "id": "culture-books-1",
    "topic": "Books",
    "title": "The Stranger — Albert Camus",
    "text": "Explore absurdism through a narrator whose emotional responses unsettle society."
  },
  {
    "id": "culture-books-2",
    "topic": "Books",
    "title": "A Room of One’s Own — Virginia Woolf",
    "text": "An essay about the material conditions that enable creative independence."
  },
  {
    "id": "culture-books-3",
    "topic": "Books",
    "title": "The Bell Jar — Sylvia Plath",
    "text": "A novel about identity and social expectations; includes difficult mental-health themes."
  },
  {
    "id": "culture-books-4",
    "topic": "Books",
    "title": "The Little Prince — Antoine de Saint-Exupéry",
    "text": "A fable about friendship, responsibility and seeing beyond appearances."
  },
  {
    "id": "culture-books-5",
    "topic": "Books",
    "title": "Invisible Cities — Italo Calvino",
    "text": "Imaginary cities become ways of thinking about memory and desire."
  },
  {
    "id": "culture-books-6",
    "topic": "Books",
    "title": "The Creative Act — Rick Rubin",
    "text": "Explore creativity as a way of noticing rather than merely producing."
  },
  {
    "id": "culture-books-7",
    "topic": "Books",
    "title": "The Design of Everyday Things — Don Norman",
    "text": "Notice how everyday objects communicate what actions are possible."
  },
  {
    "id": "culture-books-8",
    "topic": "Books",
    "title": "Gödel, Escher, Bach — Douglas Hofstadter",
    "text": "Explore self-reference through mathematics, art and music."
  },
  {
    "id": "culture-books-9",
    "topic": "Books",
    "title": "The Myth of Sisyphus — Albert Camus",
    "text": "An essay exploring meaning in an absurd world."
  },
  {
    "id": "culture-books-10",
    "topic": "Books",
    "title": "Pride and Prejudice — Jane Austen",
    "text": "Observe how first impressions and social expectations distort judgment."
  },
  {
    "id": "culture-books-11",
    "topic": "Books",
    "title": "The Picture of Dorian Gray — Oscar Wilde",
    "text": "A novel about beauty, vanity and moral responsibility."
  },
  {
    "id": "culture-music-0",
    "topic": "Music",
    "title": "Libertango — Astor Piazzolla",
    "text": "Hear tango transformed through jazz and classical influences."
  },
  {
    "id": "culture-music-1",
    "topic": "Music",
    "title": "Oblivion — Astor Piazzolla",
    "text": "Listen for the lyrical melody and restrained melancholy."
  },
  {
    "id": "culture-music-2",
    "topic": "Music",
    "title": "Take Five — Dave Brubeck Quartet",
    "text": "Count five beats per measure; Paul Desmond composed this jazz standard."
  },
  {
    "id": "culture-music-3",
    "topic": "Music",
    "title": "So What — Miles Davis",
    "text": "Notice the spacious phrasing and modal harmony."
  },
  {
    "id": "culture-music-4",
    "topic": "Music",
    "title": "La vie en rose — Édith Piaf",
    "text": "Try recognizing French words while listening to this chanson."
  },
  {
    "id": "culture-music-5",
    "topic": "Music",
    "title": "Arabesque No. 1 — Debussy",
    "text": "Listen for the flowing piano texture."
  },
  {
    "id": "culture-music-6",
    "topic": "Music",
    "title": "Spiegel im Spiegel — Arvo Pärt",
    "text": "Notice how sparse musical material creates space."
  },
  {
    "id": "culture-music-7",
    "topic": "Music",
    "title": "The Four Seasons — Vivaldi",
    "text": "Listen for musical depictions of weather and nature."
  },
  {
    "id": "culture-art-0",
    "topic": "Art",
    "title": "Nighthawks — Edward Hopper",
    "text": "Empty streets and artificial light suggest urban isolation."
  },
  {
    "id": "culture-art-1",
    "topic": "Art",
    "title": "Impression, Sunrise — Claude Monet",
    "text": "This painting helped give Impressionism its name."
  },
  {
    "id": "culture-art-2",
    "topic": "Art",
    "title": "The Great Wave — Hokusai",
    "text": "Notice the contrast between the immense wave and distant Mount Fuji."
  },
  {
    "id": "culture-art-3",
    "topic": "Art",
    "title": "The Kiss — Gustav Klimt",
    "text": "Gold ornament and patterned surfaces frame an intimate embrace."
  },
  {
    "id": "culture-art-4",
    "topic": "Art",
    "title": "The Persistence of Memory — Salvador Dalí",
    "text": "Melting clocks challenge ordinary perceptions of time."
  },
  {
    "id": "culture-art-5",
    "topic": "Art",
    "title": "The Starry Night — Vincent van Gogh",
    "text": "Notice how directional brushwork creates movement in the sky."
  },
  {
    "id": "culture-art-6",
    "topic": "Art",
    "title": "Las Meninas — Diego Velázquez",
    "text": "Ask who is looking at whom in this complex composition."
  },
  {
    "id": "culture-art-7",
    "topic": "Art",
    "title": "Girl with a Pearl Earring — Vermeer",
    "text": "Notice how light and a dark background direct attention toward the face."
  },
  {
    "id": "culture-lifestyle-0",
    "topic": "Lifestyle",
    "title": "A quieter morning",
    "text": "Try reading a page before opening notifications."
  },
  {
    "id": "culture-lifestyle-1",
    "topic": "Lifestyle",
    "title": "A small museum moment",
    "text": "Spend a minute observing one artwork before reading its description."
  },
  {
    "id": "culture-lifestyle-2",
    "topic": "Lifestyle",
    "title": "Make a listening ritual",
    "text": "Choose one song and listen without multitasking."
  },
  {
    "id": "culture-lifestyle-3",
    "topic": "Lifestyle",
    "title": "Notice your surroundings",
    "text": "Find three colors you would use in a painting."
  },
  {
    "id": "culture-lifestyle-4",
    "topic": "Lifestyle",
    "title": "A tiny reading habit",
    "text": "Read one page and write down one idea worth keeping."
  },
  {
    "id": "culture-lifestyle-5",
    "topic": "Lifestyle",
    "title": "A walk without a destination",
    "text": "If safe and convenient, take a short walk simply to observe your surroundings."
  }
]);
