import {env} from 'cloudflare:workers';
import {isOwner,rejectWrite} from '../../lib/access';
import {combine,transaction,type Planner} from '../../lib/daily';
import {dashboard} from './dashboard';

const headers={'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
const read=()=>env.DB!.prepare('SELECT revision,payload FROM daily_planner WHERE id=1').first<{revision:number;payload:string}>();
export async function GET(req:Request){
  if(!await isOwner(req)) return new Response('Sign in to PrishStar to open Daily.',{status:403,headers});
  const row=await read();
  if(!row) return json({error:'Planner unavailable'},503);
  const data:Planner=JSON.parse(row.payload);
  const day=new URL(req.url).searchParams.get('summary');
  if(day!==null){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)) return json({},400);
    const tasks=(data.days[day]||[]).filter(t=>t.text.trim());
    const habits=Object.values(data.tools['habits:'+day]||{}).filter(v=>v===true).length;
    return json({tasks,habits});
  }
  const state=JSON.stringify({revision:row.revision,data}).replaceAll('<','\\u003c');
  return new Response(dashboard.replace('/*INITIAL*/',()=>state),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
}
export async function POST(req:Request){
  const denied=await rejectWrite(req);
  if(denied) return denied;
  if(!req.headers.get('content-type')?.startsWith('application/json')) return json({},415);
  const raw=await req.text();
  if(raw.length>1700000) return json({error:'Backup too large'},413);
  const parsed=transaction.safeParse(await Promise.resolve().then(()=>JSON.parse(raw)).catch(()=>null));
  if(!parsed.success) return json({error:'Invalid Daily backup or planner fields.'},400);
  const {revision,action,data}=parsed.data;
  let next=data;
  if(action==='import'){
    const row=await read();
    if(!row||row.revision!==revision) return json({error:'Planner changed. Reload before importing.'},409);
    const merged=combine(JSON.parse(row.payload),data);
    if(merged.conflicts.length) return json({error:'Import paused. Make room in the top three for '+merged.conflicts.join(', ')+'. Nothing imported.'},409);
    next=merged.result;
  }
  const payload=JSON.stringify(next);
  if(new TextEncoder().encode(payload).length>1500000) return json({error:'Planner exceeds 1.5 MB. Export a copy.'},413);
  const write=await env.DB!.prepare('UPDATE daily_planner SET payload=?,revision=revision+1 WHERE id=1 AND revision=?').bind(payload,revision).run();
  if(!write.meta.changes) return json({error:'Another tab saved changes. Export your edits before reloading.'},409);
  return json({revision:revision+1});
}
