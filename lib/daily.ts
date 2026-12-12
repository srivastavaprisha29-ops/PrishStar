import { z } from 'zod';

const date = /^\d{4}-\d{2}-\d{2}$/;
const task = z.object({text:z.string(), done:z.boolean()}).strict();
const meal = z.object({name:z.string(), kcal:z.number().nonnegative(), grams:z.number().positive().optional()}).strict();
const standard = ['Goals','Checklist','Closet','Finance','School','Fitness'];
const item = z.union([z.string(),z.array(z.string()),z.array(task),z.array(meal),z.record(z.string(),z.boolean())]);
export const planner = z.object({
  days:z.record(z.string().regex(date),z.array(task).max(3)),
  tools:z.record(z.string(),item)
}).strict().refine(({tools})=>Object.entries(tools).every(([key,value])=>{
  if(key==='notes') return typeof value==='string';
  if(key==='customHabits') return z.array(z.string()).safeParse(value).success;
  if(standard.includes(key)||/^events:\d{4}-\d{2}-\d{2}$/.test(key)) return z.array(task).safeParse(value).success;
  if(/^diet:\d{4}-\d{2}-\d{2}$/.test(key)) return z.array(meal).safeParse(value).success;
  return /^habits:\d{4}-\d{2}-\d{2}$/.test(key)&&z.record(z.string(),z.boolean()).safeParse(value).success;
}));
export type Planner=z.infer<typeof planner>;
export const transaction=z.object({
  revision:z.number().int().nonnegative(), action:z.enum(['save','import']), data:planner
}).strict();

// Keep the current planner's checkmarks and ordering on conflicts.
export function combine(current:Planner,incoming:Planner) {
  const result=structuredClone(current);
  const conflicts:string[]=[];
  for(const [day,tasks] of Object.entries(incoming.days)){
    const target=result.days[day]??=[];
    for(const task of tasks){
      if(!task.text.trim() || target.some(t=>t.text===task.text)) continue;
      const free=target.findIndex(t=>!t.text.trim());
      if(free>=0) target[free]=task;
      else if(target.length<3) target.push(task);
      else conflicts.push(day);
    }
  }
  for(const [key,value] of Object.entries(incoming.tools)){
    const old=result.tools[key];
    if(old===undefined){result.tools[key]=value;continue;}
    if(typeof value==='string' && typeof old==='string'){
      if(value && !old.includes(value)) result.tools[key]=[old,value].filter(Boolean).join('\n\n');
    } else if(Array.isArray(value)&&Array.isArray(old)){
      const seen=new Map<string,number>();
      const id=(x:unknown)=>typeof x==='object' && x && 'text' in x ? String(x.text) : JSON.stringify(x);
      for(const x of old) seen.set(id(x),(seen.get(id(x))||0)+1);
      for(const x of value){
        const n=seen.get(id(x))||0;
        if(n) seen.set(id(x),n-1);
        else (old as unknown[]).push(x);
      }
    } else if(typeof value==='object'&&typeof old==='object'&&!Array.isArray(value)&&!Array.isArray(old)){
      result.tools[key]={...value,...old};
    }
  }
  return {result,conflicts:[...new Set(conflicts)]};
}
