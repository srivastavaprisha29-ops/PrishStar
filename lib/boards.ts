export const boards = {cloudflare:'Cloudflare', dataiku:'Dataiku', enterpret:'Enterpret'};
export type Board = keyof typeof boards;
export type Opening = {board:Board; number:number; title:string; location:string; updated:number};
export type Report = {jobs:Opening[]; failed:Board[]; checked:string};

export function valid(job: Opening) {
  return !!job && Object.prototype.hasOwnProperty.call(boards,job.board)
    && Number.isSafeInteger(job.number) && job.number>0
    && typeof job.title==='string' && typeof job.location==='string' && Number.isFinite(job.updated);
}
export function jobId(job:Opening) {
  return 'gh-'+job.board+'-'+job.number;
}
export function jobUrl(job:Opening) {
  return 'https://job-boards.greenhouse.io/'+job.board+'/jobs/'+job.number;
}
export function due(date:string, today:string) {
  const days=(Date.parse(date)-Date.parse(today))/86400000;
  if(!Number.isFinite(days)) return '';
  return days<0?'Date passed':days===0?'Due today':days===1?'Due tomorrow':'Due in '+days+' days';
}
export function rank(job:Opening) {
  const location=job.location;
  return (/bengaluru|bangalore|paris/i.test(location)?10:/india|france|remote/i.test(location)?6:0)
    + (/machine learning|security|systems|network|research|infrastructure|\bml\b/i.test(job.title)?3:0);
}

export async function getReport(request:typeof fetch=fetch):Promise<Report> {
  const failed:Board[]=[];
  const jobs=new Map<string,Opening>();
  await Promise.all((Object.keys(boards) as Board[]).map(async board=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),5500);
    try {
      const response=await request('https://boards-api.greenhouse.io/v1/boards/'+board+'/jobs',
        {signal:controller.signal,redirect:'error',headers:{Accept:'application/json'}});
      if(!response.ok) throw new Error('Board unavailable');
      const data=await response.json() as {jobs:unknown[]};
      if(!Array.isArray(data.jobs)) throw new Error('Unexpected format');
      for(const row of data.jobs) {
        if(!row || typeof row!=='object') continue;
        const {id,title,location,updated_at}=row as {id:number;title:string;location?:{name?:string};updated_at:string};
        if(typeof title!=='string'||!/(\bintern(s|ship|ships)?\b|\bstage\b|stagiaire|co-op)/i.test(title)
          || !/software|engineering|developer|research|security|machine learning|\b(ai|ml|swe|data)\b|systems|informatique|développeur/i.test(title)
          || /sales|recruit|marketing|communications|human resources/i.test(title)) continue;
        const job={board,number:id,title:title.slice(0,180),location:typeof location?.name==='string'?location.name.slice(0,140):'Location unspecified',updated:Date.parse(updated_at)||0};
        if(valid(job)) jobs.set(jobId(job),job);
      }
    } catch {failed.push(board);}
    finally {clearTimeout(timer);}
  }));
  return {jobs:[...jobs.values()].sort((a,b)=>rank(b)-rank(a)||b.updated-a.updated||jobId(a).localeCompare(jobId(b))),
    failed,checked:new Date().toISOString()};
}
