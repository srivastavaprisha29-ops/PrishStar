export async function verifyPosting(url,password){
 const login=await fetch(url+'/api/owner',{method:'POST',headers:{'Content-Type':'application/json',Origin:url},body:JSON.stringify({password})});if(!login.ok)throw Error('Owner sign-in check failed');const cookie=login.headers.get('set-cookie')?.split(';')[0];if(!cookie)throw Error('Owner cookie missing');
 const owner={'Content-Type':'application/json',Cookie:cookie,Origin:url};
 let anon=await fetch(url+'/daily');
 // The edge may briefly serve the previous Worker version after publish.
 for(let retry=0;anon.status===404 && retry<5;retry++){
  await new Promise(resolve=>setTimeout(resolve,2000));
  anon=await fetch(url+'/daily');
 }
 if(anon.status!==403||!anon.headers.get('cache-control')?.includes('no-store'))throw Error('Daily privacy check failed: '+anon.status);
 const planner=await fetch(url+'/daily',{headers:owner});
 if(!planner.ok||!planner.headers.get('content-type')?.includes('text/html')||!(await planner.text()).includes('id="habit-trail"'))throw Error('Daily dashboard check failed: '+planner.status);
 const summary=await fetch(url+'/daily?summary='+new Date().toISOString().slice(0,10),{headers:owner});
 if(!summary.ok||!Array.isArray((await summary.json()).tasks))throw Error('Daily summary check failed');
 const invalid=await fetch(url+'/daily',{method:'POST',headers:owner,body:'{}'});
 if(invalid.status!==400)throw Error('Daily payload guard failed: '+invalid.status);
 for(const kind of ['story','photo']){let id;try{
  const bytes=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
  const media=await fetch(url+'/api/media',{method:'POST',headers:{Cookie:cookie,Origin:url,'Content-Type':'image/gif','X-Upload-Kind':kind,'X-Upload-Size':String(bytes.length)},body:bytes});if(!media.ok)throw Error('Upload check failed');const asset=await media.json();const assets=[asset.url];
  const wav=Buffer.alloc(46);wav.write('RIFF',0);wav.writeUInt32LE(38,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(2,40);
  const music=await fetch(url+'/api/media',{method:'POST',headers:{Cookie:cookie,Origin:url,'Content-Type':'audio/wav','X-Upload-Kind':kind,'X-Upload-Size':String(wav.length)},body:wav});if(!music.ok)throw Error('Soundtrack upload failed');const song=await music.json();assets.push(song.url);
  const poster=await fetch(url+'/api/media',{method:'POST',headers:{Cookie:cookie,Origin:url,'Content-Type':'image/gif','X-Upload-Kind':kind,'X-Upload-Size':String(bytes.length)},body:bytes});if(!poster.ok)throw Error('Cover upload failed');const cover=await poster.json();assets.push(cover.url);
  const post=await fetch(url+'/api/entries',{method:'POST',headers:owner,body:JSON.stringify({kind,title:'Posting verification',body:'',extra:{image:asset.url,mediaType:asset.type,poster:cover.url,audio:song.url,audioName:'Verification audio',audioStart:0,audioEnd:1,musicVolume:.7,videoVolume:.5,published:false}})});if(!post.ok)throw Error('Posting check failed');const row=await post.json();id=row.id;if(!JSON.parse(row.extra).published)throw Error('New upload did not publish automatically');
  const visible=await (await fetch(url+'/api/entries')).json();if(!visible.some(x=>x.id===id))throw Error('Published post missing for visitors');for(const path of assets){const image=await fetch(url+path,{headers:{Range:'bytes=0-15'}});if(!image.ok)throw Error('Published media/cover/audio missing for visitors');await image.body?.cancel();}
  const hide=await fetch(url+'/api/entries',{method:'PATCH',headers:owner,body:JSON.stringify({id,published:false})});if(!hide.ok)throw Error('Take-down check failed');const hidden=await (await fetch(url+'/api/entries')).json();if(hidden.some(x=>x.id===id))throw Error('Unpublished post still visible');for(const path of assets){const inaccessible=await fetch(url+path);if(inaccessible.status!==404)throw Error('Unpublished media/cover/audio still visible');}
 }finally{if(id){const deleted=await fetch(url+'/api/entries?id='+id,{method:'DELETE',headers:{Cookie:cookie,Origin:url}});if(!deleted.ok)throw Error('Verification cleanup failed');}}
 }
 console.log('Story/feed upload, immediate publication, public media/cover/music, take-down, and deletion checks passed.');
}

