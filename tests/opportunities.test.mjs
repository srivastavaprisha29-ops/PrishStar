import test from 'node:test';
import assert from 'node:assert/strict';
import {getReport,jobUrl,due} from '../lib/boards.ts';

test('isolates failures, deduplicates, ranks and builds trusted links',async()=>{
  const row={id:123,title:'Software Engineer Intern',absolute_url:'https://example.org/',location:{name:'Madrid'}};
  const result=await getReport(async url=>{
    if(url.includes('cloudflare')) return new Response('',{status:503});
    return Response.json({jobs:[row,row,{...row,id:5,title:'International Sales Engineer'},
      {...row,id:21,title:'Software Engineer'}, {...row,id:-3},
      ...(url.includes('dataiku')?[{...row,id:44,location:{name:'Paris'}}]:[])]});
  });
  assert.deepEqual(result.failed,['cloudflare']);
  assert.equal(result.jobs.length,3);
  assert.equal(jobUrl(result.jobs[0]),'https://job-boards.greenhouse.io/dataiku/jobs/44');
});
test('all sources unavailable still returns a usable report',async()=>{
  const result=await getReport(async()=>{throw new Error('offline');});
  assert.equal(result.failed.length,3);
  assert.equal(result.jobs.length,0);
});
test('deadline labels use calendar days across year boundaries',()=>{
  const today='2026-12-31';
  assert.equal(due('2026-12-30',today),'Date passed');
  assert.equal(due(today,today),'Due today');
  assert.equal(due('2027-01-01',today),'Due tomorrow');
  assert.equal(due('2027-01-04',today),'Due in 4 days');
  assert.equal(due('',today),'');
});
