/* Match Tagger – YouTube workspace ("Into the Half-Space").
   A video is made in four steps, together with Claude:
     1 Brief    what the video is about
     2 Slides   one slide per moment: what to show and what the narration should cover
     3 Script   Claude writes the narration per slide, you edit and approve it
     4 Voice    Claude records the approved script with the channel voice and builds the video
   Everything lives in a folder on this computer that you pick once (for example Videos\into-the-half-space):
     <video-id>/project.json   the whole video: brief, slides, script, requests to Claude
     <video-id>/images/        pictures you drop on a slide
     <video-id>/audio/         voiceover per slide (written by Claude)
     <video-id>/output/        the finished video (written by Claude)
   A video can also be a Short (kind "short"): vertical, 30 to 45 seconds, 4 beats instead of many slides.
   Claude reads and writes the same project.json. The page checks the file every few seconds,
   so Claude's script, audio and video show up here by themselves. See youtube/FORMAT.md. */
const YT=(function(){
  "use strict";
  const FORMAT='into-the-half-space/video@1';
  const DEFAULT_VOICE={id:'y9g5VYlYOY31Ojp1bRqg',speed:0.97};
  const supported=typeof window.showDirectoryPicker==='function';
  const TYPES=[['title','Title card'],['board','Tactics board'],['data','Data card'],['clip','Clip / screenshot'],['photo','Player photo'],['text','Text / quote']];
  const KINDS={slides:'Plan the slides from my brief',script:'Write the script',voice:'Record the voiceover',video:'Build the video',note:'Question or feedback'};
  const TABS=[['brief','Brief'],['slides','Slides'],['script','Script'],['voice','Voice & video']];
  // Shorts: vertical 1080x1920, 30 to 45 seconds, one idea. Claude builds them with the Shorts maker (shorts/README.md in the project files).
  const SERIES=['THE GAP','SPOT IT','ROLE IN 30','WEEKEND IN ONE MOVE',"COACH'S EYE"];
  const isShort=d=>!!d&&d.kind==='short';
  const spoken=(d,n)=>n/(isShort(d)?2.9:2.4);   // seconds for n words at the voice's pace
  let root=null, state='init', list=null, listErr='', cur=null, pollT=null, saveT=null, busy=false;
  const urls={};
  // the main app lives in its own closure; it hands us go(), toast() and renderSideNav() via YT.host()
  const H={go:()=>{},toast:()=>{},renderSideNav:()=>{}};
  const go=(v,a)=>H.go(v,a);

  /* ---------- small helpers ---------- */
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const say=(m,u,l)=>H.toast(m,u,l);
  const rid=p=>(p||'')+Math.random().toString(36).slice(2,8);
  const el=()=>document.getElementById('view-yt');
  const slug=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'video';
  const ago=t=>{ if(!t) return ''; const s=(Date.now()-t)/1000; if(s<60) return 'just now'; if(s<3600) return Math.round(s/60)+' min ago'; if(s<86400) return Math.round(s/3600)+' h ago'; return new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'}); };
  const words=s=>(String(s||'').trim().match(/\S+/g)||[]).length;
  const mmss=sec=>{ sec=Math.round(sec); return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'); };

  /* ---------- remembered folder (IndexedDB, like the football folder) ---------- */
  function idb(){ return new Promise((res,rej)=>{ const r=indexedDB.open('matchTaggerYouTube',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); }
  async function kv(mode,fn){ const db=await idb(); return new Promise((res,rej)=>{ const tx=db.transaction('kv',mode), st=tx.objectStore('kv'); const rq=fn(st); tx.oncomplete=()=>res(rq&&rq.result); tx.onerror=()=>rej(tx.error); }); }
  async function init(){
    if(!supported){ state='unsupported'; return; }
    try{ root=await kv('readonly',s=>s.get('root')); }catch(e){ root=null; }
    if(!root){ state='none'; return; }
    let p='prompt'; try{ p=await root.queryPermission({mode:'readwrite'}); }catch(e){}
    state=p==='granted'?'granted':'prompt';
  }
  async function pick(){
    let d; try{ d=await window.showDirectoryPicker({id:'yt-videos',mode:'readwrite',startIn:'videos'}); }catch(e){ if(e.name!=='AbortError') say('Could not open that folder.'); return; }
    let p='granted'; try{ p=await d.requestPermission({mode:'readwrite'}); }catch(e){}
    if(p!=='granted'){ say('The page needs permission to save in that folder.'); return; }
    root=d; state='granted'; list=null; try{ await kv('readwrite',s=>s.put(d,'root')); }catch(e){}
    rerender();
  }
  async function reconnect(){ let p='denied'; try{ p=await root.requestPermission({mode:'readwrite'}); }catch(e){} state=p==='granted'?'granted':'prompt'; list=null; rerender(); }

  /* ---------- files ---------- */
  async function readJson(dir){ const fh=await dir.getFileHandle('project.json'); const f=await fh.getFile(); return {data:JSON.parse(await f.text()),mtime:f.lastModified,text:null}; }
  async function writeFile(dir,name,content){ const fh=await dir.getFileHandle(name,{create:true}); const w=await fh.createWritable(); await w.write(content); await w.close(); return (await fh.getFile()).lastModified; }
  async function fileAt(dir,path){ const parts=String(path||'').split(/[\\/]+/).filter(Boolean); if(!parts.length) return null; let d=dir; for(let i=0;i<parts.length-1;i++){ if(parts[i]==='..') return null; d=await d.getDirectoryHandle(parts[i]); } return (await d.getFileHandle(parts[parts.length-1])).getFile(); }
  async function urlFor(path){ if(!cur||!path) return ''; const f=await fileAt(cur.dir,path).catch(()=>null); if(!f) return ''; const key=cur.id+'/'+path; const old=urls[key]; if(old&&old.m===f.lastModified&&old.s===f.size) return old.u; if(old) URL.revokeObjectURL(old.u); const u=URL.createObjectURL(f); urls[key]={u,m:f.lastModified,s:f.size}; return u; }

  async function scan(){
    const out=[], other=[];
    for await (const [name,h] of root.entries()){
      if(h.kind!=='directory'||name.startsWith('.')) continue;
      try{ const {data,mtime}=await readJson(h); out.push({id:name,title:data.title||name,kind:data.kind||'video',stage:data.stage||'brief',slides:(data.slides||[]).length,open:(data.requests||[]).filter(r=>r.status!=='done').length,mtime}); }
      catch(e){ other.push(name); }
    }
    out.sort((a,b)=>b.id.localeCompare(a.id,undefined,{numeric:true}));
    list=out; list.other=other; listErr='';
  }
  function blank(id,title,kind){
    const s=(t,type,visual,sayIt)=>({id:rid('s'),title:t,type,visual:visual||'',say:sayIt||'',script:'',scriptStatus:'empty',image:'',audio:'',duration:null});
    if(kind==='short') return {format:FORMAT,kind:'short',id,title,stage:'brief',createdAt:Date.now(),updatedAt:Date.now(),
      brief:{idea:'',series:SERIES[0],hook:'',related:'',audience:'',length:'30 to 45 seconds',sources:'',notes:''},
      voice:{...DEFAULT_VOICE},
      slides:[s('Hook (0 to 2 s)','board','The board is already moving. Hook text on top, max 6 words.','The claim in one sentence.'),
        s('Set-up','board','Who and where: the shape, ring the key player.',''),
        s('The move','board','The run (dashed) and the pass (solid); the gap lights up. Something new every 2 to 3 seconds.',''),
        s('Lesson and loop','text','Freeze, one big statement, then back to the opening frame.','The lesson in one sentence, and a last line that leads back into the first.')],
      requests:[],output:''};
    return {format:FORMAT,id,title,stage:'brief',createdAt:Date.now(),updatedAt:Date.now(),
      brief:{idea:'',angle:'',audience:'',length:'8 to 10 minutes',sources:'',notes:''},
      voice:{...DEFAULT_VOICE},
      slides:[s('Hook','title','',''),s('Title','title','Channel title card with the video title',''),s('Outro','text','Subscribe card','')],
      requests:[],output:''};
  }
  async function create(title,kind){
    title=String(title||'').trim(); if(!title){ say('Give the video a working title first.'); return; }
    if(!list) await scan();
    const nums=[...list.map(v=>v.id),...(list.other||[])].map(n=>+((n.match(/^(\d+)-/)||[])[1]||0));
    const n=String(Math.max(0,...nums)+1).padStart(2,'0'), id=n+'-'+(kind==='short'?'short-':'')+slug(title);
    const dir=await root.getDirectoryHandle(id,{create:true});
    await writeFile(dir,'project.json',JSON.stringify(blank(id,title,kind),null,2));
    list=null; go('yt',id);
  }
  async function open(id){
    stopPoll(); cur=null;
    try{ const dir=await root.getDirectoryHandle(id); const {data,mtime}=await readJson(dir); normalize(data); cur={id,dir,data,mtime,dirty:false,tab:pickTab(data),sel:(data.slides[0]||{}).id||null,ext:false}; }
    catch(e){ console.warn(e); say('That video could not be opened.'); cur=null; }
  }
  function normalize(d){ d.brief=d.brief||{}; d.voice=d.voice||{...DEFAULT_VOICE}; d.slides=Array.isArray(d.slides)?d.slides:[]; d.requests=Array.isArray(d.requests)?d.requests:[]; d.slides.forEach(s=>{ if(!s.id) s.id=rid('s'); if(!s.scriptStatus) s.scriptStatus=s.script?'draft':'empty'; }); }
  function pickTab(d){ return {brief:'brief',slides:'slides',script:'script',voice:'voice',video:'voice',done:'voice'}[d.stage]||'brief'; }

  function touch(){ if(!cur) return; cur.dirty=true; setSaved('Saving…'); clearTimeout(saveT); saveT=setTimeout(save,700); }
  async function save(){
    if(!cur||busy) { if(cur&&cur.dirty){ clearTimeout(saveT); saveT=setTimeout(save,400); } return; }
    busy=true; const c=cur;
    try{
      // never overwrite a change Claude made since we last read the file
      const f=await (await c.dir.getFileHandle('project.json')).getFile();
      if(f.lastModified!==c.mtime){ c.ext=true; setSaved('Not saved: Claude changed this video'); renderBanner(); return; }
      c.data.updatedAt=Date.now(); c.mtime=await writeFile(c.dir,'project.json',JSON.stringify(c.data,null,2)); c.dirty=false; setSaved('Saved');
    }catch(e){ console.warn(e); setSaved('Not saved'); say('Saving failed. Is the folder still there?'); }
    finally{ busy=false; }
  }
  async function poll(){
    if(!cur||busy||!isActive()) return;
    try{
      const f=await (await cur.dir.getFileHandle('project.json')).getFile();
      if(f.lastModified===cur.mtime) return;
      if(cur.dirty){ cur.ext=true; renderBanner(); return; }
      const data=JSON.parse(await f.text()); normalize(data);
      const before=JSON.stringify(cur.data.requests.map(r=>r.status));
      cur.data=data; cur.mtime=f.lastModified; cur.ext=false;
      if(!data.slides.find(s=>s.id===cur.sel)) cur.sel=(data.slides[0]||{}).id||null;
      paint(); if(before!==JSON.stringify(data.requests.map(r=>r.status))) say('Claude updated this video.');
    }catch(e){ /* file mid-write or gone: try again next time */ }
  }
  async function takeTheirs(){ if(!cur) return; const {data,mtime}=await readJson(cur.dir); normalize(data); cur.data=data; cur.mtime=mtime; cur.dirty=false; cur.ext=false; clearTimeout(saveT); paint(); say('Loaded the latest version.'); }
  async function keepMine(){ if(!cur) return; const f=await (await cur.dir.getFileHandle('project.json')).getFile(); cur.mtime=f.lastModified; cur.ext=false; cur.dirty=true; await save(); paint(); }
  function startPoll(){ stopPoll(); pollT=setInterval(poll,3000); }
  function stopPoll(){ clearInterval(pollT); pollT=null; }
  const isActive=()=>{ const v=el(); return !!v&&!v.hidden&&!document.hidden; };
  function setSaved(t){ const s=document.getElementById('ytSaved'); if(s) s.textContent=t; }

  /* ---------- requests to Claude ---------- */
  function ask(kind,note,slides){
    if(!cur) return; const d=cur.data;
    if(kind==='voice'){ const nd=d.slides.filter(s=>s.scriptStatus!=='approved'); if(nd.length&&!confirm(nd.length+' slide'+(nd.length===1?' is':'s are')+' not approved yet. Record anyway?')) return; }
    const r={id:rid('r'),kind,note:String(note||'').trim(),slides:slides||[],at:Date.now(),status:'open',reply:''};
    d.requests.unshift(r);
    if(kind==='slides'&&d.stage==='brief') d.stage='slides';
    if(kind==='script'&&['brief','slides'].includes(d.stage)) d.stage='script';
    if(kind==='voice') d.stage='voice';
    touch(); save();
    const msg=`YouTube editor: "${d.title}" (${cur.id}): ${KINDS[kind]}${r.note?' – '+r.note:''}`;
    try{ navigator.clipboard.writeText(msg); }catch(e){}
    paint(); say('Saved for Claude. The message is copied: paste it in your Claude project chat.');
  }

  /* ---------- rendering ---------- */
  function rerender(){ if(isActive()) render(cur?cur.id:null); }
  async function render(arg){
    const v=el(); if(!v) return;
    if(state==='init') await init();
    if(state!=='granted'){ stopPoll(); v.innerHTML=setupHtml(); return; }
    if(!arg){ stopPoll(); cur=null; if(!list){ v.innerHTML=`<div class="wrap page"><p class="hint">Loading your videos…</p></div>`; try{ await scan(); }catch(e){ listErr='Could not read the folder.'; list=[]; } } v.innerHTML=listHtml(); H.renderSideNav(); return; }
    if(!cur||cur.id!==arg){ v.innerHTML=`<div class="wrap page"><p class="hint">Opening…</p></div>`; await open(arg); if(!cur){ go('yt'); return; } }
    if(!list){ try{ await scan(); H.renderSideNav(); }catch(e){} }
    paint(); startPoll();
  }
  function setupHtml(){
    const msg=state==='unsupported'?`<p>This part needs <b>Chrome</b> or <b>Edge</b> on a computer, because it saves straight into a folder on your PC.</p>`
      :state==='prompt'?`<p>Your videos folder <b>${E(root&&root.name)}</b> is remembered. Click below so the page may open it again.</p><div><button class="btn primary" data-yreconnect>Open ${E(root&&root.name)}</button> <button class="btn ghost" data-ypick>Pick another folder</button></div>`
      :`<p>Pick the folder where your YouTube videos live, for example <b>Videos\\into-the-half-space</b>. Each video gets its own subfolder with a <code>project.json</code> that Claude reads and writes.</p><div><button class="btn primary" data-ypick>Pick videos folder</button></div>`;
    return `<div class="wrap page"><header class="page-head"><div><span class="eyebrow">YouTube · Into the Half-Space</span><h1>Videos</h1></div></header><section class="card yt-setup">${msg}</section></div>`;
  }
  const STAGE={brief:'Brief',slides:'Slides',script:'Script',voice:'Voice',video:'Video',done:'Published'};
  function listHtml(){
    const rows=list.map(v=>`<button class="yt-vrow" data-go="yt" data-arg="${E(v.id)}"><span class="yt-vnum">${E((v.id.match(/^\d+/)||[''])[0])}</span><span class="yt-vmain"><b>${E(v.title)}${v.kind==='short'?' <span class="yt-pill yt-short">Short</span>':''}</b><small>${v.slides} slide${v.slides===1?'':'s'} · edited ${ago(v.mtime)}</small></span>${v.open?`<span class="yt-pill wait">${v.open} for Claude</span>`:''}<span class="yt-pill">${E(STAGE[v.stage]||v.stage)}</span></button>`).join('');
    const other=(list.other||[]).length?`<p class="hint">Folders without a project file (made before this editor): ${list.other.map(E).join(', ')}</p>`:'';
    return `<div class="wrap page"><header class="page-head"><div><span class="eyebrow">YouTube · ${E(root.name)}</span><h1>Videos</h1><p>${list.length} video${list.length===1?'':'s'}. Plan a video or a Short on slides, then build it together with Claude.</p></div></header>
      <section class="card"><form class="yt-new" data-ynewform><div class="field" style="flex:1"><label for="ytNewTitle">New video – working title</label><input id="ytNewTitle" placeholder="Why Arsenal's left side keeps scoring" autocomplete="off"></div><div class="field"><label for="ytNewKind">Format</label><select id="ytNewKind"><option value="video">Long video (16:9)</option><option value="short">Short (vertical, 30 to 45 s)</option></select></div><button class="btn primary" type="submit">Create</button></form></section>
      <section class="card">${listErr?`<p class="hint">${E(listErr)}</p>`:''}${rows||'<div class="empty">No videos yet. Give your first one a working title above.</div>'}${other}<div class="yt-foot"><button class="btn sm ghost" data-yrefresh>Refresh</button><button class="btn sm ghost" data-ypick>Use another folder</button></div></section></div>`;
  }
  function stepper(d){
    const order=['brief','slides','script','voice','video','done'], at=Math.max(0,order.indexOf(d.stage));
    return `<ol class="yt-steps">${TABS.map(([k,l],i)=>{ const st=i<Math.min(at,3)||(i===3&&at>4)?'done':(i===Math.min(at,3)?'now':''); return `<li><button class="${st}${cur.tab===k?' on':''}" data-ytab="${k}"><i>${st==='done'?'✓':i+1}</i>${l}</button></li>`; }).join('')}</ol>`;
  }
  function paint(){
    const v=el(); if(!v||!cur) return; const d=cur.data;
    const keep=document.activeElement&&document.activeElement.id&&v.contains(document.activeElement)?{id:document.activeElement.id,s:document.activeElement.selectionStart,e:document.activeElement.selectionEnd}:null;
    v.innerHTML=`<div class="wrap page yt-page">
      <header class="yt-head"><button class="btn sm ghost" data-go="yt">← All videos</button>
        <input class="yt-title" id="ytTitle" data-yf="title" value="${E(d.title)}" aria-label="Video title">${isShort(d)?'<span class="yt-pill yt-short">Short 9:16</span>':''}<span class="yt-saved" id="ytSaved">${cur.dirty?'Saving…':'Saved'}</span></header>
      <div id="ytBanner"></div>
      ${stepper(d)}
      <div class="yt-grid"><div class="yt-main">${tabHtml()}</div><aside class="yt-side">${claudeHtml()}</aside></div></div>`;
    renderBanner(); fillMedia();
    if(keep){ const n=document.getElementById(keep.id); if(n){ n.focus(); try{ n.setSelectionRange(keep.s,keep.e); }catch(e){} } }
  }
  function renderBanner(){ const b=document.getElementById('ytBanner'); if(!b) return; b.innerHTML=cur&&cur.ext?`<div class="yt-banner">Claude changed this video while you were editing. <button class="btn sm primary" data-ytheirs>Load Claude's version</button><button class="btn sm" data-ymine>Keep mine</button></div>`:''; }
  function tabHtml(){ return {brief:briefHtml,slides:slidesHtml,script:scriptHtml,voice:voiceHtml}[cur.tab](); }
  const ta=(id,f,val,ph,rows)=>`<textarea id="${id}" data-yf="${f}" rows="${rows||3}" placeholder="${E(ph)}">${E(val)}</textarea>`;
  function briefHtml(){ const b=cur.data.brief;
    const fld=(k,l,ph,rows)=>`<div class="field yt-f"><label for="ytb_${k}">${l}</label>${ta('ytb_'+k,'brief.'+k,b[k],ph,rows)}</div>`;
    if(isShort(cur.data)) return `<section class="card"><div class="card-head"><h2>Brief</h2><span class="hint">One idea, 30 to 45 seconds, a hook in the first second.</span></div>
      ${fld('idea','The one idea','Santos jumps to press and nobody covers behind him: the gap Palace scored through',2)}
      <div class="yt-row2"><div class="field"><label for="ytb_series">Series</label><select id="ytb_series" data-yf="brief.series">${SERIES.map(x=>`<option${b.series===x?' selected':''}>${E(x)}</option>`).join('')}</select></div>
        <div class="field"><label for="ytb_hook">Hook on screen (max 6 words)</label><input id="ytb_hook" data-yf="brief.hook" value="${E(b.hook)}" placeholder="32 GOALS CONCEDED / ONE GAP"></div></div>
      <div class="field yt-f"><label for="ytb_related">Linked long video</label><input id="ytb_related" data-yf="brief.related" value="${E(b.related)}" placeholder="02 Man United's midfield struggles"></div>
      ${fld('sources','Moment, board or data to use','Board from video 2, Palace first goal, 32 goals conceded after 15 games',3)}
      ${fld('notes','Anything else','Names to pronounce, the loop line, things to avoid',2)}
      <div class="yt-acts"><button class="btn primary" data-yask="script">Ask Claude to write the Short</button><button class="btn" data-ytab="slides">I'll plan the beats myself →</button></div></section>`;
    return `<section class="card"><div class="card-head"><h2>Brief</h2><span class="hint">Tell Claude what the video is about. Rough notes are fine.</span></div>
      ${fld('idea','The idea','Why Manchester United are struggling, from a tactical point of view',2)}
      ${fld('angle','Your angle / thesis','What do you want viewers to understand by the end?',3)}
      ${fld('audience','Who is it for','Casual fans and tactics nerds',1)}
      <div class="field yt-f"><label for="ytb_length">Length</label><input id="ytb_length" data-yf="brief.length" value="${E(b.length)}"></div>
      ${fld('sources','Matches, moments and data to use','Newcastle (A) first goal, 12th min; Palace pass through midfield…',4)}
      ${fld('notes','Anything else','Tone, things to avoid, names to pronounce…',3)}
      <div class="yt-acts"><button class="btn primary" data-yask="slides">Ask Claude to plan the slides</button><button class="btn" data-ytab="slides">I'll make the slides myself →</button></div></section>`; }
  function slideCard(s,i){ const t=(TYPES.find(x=>x[0]===s.type)||['',s.type||'Slide'])[1];
    return `<button class="yt-thumb${cur.sel===s.id?' on':''}" data-ysel="${s.id}" draggable="true" data-ydrag="${s.id}"><span class="yt-tn">${i+1}</span><span class="yt-tv yt-t-${E(s.type)}"><b>${E(s.title||'Untitled')}</b><small>${E(t)}</small></span><span class="yt-dots">${s.visual?'<i title="Has visual notes"></i>':''}${s.script?`<i class="${s.scriptStatus==='approved'?'ok':'sc'}" title="Script ${E(s.scriptStatus)}"></i>`:''}${s.audio?'<i class="au" title="Has voiceover"></i>':''}</span></button>`; }
  function slidesHtml(){ const d=cur.data, s=d.slides.find(x=>x.id===cur.sel), i=d.slides.indexOf(s);
    const ed=s?`<div class="card yt-slide"><div class="card-head"><h2>Slide ${i+1}</h2><div class="yt-acts sm"><button class="btn sm" data-ymove="-1" ${i===0?'disabled':''} aria-label="Move slide up">↑</button><button class="btn sm" data-ymove="1" ${i===d.slides.length-1?'disabled':''} aria-label="Move slide down">↓</button><button class="btn sm" data-ydup>Duplicate</button><button class="btn sm danger" data-ydel>Delete</button></div></div>
      <div class="yt-row2"><div class="field"><label for="yts_title">Title</label><input id="yts_title" data-ys="title" value="${E(s.title)}"></div>
        <div class="field"><label for="yts_type">Type</label><select id="yts_type" data-ys="type">${TYPES.map(([k,l])=>`<option value="${k}"${s.type===k?' selected':''}>${l}</option>`).join('')}</select></div></div>
      <div class="field yt-f"><label for="yts_visual">What to show</label><textarea id="yts_visual" data-ys="visual" rows="4" placeholder="4-4-2 block, Tielemans steps out, the gap between him and Mainoo lights up orange. Solid line = pass, dashed = run.">${E(s.visual)}</textarea></div>
      <div class="field yt-f"><label for="yts_say">What the narration should say</label><textarea id="yts_say" data-ys="say" rows="4" placeholder="Key point for the script: the press is fine, the problem is the space he leaves behind. Use the 3.1 tackles per 90.">${E(s.say)}</textarea></div>
      <div class="yt-drop" data-yimgdrop>${s.image?`<img data-ymedia="${E(s.image)}" alt="Picture for this slide"><div class="yt-acts sm"><label class="btn sm">Replace picture<input type="file" accept="image/*" data-yimg hidden></label><button class="btn sm ghost" data-yimgdel>Remove</button></div>`:`<label class="yt-dropl"><input type="file" accept="image/*" data-yimg hidden><b>Add a picture</b><span>Screenshot, sketch or photo. Drop it here or click.</span></label>`}</div>
    </div>`:`<div class="card"><div class="empty">No slides yet.</div></div>`;
    return `<div class="yt-slides"><div class="yt-list" data-ylist>${d.slides.map(slideCard).join('')}<button class="btn yt-add" data-yadd>+ Slide</button></div>${ed}</div>
      <div class="yt-acts"><button class="btn primary" data-yask="script">Ask Claude to write the script</button><span class="hint">${d.slides.length} slides</span></div>`; }
  function scriptHtml(){ const d=cur.data, tot=d.slides.reduce((n,s)=>n+words(s.script),0), ok=d.slides.filter(s=>s.scriptStatus==='approved').length;
    const rows=d.slides.map((s,i)=>`<div class="yt-srow${s.scriptStatus==='approved'?' ok':''}"><div class="yt-snote"><span class="yt-tn">${i+1}</span><b>${E(s.title||'Untitled')}</b>${s.say?`<p>${E(s.say)}</p>`:'<p class="hint">No notes for the narration.</p>'}</div>
      <div class="yt-stext"><textarea id="ytsc_${s.id}" data-yscript="${s.id}" rows="${Math.max(3,Math.ceil((s.script||'').length/75))}" placeholder="Claude writes this. You can also type it yourself.">${E(s.script)}</textarea>
      <div class="yt-sbar"><span class="hint">${words(s.script)} words · ~${mmss(spoken(d,words(s.script)))}</span><label class="yt-ok"><input type="checkbox" data-yapprove="${s.id}" ${s.scriptStatus==='approved'?'checked':''} ${s.script?'':'disabled'}> Approved</label><button class="btn sm ghost" data-yredo="${s.id}" ${s.script?'':'disabled'}>Ask Claude to rewrite…</button></div></div></div>`).join('');
    return `<section class="card"><div class="card-head"><h2>Script</h2><span class="hint">${tot} words · about ${mmss(spoken(d,tot))} spoken${isShort(d)?' (aim for 100 to 120 words)':''} · ${ok}/${d.slides.length} approved</span></div>${rows||'<div class="empty">Add slides first.</div>'}
      <div class="yt-acts"><button class="btn" data-yask="script">Ask Claude to (re)write the script</button><button class="btn" data-yapproveall>Approve all</button><button class="btn primary" data-yask="voice">Send the script to the voice recording</button></div></section>`; }
  function voiceHtml(){ const d=cur.data, vo=d.voice;
    const rows=d.slides.map((s,i)=>`<div class="yt-arow"><span class="yt-tn">${i+1}</span><b>${E(s.title||'Untitled')}</b>${s.audio?`<audio controls preload="none" data-ymedia="${E(s.audio)}"></audio>`:`<span class="hint">${s.scriptStatus==='approved'?'Waiting for the recording':'Script not approved yet'}</span>`}</div>`).join('');
    return `<section class="card"><div class="card-head"><h2>Voice</h2><span class="hint">ElevenLabs, recorded by Claude in one consistent pass</span></div>
      <div class="yt-row2"><div class="field"><label for="ytv_speed">Speed</label><input id="ytv_speed" type="number" step="0.01" min="0.7" max="1.2" data-yf="voice.speed" value="${E(vo.speed)}"></div><div class="field"><label for="ytv_id">Voice ID</label><input id="ytv_id" data-yf="voice.id" value="${E(vo.id)}"></div></div>
      ${rows}<div class="yt-acts"><button class="btn primary" data-yask="voice">Record the voiceover</button></div></section>
      <section class="card"><div class="card-head"><h2>${isShort(d)?'Short':'Video'}</h2></div>${d.output?`<video controls preload="metadata" data-ymedia="${E(d.output)}" class="yt-video${isShort(d)?' yt-vertical':''}"></video><p class="hint">${E(cur.id)}/${E(d.output)}</p>`:'<div class="empty">No video yet. Claude builds it once the voiceover is done.</div>'}
      <div class="yt-acts"><button class="btn primary" data-yask="video">${d.output?'Rebuild the ':'Build the '}${isShort(d)?'Short':'video'}</button></div></section>`; }
  function claudeHtml(){ const rq=cur.data.requests, open=rq.filter(r=>r.status!=='done');
    const item=r=>`<li class="yt-rq ${E(r.status)}"><div><b>${E(KINDS[r.kind]||r.kind)}</b><span class="yt-pill ${r.status==='done'?'':'wait'}">${r.status==='done'?'Done':r.status==='working'?'Claude is on it':'Waiting for Claude'}</span></div>${r.note?`<p>${E(r.note)}</p>`:''}${r.reply?`<p class="yt-reply">${E(r.reply)}</p>`:''}<small>${ago(r.at)}${r.status!=='done'?` · <button class="yt-link" data-ycopy="${r.id}">copy message</button> · <button class="yt-link" data-ycancel="${r.id}">cancel</button>`:''}</small></li>`;
    return `<section class="card yt-claude"><div class="card-head"><h2>Claude</h2>${open.length?`<span class="yt-pill wait">${open.length} open</span>`:''}</div>
      <p class="hint">Ask here, then tell Claude in your project chat (the message is copied for you). Claude's work shows up on this page by itself.</p>
      <form data-ynoteform><textarea id="ytNote" rows="3" placeholder="Question or feedback for Claude…"></textarea><button class="btn sm" type="submit">Send to Claude</button></form>
      <ul class="yt-rqs">${rq.slice(0,12).map(item).join('')||'<li class="hint">Nothing asked yet.</li>'}</ul></section>`; }
  async function fillMedia(){ const v=el(); if(!v) return; for(const m of v.querySelectorAll('[data-ymedia]')){ const u=await urlFor(m.dataset.ymedia); if(u&&m.isConnected) m.src=u; else if(!u&&m.tagName==='IMG') m.alt='Picture not found: '+m.dataset.ymedia; } }

  /* ---------- editing ---------- */
  const slide=()=>cur&&cur.data.slides.find(s=>s.id===cur.sel);
  function setPath(o,path,val){ const p=path.split('.'); let x=o; for(let i=0;i<p.length-1;i++){ x[p[i]]=x[p[i]]||{}; x=x[p[i]]; } x[p[p.length-1]]=val; }
  async function setImage(file){ const s=slide(); if(!s||!file||!/^image\//.test(file.type)) return; const ext=(file.name.split('.').pop()||'png').toLowerCase().replace(/[^a-z0-9]/g,'')||'png';
    const img=await cur.dir.getDirectoryHandle('images',{create:true}); const name=s.id+'.'+ext; await writeFile(img,name,file); s.image='images/'+name; touch(); paint(); }
  function newSlide(after){ const s={id:rid('s'),title:'',type:'board',visual:'',say:'',script:'',scriptStatus:'empty',image:'',audio:'',duration:null}; const d=cur.data, i=after?d.slides.indexOf(after):d.slides.length-1; d.slides.splice(i+1,0,s); cur.sel=s.id; touch(); paint(); const t=document.getElementById('yts_title'); if(t) t.focus(); }

  function bind(){
    document.addEventListener('input',e=>{ const t=e.target; if(!cur||!el()||!el().contains(t)) return;
      if(t.dataset.yf){ let v=t.value; if(t.type==='number') v=+v||0; setPath(cur.data,t.dataset.yf,v); touch(); return; }
      if(t.dataset.ys){ const s=slide(); if(!s) return; s[t.dataset.ys]=t.value; touch(); if(t.dataset.ys==='title'||t.dataset.ys==='type'){ const th=el().querySelector(`[data-ysel="${s.id}"]`); if(th) th.outerHTML=slideCard(s,cur.data.slides.indexOf(s)); } return; }
      if(t.dataset.yscript){ const s=cur.data.slides.find(x=>x.id===t.dataset.yscript); if(!s) return; s.script=t.value; s.scriptStatus=t.value.trim()?'edited':'empty';
        const bar=t.parentNode.querySelector('.yt-sbar .hint'); if(bar) bar.textContent=words(s.script)+' words · ~'+mmss(spoken(cur.data,words(s.script))); const ok=t.parentNode.querySelector('[data-yapprove]'); if(ok){ ok.checked=false; ok.disabled=!s.script; } t.closest('.yt-srow').classList.remove('ok'); touch(); } });
    document.addEventListener('change',e=>{ const t=e.target; if(!cur||!el()||!el().contains(t)) return;
      if(t.dataset.ys==='type'){ const s=slide(); if(s){ s.type=t.value; touch(); } return; }
      if(t.matches('[data-yimg]')&&t.files[0]){ setImage(t.files[0]); return; }
      if(t.dataset.yapprove){ const s=cur.data.slides.find(x=>x.id===t.dataset.yapprove); if(!s) return; s.scriptStatus=t.checked?'approved':'edited'; t.closest('.yt-srow').classList.toggle('ok',t.checked); touch(); } });
    document.addEventListener('submit',e=>{ const f=e.target; if(!el()||!el().contains(f)) return;
      if(f.matches('[data-ynewform]')){ e.preventDefault(); create(document.getElementById('ytNewTitle').value,(document.getElementById('ytNewKind')||{}).value).catch(err=>{ console.warn(err); say('Could not create the video folder.'); }); }
      if(f.matches('[data-ynoteform]')){ e.preventDefault(); const n=document.getElementById('ytNote'); if(!n.value.trim()) return n.focus(); ask('note',n.value); } });
    document.addEventListener('click',e=>{ const g=s=>e.target.closest&&e.target.closest(s); let b;
      if(!el()||!el().contains(e.target)) return;
      if(g('[data-ypick]')) return void pick();
      if(g('[data-yreconnect]')) return void reconnect();
      if(g('[data-yrefresh]')){ list=null; return void render(null); }
      if(!cur) return;
      if(b=g('[data-ytab]')){ cur.tab=b.dataset.ytab; return paint(); }
      if(b=g('[data-ysel]')){ cur.sel=b.dataset.ysel; if(cur.tab!=='slides') cur.tab='slides'; return paint(); }
      if(g('[data-yadd]')) return newSlide(slide());
      if(b=g('[data-ymove]')){ const d=cur.data.slides, s=slide(), i=d.indexOf(s), j=i+ +b.dataset.ymove; if(j<0||j>=d.length) return; d.splice(i,1); d.splice(j,0,s); touch(); return paint(); }
      if(g('[data-ydup]')){ const s=slide(); const c={...s,id:rid('s'),title:(s.title||'')+' (copy)',audio:'',script:s.script,scriptStatus:s.script?'edited':'empty'}; cur.data.slides.splice(cur.data.slides.indexOf(s)+1,0,c); cur.sel=c.id; touch(); return paint(); }
      if(g('[data-ydel]')){ const d=cur.data.slides, s=slide(), i=d.indexOf(s); d.splice(i,1); cur.sel=(d[Math.min(i,d.length-1)]||{}).id||null; touch(); paint(); return say('Slide deleted.',()=>{ d.splice(i,0,s); cur.sel=s.id; touch(); paint(); }); }
      if(g('[data-yimgdel]')){ const s=slide(); if(s){ s.image=''; touch(); paint(); } return; }
      if(b=g('[data-yask]')) return ask(b.dataset.yask);
      if(b=g('[data-yredo]')){ const s=cur.data.slides.find(x=>x.id===b.dataset.yredo), i=cur.data.slides.indexOf(s); const n=prompt('What should Claude change in slide '+(i+1)+'?'); if(n===null) return; return ask('script',(n.trim()||'Rewrite')+' (slide '+(i+1)+': '+(s.title||'untitled')+')',[s.id]); }
      if(g('[data-yapproveall]')){ cur.data.slides.forEach(s=>{ if(s.script) s.scriptStatus='approved'; }); touch(); return paint(); }
      if(b=g('[data-ycopy]')){ const r=cur.data.requests.find(x=>x.id===b.dataset.ycopy); try{ navigator.clipboard.writeText(`YouTube editor: "${cur.data.title}" (${cur.id}): ${KINDS[r.kind]}${r.note?' – '+r.note:''}`); say('Copied. Paste it in your Claude project chat.'); }catch(err){} return; }
      if(b=g('[data-ycancel]')){ const rq=cur.data.requests, i=rq.findIndex(x=>x.id===b.dataset.ycancel); if(i>=0){ rq.splice(i,1); touch(); paint(); } return; }
      if(g('[data-ytheirs]')) return void takeTheirs();
      if(g('[data-ymine]')) return void keepMine(); });
    // slide picture: drag a file onto the drop area
    document.addEventListener('dragover',e=>{ if(e.target.closest&&e.target.closest('[data-yimgdrop]')&&e.dataTransfer&&[...e.dataTransfer.types].includes('Files')){ e.preventDefault(); e.target.closest('[data-yimgdrop]').classList.add('over'); } });
    document.addEventListener('dragleave',e=>{ const z=e.target.closest&&e.target.closest('[data-yimgdrop]'); if(z) z.classList.remove('over'); });
    document.addEventListener('drop',e=>{ const z=e.target.closest&&e.target.closest('[data-yimgdrop]'); if(z&&e.dataTransfer.files[0]){ e.preventDefault(); z.classList.remove('over'); setImage(e.dataTransfer.files[0]); } });
    // reorder slides by dragging their thumbnails
    let drag=null;
    document.addEventListener('dragstart',e=>{ const t=e.target.closest&&e.target.closest('[data-ydrag]'); if(!t||!cur) return; drag=t.dataset.ydrag; e.dataTransfer.effectAllowed='move'; try{ e.dataTransfer.setData('text/plain',drag); }catch(err){} });
    document.addEventListener('dragover',e=>{ if(!drag) return; const t=e.target.closest&&e.target.closest('[data-ydrag]'); if(t) e.preventDefault(); });
    document.addEventListener('drop',e=>{ if(!drag) return; const t=e.target.closest&&e.target.closest('[data-ydrag]'), id=drag; drag=null; if(!t||t.dataset.ydrag===id) return; e.preventDefault();
      const d=cur.data.slides, s=d.find(x=>x.id===id); d.splice(d.indexOf(s),1); const bx=t.getBoundingClientRect(); let at=d.findIndex(x=>x.id===t.dataset.ydrag)+(e.clientY>bx.top+bx.height/2?1:0); d.splice(at,0,s); touch(); paint(); });
    document.addEventListener('dragend',()=>{ drag=null; });
    document.addEventListener('visibilitychange',()=>{ if(!document.hidden) poll(); });
    window.addEventListener('beforeunload',e=>{ if(cur&&cur.dirty){ save(); e.preventDefault(); e.returnValue=''; } });
  }
  bind();

  /* ---------- left menu while in YouTube ---------- */
  function navHtml(arg){
    const ic='<svg class="si" viewBox="0 0 24 24" aria-hidden="true">', b=(go,a,label,svg,on)=>`<button data-go="${go}"${a?` data-arg="${E(a)}"`:''} aria-current="${on?'page':'false'}" title="${E(label)}">${ic}${svg}</svg><span>${E(label)}</span></button>`;
    const vids=(list||[]).slice(0,10).map(v=>b('yt',v.id,v.title,'<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M10.5 9.5v5l4-2.5z"/>',arg===v.id)).join('');
    return b('yt','', 'All videos','<path d="M4 6h16M4 12h16M4 18h10"/>',!arg)+(vids?`<div class="side-sub yt-navsub">${vids}</div>`:'');
  }
  return {host:o=>Object.assign(H,o),render,navHtml,leave:()=>{ stopPoll(); if(cur&&cur.dirty) save(); },newVideo:()=>{ go('yt'); setTimeout(()=>{ const t=document.getElementById('ytNewTitle'); if(t) t.focus(); },60); }};
})();
