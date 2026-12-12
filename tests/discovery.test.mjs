// node --experimental-strip-types --test tests/discovery.test.mjs
import { registerHooks } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
const hooks = registerHooks({
  resolve(specifier,context,next) {
    return next(specifier==='../../lib/person' ? specifier+'.ts' : specifier,context);
  }
});
const {edition,library}=await import('../app/person/edition.ts');
hooks.deregister();
test('Rotation, preference weighting, hidden cards and logged-day calculations',()=>{
const f={daily:[],items:[],nextCursor:null,week:[]};
const seen=new Set();
for(let i=1;i<29;i++){
 const d='2026-12-'+String(i).padStart(2,'0');
 const cards=edition(d,f,[],[]);
 assert.equal(cards.length,6);
 assert.equal(new Set(cards.map(c=>c.topic)).size,6);
 cards.forEach(c=>seen.add(c.id));
 assert.equal(edition(d,f,['French'],[]).filter(c=>c.topic==='French').length,2);
 assert(!edition(d,f,[],[cards[0].id]).some(c=>c.id===cards[0].id));
}
assert.equal(seen.size,library.length);
assert.equal(edition('2026-12-12',f,[],library.map(c=>c.id)).length,0);
for (const [metric,value,expected] of [['sleep',7,'Average'],['focus',90,'45 min']]){
 const card=edition('2026-12-12',{...f,week:[{metric,value,days:2}]},[],[])[1];
 assert(card.private&&card.text.includes(expected));
}
});
