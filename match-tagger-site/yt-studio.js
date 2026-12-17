/* Into the Half-Space – the slide editor: drag, edit and time the graphics of one slide.
   Click anything on the picture to select it, drag its dots to move it. Change its details on the right.
   Timing: pick a time field's ⌖ button, then click a word in the narration below the picture:
   the element appears when the narrator says that word. Ctrl+Z undoes, Ctrl+Y redoes. */
const YTS=(function(){
  "use strict";
  const W=1920,H=1080;
  const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const COLOURS=['','us','them','green','orange','text','grey'];
  const CNAME={'':'(default)',us:'Our team',them:'Opponent',green:'Green',orange:'Orange',text:'White',grey:'Grey'};
  const WEIGHTS=['Medium','SemiBold','Bold','Black'];
  const round=(v,s)=>Math.round(v/s)*s;
  const num=v=>{ const n=parseFloat(v); return isFinite(n)?n:undefined; };
  const timeVal=v=>{ v=String(v==null?'':v).trim(); if(v==='') return undefined; return /^-?\d+(\.\d+)?$/.test(v)?parseFloat(v):v; };

  // which lists of a graphic hold editable elements, and how to name them
  const LISTS={board:[['players','Player'],['arrows','Arrow'],['zones','Zone'],['ball','Ball'],['notes','Text'],['callouts','Callout'],['lanes','Lanes']],card:[['items','Item']],shot:[['notes','Marking']],split:[['captions','Caption']]};
  function label(list,el){
    if(list==='players') return (el.team==='opponent'||el.team==='them'?'Opponent':'Player')+(el.label?': '+el.label:el.number!=null?' '+el.number:'');
    if(list==='arrows') return (el.type==='run'?'Run':'Pass');
    if(list==='zones') return 'Zone'+(el.label?': '+el.label:'');
    if(list==='ball') return 'Ball'; if(list==='lanes') return 'Half-space lanes';
    if(list==='notes'&&el.kind) return {ring:'Ring',run:'Run',pass:'Pass',label:'Label',zone:'Zone'}[el.kind]+(el.label?': '+el.label:'');
    if(list==='notes'||list==='callouts'||list==='captions') return (list==='callouts'?'Callout: ':'Text: ')+String(el.text||'').slice(0,24);
    if(list==='items') return el.type+(el.text?': '+String(el.text).slice(0,22):el.club?': '+el.club:'');
    return list;
  }

  // property fields per element: [key, label, kind, options]
  const T=[['at','Appears','time'],['until','Disappears','time']];
  const F={
    players:[['team','Team','select',['united','opponent']],['label','Name / position','text'],['number','Shirt number','text'],['above','Name above the dot','bool'],['colour','Colour','colour'],['at','Appears','time'],['ring','Ring at','time'],['ring_until','Ring off at','time'],['ring_colour','Ring colour','colour'],['ghost','Ring where he started','bool'],['fade','Fade at','time'],['until','Disappears','time']],
    arrows:[['type','Kind','select',['pass','run']],['at','Starts','time'],['dur','Draw time (s)','num'],['colour','Colour','colour'],['opacity','Opacity (0 to 1)','num'],['until','Disappears','time']],
    zones:[['label','Label','text'],['label_pos','Label at','select',['top','bottom']],['colour','Colour','colour'],['fill','Fill (0 to 1)','num'],...T],
    ball:[...T],
    notes:[['text','Text','text'],['size','Size','num'],['colour','Colour','colour'],...T],
    callouts:[['text','Text','text'],['size','Size','num'],['colour','Colour','colour'],...T],
    lanes:[['from_x','From (m)','num'],['to_x','To (m)','num'],...T],
    captions:[['text','Text','text'],['size','Size','num'],['colour','Colour','colour'],...T],
    shot:{ring:[['label','Label','text'],['sub','Second line','text'],['colour','Colour','colour'],...T],run:[['at','Starts','time'],['dur','Draw time (s)','num'],['colour','Colour','colour'],['until','Disappears','time']],pass:[['at','Starts','time'],['dur','Draw time (s)','num'],['colour','Colour','colour'],['until','Disappears','time']],label:[['label','Label','text'],['sub','Second line','text'],['colour','Colour','colour'],...T],zone:[['colour','Colour','colour'],['fill','Fill (0 to 1)','num'],...T]},
    items:{
      text:[['text','Text','text'],['size','Size','num'],['weight','Weight','select',WEIGHTS],['colour','Colour','colour'],['align','Align','select',['center','left','right']],...T],
      number:[['value','Number','num'],['decimals','Decimals','num'],['prefix','Before','text'],['suffix','After','text'],['size','Size','num'],['colour','Colour','colour'],['count','Count-up (s)','num'],...T],
      banner:[['text','Text','text'],['size','Text size','num'],['colour','Colour','colour'],['box','Width, height','pair'],...T],
      logo:[['size','Size','num'],...T],
      picture:[['file','Picture','image'],['box','Width, height','pair'],['caption','Caption','text'],['colour','Border colour','colour'],...T],
      photo:[['file','Picture','image'],['name','Name','text'],['sub','Second line','text'],['club','Club code','text'],['height','Height','num'],...T],
      header:[['club','Club code (e.g. MUN)','text'],['text','Text (empty = club name)','text'],['size','Size','num'],...T],
      badge:[['club','Club code','text'],['size','Size','num'],['name','Show club name','bool'],...T],
      form:[['results','Results (W/D/L, oldest first)','text'],['size','Block size','num'],['label','Label','text'],['step','Seconds between blocks','num'],...T],
      box:[['box','Width, height','pair'],['colour','Colour','colour'],...T],
      quote:[['text','Quote','area'],['author','Author','text'],['start','Words light up from','time'],['end','until','time'],['size','Size','num']],
      tiles:[['tiles','Tiles','json'],...T], table:[['header','Header','json'],['rows','Rows','json'],['row_at','When each row appears','json'],['highlight_row','Highlight row (0 = first)','num'],['highlight_at','Highlight at','time'],...T],
      bars:[['bars','Bars','json'],['unit','Pixels per unit','num'],['base_y','Bottom line (px)','num']],
      compare:[['players','Players','json'],['metrics','Metrics','json'],['source','Source','text']],
      names:[['persons','People','json'],['shrink_at','Shrink to a row at','time'],['size','Name size','num'],...T],
      tags:[['tags','Boxes','json'],['size','Text size','num']],
      results:[['results','Results','json'],['row_height','Row height','num'],...T],
      standings:[['rows','Rows','json'],['header','Header','json'],['col_x','Column x positions','json'],['highlight','Highlights','json'],['resort','Re-sort','json'],...T],
      calendar:[['start','First date','text'],['end','Last date','text'],['spans','Spans','json'],['events','Events','json'],['playhead','Playhead','json'],['at','Appears','time']],
      formgrid:[['clubs','Clubs and form','json'],['dim','Dim all but','json'],['at','Appears','time']],
      timeline:[['segments','Segments','json'],['at','Appears','time']],
      week:[['days','Days','json'],['games','Games','json'],['at','Appears','time']],
      managers:[['tiles','Tiles','json'],...T],
      board:[['width','Width','num'],['players','Players','json'],['arrows','Arrows','json'],['zones','Zones','json'],...T],
    },
  };
  const GF={
    board:[['title','Title','text'],['subtitle','Subtitle','text'],['legend','Show the key (team / pass / run)','bool']],
    card:[['backdrop','Moving pitch backdrop','bool',true],['brand_tag','Channel name bottom right','bool',true]],
    shot:[['file','Screenshot','image'],['zoom','Zoom at the end','num'],['capture','Note for yourself','text']],
    split:[['title','Title','text'],['subtitle','Subtitle','text'],['right_at','Right board appears','time']],
    endscreen:[['heading','Heading','text'],['subscribe','Subscribe line','text'],['tagline','Tagline','text'],['slot1_label','Video slot 1','text'],['slot2_label','Video slot 2','text']],
  };

  function create(host){
    const S={gi:0,sel:null,side:'left',t:0,pick:null,drag:null,undo:[],redo:[],showJson:false,playing:false};
    let root=null, cv=null, x=null, player=null;
    const d=()=>host.project(), s=()=>host.slide();
    const gfx=()=>{ const sl=s(); if(!sl.graphics) sl.graphics=[]; return sl.graphics; };
    const G=()=>gfx()[Math.min(S.gi,gfx().length-1)];
    const tlSlide=()=>{ const tl=YTX.timeline(d()); return tl.find(z=>z.slide===s())||null; };
    // the graphic being edited (for a split: one of its two boards)
    const target=()=>{ const g=G(); if(g&&g.kind==='split'&&S.side!=='captions') return g[S.side]||(g[S.side]={kind:'board',players:[]}); return g; };
    const kindOf=g=>g?(g.kind==='split'&&S.side==='captions'?'split':g.kind):'';

    function snap(){ S.undo.push(JSON.stringify(s().graphics||[])); if(S.undo.length>80) S.undo.shift(); S.redo=[]; }
    function changed(full){ host.change(); if(full) render(); else { drawNow(); } }
    function undo(){ if(!S.undo.length) return; S.redo.push(JSON.stringify(s().graphics||[])); s().graphics=JSON.parse(S.undo.pop()); S.sel=null; changed(true); }
    function redo(){ if(!S.redo.length) return; S.undo.push(JSON.stringify(s().graphics||[])); s().graphics=JSON.parse(S.redo.pop()); S.sel=null; changed(true); }

    /* ---------- coordinates ---------- */
    function mapper(){
      const g=G(); if(!g) return null; const sl=tlSlide(), gx=sl&&sl.gfx[S.gi], gt=gx?Math.max(0,S.t-gx.start):S.t, len=gx?gx.end-gx.start:8;
      if(g.kind==='board') return {to:p=>[YTR.PX0+p[0]*YTR.PS,YTR.PY0+p[1]*YTR.PS],from:q=>[(q[0]-YTR.PX0)/YTR.PS,(q[1]-YTR.PY0)/YTR.PS],step:0.5,clampTo:[[-5,110],[-5,73]]};
      if(g.kind==='split'){ if(S.side==='captions') return {to:p=>p,from:q=>q,step:2};
        const x0=S.side==='left'?16:968, k=936/1320; return {to:p=>[x0+(YTR.PX0+p[0]*YTR.PS-300)*k,215+(YTR.PY0+p[1]*YTR.PS-150)*k],from:q=>[(((q[0]-x0)/k+300)-YTR.PX0)/YTR.PS,(((q[1]-215)/k+150)-YTR.PY0)/YTR.PS],step:0.5}; }
      if(g.kind==='shot'){ const v=YTR.shotView(g,gt,len); if(!v) return null; return {to:v.to,from:v.from,step:1}; }
      return {to:p=>p,from:q=>q,step:2};
    }
    // draggable points of an element: [{key, path:[...], xy}] in graphic coordinates
    function points(list,el){
      const out=[]; const add=(key,xy,lab)=>{ if(Array.isArray(xy)&&xy.length===2&&isFinite(xy[0])) out.push({key,xy,lab}); };
      if(list==='items'){ if(el.pos) add('pos',el.pos); else if(el.y!=null&&el.type!=='calendar') add('y',[el.cx||960,el.y]); else if(el.type==='calendar') add('y',[((el.x||[180,1740])[0]+(el.x||[180,1740])[1])/2,el.y||560]); return out; }
      if(list==='notes'&&el.kind){ if(el.kind==='ring'){ add('pos',el.pos); if(el.label) add('label_offset',[el.pos[0]+(el.label_offset||[0,-110])[0],el.pos[1]+(el.label_offset||[0,-110])[1]],'label'); } else if(el.kind==='label') add('pos',el.pos); else { add('from',el.from); add('to',el.to); } return out; }
      if(el.pos) add('pos',el.pos); if(el.from&&Array.isArray(el.from)) add('from',el.from); if(el.to&&Array.isArray(el.to)) add('to',el.to); if(el.point_to) add('point_to',el.point_to);
      (el.moves||[]).forEach((m,i)=>add('move'+i,m.to,'move '+(i+1)));
      return out;
    }
    function allPoints(){
      const g=target(), k=kindOf(G()), out=[]; if(!g) return out;
      for(const [list] of LISTS[k]||[]) (g[list]||[]).forEach((el,i)=>points(list,el).forEach(p=>out.push(Object.assign(p,{list,i}))));
      if(g.kind==='shot'&&g.focus) out.push({list:'@graphic',i:0,key:'focus',xy:g.focus,lab:'zoom'});
      return out;
    }
    function setPoint(el,key,xy){
      if(key==='y'){ el.y=Math.round(xy[1]); if(el.cx!=null) el.cx=Math.round(xy[0]); return; }
      if(key==='label_offset'){ el.label_offset=[Math.round(xy[0]-el.pos[0]),Math.round(xy[1]-el.pos[1])]; return; }
      const m=/^move(\d+)$/.exec(key); if(m){ el.moves[+m[1]].to=xy; return; }
      el[key]=xy;
    }

    /* ---------- drawing ---------- */
    let rq=0;
    function drawNow(){ cancelAnimationFrame(rq); rq=requestAnimationFrame(paintCanvas); }
    function paintCanvas(){
      if(!x) return; const sl=tlSlide(); const g=G();
      if(!g){ x.fillStyle='#0B0E0D'; x.fillRect(0,0,W,H); x.fillStyle='#8A9690'; x.font='600 40px sans-serif'; x.textAlign='center'; x.fillText('Add a graphic to this slide',W/2,H/2); return; }
      const gx=sl&&sl.gfx[S.gi]; const gt=gx?Math.max(0,S.t-gx.start):S.t, len=gx?gx.end-gx.start:8;
      YTR.draw(x,g,gt,len,gx?gx.cue:YTR.cue({}),host.drawOpts());
      if(S.playing) return;
      // handles
      const mp=mapper(); if(!mp) return; const pts=allPoints();
      x.save();
      for(const p of pts){ const on=S.sel&&S.sel.list===p.list&&S.sel.i===p.i; const [px,py]=mp.to(p.xy);
        x.beginPath(); x.arc(px,py,on?13:8,0,Math.PI*2); x.fillStyle=on?'rgba(57,255,136,0.95)':'rgba(255,255,255,0.35)'; x.fill(); x.lineWidth=3; x.strokeStyle='#0B0E0D'; x.stroke();
        if(on&&p.lab){ x.font='700 22px sans-serif'; x.fillStyle='#39FF88'; x.textAlign='left'; x.fillText(p.lab,px+16,py-12); }
        if(on&&/^move/.test(p.key)){ x.setLineDash([6,6]); x.strokeStyle='#39FF88'; x.beginPath(); x.arc(px,py,26,0,Math.PI*2); x.stroke(); x.setLineDash([]); } }
      x.restore();
    }

    /* ---------- html ---------- */
    function tabsHtml(){
      return `<div class="yts-gtabs">${gfx().map((g,i)=>`<button class="yts-gtab${i===S.gi?' on':''}" data-sgi="${i}">${i+1}. ${E({board:'Board',card:'Card',shot:'Screenshot',split:'Two boards',endscreen:'End screen'}[g.kind]||g.kind)}${g.name?` <small>${E(g.name)}</small>`:''}</button>`).join('')}
        <button class="btn sm" data-slib="add">+ Graphic</button>${G()?`<button class="btn sm ghost" data-slib="replace" title="Replace this graphic with a template">Replace…</button><button class="btn sm ghost" data-sgdel title="Remove this graphic from the slide">Remove</button><button class="btn sm ghost" data-stpl title="Save this graphic in My templates">Save as template</button>`:''}</div>`;
    }
    function addHtml(){
      const g=G(); if(!g) return ''; const k=kindOf(g);
      const btn=(list,what,lab)=>`<button class="btn sm" data-sadd="${list}:${what}">+ ${lab}</button>`;
      let h='';
      if(k==='board'||(g.kind==='split'&&S.side!=='captions')) h=btn('players','player','Player')+btn('players','opponent','Opponent')+btn('arrows','pass','Pass')+btn('arrows','run','Run')+btn('zones','zone','Zone')+btn('ball','ball','Ball')+btn('notes','note','Text')+btn('callouts','callout','Callout')+btn('lanes','lanes','Lanes')+
        `<span class="yts-form"><select id="ytsForm">${Object.keys(YTT.FORMATIONS).map(f=>`<option>${E(f)}</option>`).join('')}</select><select id="ytsTeam"><option value="united">Our team</option><option value="opponent">Opponent</option></select><select id="ytsLine">${Object.keys(YTT.LINES).map(l=>`<option${l==='Mid block'?' selected':''}>${E(l)}</option>`).join('')}</select><button class="btn sm" data-sformation>Place team</button></span>`;
      else if(k==='card') h=Object.keys(YTT.ADD.card).map(t=>btn('items',t,t)).join('');
      else if(k==='shot') h=Object.keys(YTT.ADD.shot).map(t=>btn('notes',t,t)).join('');
      else if(k==='split') h=btn('captions','caption','Caption');
      const sides=g.kind==='split'?`<span class="yts-sides">${['left','right','captions'].map(v=>`<button class="btn sm ${S.side===v?'primary':'ghost'}" data-sside="${v}">${{left:'Left board',right:'Right board',captions:'Title and captions'}[v]}</button>`).join('')}</span>`:'';
      return `<div class="yts-add">${sides}${h}</div>`;
    }
    function wordsHtml(){
      const sl=tlSlide(); if(!sl) return '';
      const counts={}; const ws=sl.words.map((w,i)=>{ const k=String(w[0]).toLowerCase().replace(/[^a-z0-9'\-]/g,''); counts[k]=(counts[k]||0)+1; return `<button class="yts-w" data-sword="${i}" data-n="${counts[k]}" title="${w[1].toFixed(1)} s">${E(w[0])}</button>`; }).join(' ');
      return `<div class="yts-words${S.pick?' picking':''}">${S.pick?`<div class="yts-pickbar">Click the word where <b>${E(S.pick.label)}</b> should happen. <button class="yt-link" data-spickx>Cancel</button></div>`:''}${sl.real?'':'<span class="yts-est" title="No voiceover yet: timings are estimated from the script">estimated timing</span> '}${ws||'<span class="hint">No narration on this slide yet. Times are in seconds.</span>'}</div>`;
    }
    function fieldHtml(obj,f,path){
      const [k,lab,kind,opt]=f, v=obj[k], id='ysf_'+path.replace(/[^a-z0-9]/gi,'_')+'_'+k, da=`data-sf="${E(path)}" data-sk="${k}" data-skind="${kind}"`;
      if(kind==='bool') return `<label class="yts-bool"><input type="checkbox" ${da} ${(v==null?!!opt:!!v)?'checked':''}> ${E(lab)}</label>`;
      if(kind==='select') return `<div class="field"><label for="${id}">${E(lab)}</label><select id="${id}" ${da}>${opt.map(o=>`<option${String(v==null?opt[0]:v)===o?' selected':''}>${E(o)}</option>`).join('')}</select></div>`;
      if(kind==='colour'){ const known=COLOURS.includes(v==null?'':String(v)); return `<div class="field"><label for="${id}">${E(lab)}</label><div class="yts-col"><select id="${id}" ${da}>${COLOURS.map(c=>`<option value="${c}"${(v||'')===c?' selected':''}>${CNAME[c]}</option>`).join('')}${known?'':`<option value="${E(v)}" selected>${E(v)}</option>`}<option value="#custom">Other…</option></select><span class="yts-sw" style="background:${E(String(v||'').startsWith('#')?v:'transparent')}"></span></div></div>`; }
      if(kind==='time') return `<div class="field"><label for="${id}">${E(lab)}</label><div class="yts-time"><input id="${id}" ${da} value="${E(v==null?'':v)}" placeholder="seconds or a word"><button class="btn sm ghost" data-spick="${E(path)}|${k}|${E(lab)}" title="Pick a word in the narration">⌖</button></div></div>`;
      if(kind==='num') return `<div class="field"><label for="${id}">${E(lab)}</label><input id="${id}" type="number" step="any" ${da} value="${E(v==null?'':v)}"></div>`;
      if(kind==='pair') return `<div class="field"><label for="${id}">${E(lab)}</label><input id="${id}" ${da} value="${E(Array.isArray(v)?v.join(', '):'')}" placeholder="900, 84"></div>`;
      if(kind==='area') return `<div class="field"><label for="${id}">${E(lab)}</label><textarea id="${id}" rows="3" ${da}>${E(v)}</textarea></div>`;
      if(kind==='json') return `<div class="field"><label for="${id}">${E(lab)} <small class="hint">(list, edit as text)</small></label><textarea id="${id}" rows="${Math.min(10,2+JSON.stringify(v||[]).length/50|0)}" class="yts-json" ${da}>${E(fmt(v))}</textarea></div>`;
      if(kind==='image') return `<div class="field"><label>${E(lab)}</label><div class="yts-img">${v?`<span>${E(v)}</span>`:'<span class="hint">none yet</span>'}<label class="btn sm">Choose…<input type="file" accept="image/*" hidden data-simg="${E(path)}|${k}"></label></div></div>`;
      return `<div class="field"><label for="${id}">${E(lab)}</label><input id="${id}" ${da} value="${E(v==null?'':v)}"></div>`;
    }
    const fmt=v=>{ if(v==null) return ''; if(Array.isArray(v)&&v.every(o=>o&&typeof o==='object'&&!Array.isArray(o))) return '[\n'+v.map(o=>'  '+JSON.stringify(o)).join(',\n')+'\n]'; return JSON.stringify(v,null,1).replace(/\n\s*/g,' ').replace(/\[ /g,'[').replace(/ \]/g,']'); };
    function elementFields(list,el){
      if(list==='items') return F.items[el.type]||[...T];
      if(list==='notes'&&el.kind) return F.shot[el.kind]||T;
      return F[list]||T;
    }
    function movesHtml(el,path){
      if(!el.moves&&!('pos' in el)) return '';
      const ms=el.moves||[];
      return `<div class="yts-moves"><b>Moves</b> <small class="hint">each move starts where the last one ended; drag its dot on the board</small>${ms.map((m,i)=>`<div class="yts-move"><span>${i+1}</span>${fieldHtml(m,['at','At','time'],path+'.moves.'+i)}${fieldHtml(m,['dur','Seconds','num'],path+'.moves.'+i)}<button class="btn sm ghost" data-smovedel="${i}" aria-label="Remove move">✕</button></div>`).join('')}<button class="btn sm" data-smoveadd>+ Move</button></div>`;
    }
    function propsHtml(){
      const g=G(); if(!g) return '<p class="hint">This slide has no graphic yet. Add one from the templates.</p>';
      const tg=target();
      if(S.showJson){ return `<div class="yts-pt"><b>Graphic as text</b><button class="yt-link" data-sjson>Back to the form</button></div><textarea class="yts-json yts-big" id="ytsJson" rows="24">${E(JSON.stringify(g,null,2))}</textarea><div class="yt-acts"><button class="btn sm primary" data-sjsonapply>Apply</button><span class="hint">For anything the form can't do.</span></div>`; }
      if(!S.sel){
        const gk=g.kind==='split'&&S.side!=='captions'?null:g.kind;
        const fields=GF[g.kind]||[];
        const list=(LISTS[kindOf(g)]||[]).flatMap(([l])=>(tg[l]||[]).map((el,i)=>`<button class="yts-el" data-ssel="${l}:${i}">${E(label(l,el))}</button>`)).join('');
        return `<div class="yts-pt"><b>${E({board:'Tactics board',card:'Card',shot:'Screenshot',split:'Two boards',endscreen:'End screen'}[g.kind])}</b><button class="yt-link" data-sjson>Edit as text</button></div>
          ${S.gi>0?fieldHtml(g,['start','Takes over at','time'],'@g'):''}
          ${(gk?fields:[]).map(f=>fieldHtml(g,f,'@g')).join('')}
          ${g.kind==='shot'?'<p class="hint">Drag the "zoom" dot to where the slow zoom should go.</p>':''}
          ${list?`<div class="yts-els"><b>On this graphic</b>${list}</div>`:''}`;
      }
      const {list,i}=S.sel, el=(tg[list]||[])[i]; if(!el){ S.sel=null; return propsHtml(); }
      const path=list+'.'+i;
      return `<div class="yts-pt"><b>${E(label(list,el))}</b><button class="yt-link" data-sdesel>← All</button></div>
        <div class="yt-acts sm"><button class="btn sm" data-sdup>Duplicate</button><button class="btn sm" data-sorder="-1" title="Draw earlier (behind)">↑</button><button class="btn sm" data-sorder="1" title="Draw later (on top)">↓</button><button class="btn sm danger" data-seldel>Delete</button></div>
        ${elementFields(list,el).map(f=>fieldHtml(el,f,path)).join('')}
        ${list==='players'||list==='ball'?movesHtml(el,path):''}
        <details class="yts-raw"><summary>Edit as text</summary><textarea class="yts-json" rows="8" id="ytsElJson">${E(JSON.stringify(el,null,1))}</textarea><button class="btn sm" data-seljson>Apply</button></details>`;
    }
    function html(){
      const sl=tlSlide(), dur=sl?sl.dur:8;
      return `<div class="yts">
        <div class="yts-top">${tabsHtml()}</div>
        ${addHtml()}
        <div class="yts-body"><div class="yts-stage"><canvas width="${W}" height="${H}" class="yts-cv" tabindex="0" aria-label="Graphic editor"></canvas>
          <div class="yts-trans"><button class="btn sm" data-splay>${S.playing?'❚❚':'▶'}</button><input type="range" min="0" max="${dur.toFixed(2)}" step="0.01" value="${Math.min(S.t,dur)}" data-stime aria-label="Time in this slide"><span class="yts-tc">${S.t.toFixed(1)} / ${dur.toFixed(1)} s</span><button class="btn sm ghost" data-sundo title="Undo (Ctrl+Z)">↶</button><button class="btn sm ghost" data-sredo title="Redo (Ctrl+Y)">↷</button></div>
          ${wordsHtml()}</div>
        <aside class="yts-props">${propsHtml()}</aside></div></div>`;
    }

    /* ---------- render & events ---------- */
    async function render(){
      root=host.el(); if(!root) return;
      if(S.gi>=gfx().length) S.gi=Math.max(0,gfx().length-1);
      root.innerHTML=html(); cv=root.querySelector('.yts-cv'); x=cv.getContext('2d');
      await host.assets(s()); drawNow(); bindCanvas();
    }
    function refreshProps(){ const p=root&&root.querySelector('.yts-props'); if(p) p.innerHTML=propsHtml(); }
    function refreshWords(){ const w=root&&root.querySelector('.yts-words'); if(w) w.outerHTML=wordsHtml(); }
    function setTime(t){ const sl=tlSlide(), dur=sl?sl.dur:8; S.t=Math.max(0,Math.min(dur,t)); const r=root&&root.querySelector('[data-stime]'); if(r){ r.max=dur.toFixed(2); r.value=S.t; } const tc=root&&root.querySelector('.yts-tc'); if(tc) tc.textContent=S.t.toFixed(1)+' / '+dur.toFixed(1)+' s'; drawNow(); }
    function selectGraphic(i){ S.gi=i; S.sel=null; S.showJson=false; const sl=tlSlide(); if(sl&&sl.gfx[i]) S.t=Math.min(sl.gfx[i].end-0.05,sl.gfx[i].start+6); render(); }
    function jumpToElement(el){ const sl=tlSlide(); if(!sl) return; const gx=sl.gfx[S.gi]; if(!gx) return; const a=gx.cue.when(el.at,0); if(a<1e8){ const want=gx.start+a+0.9; if(S.t<want) setTime(Math.min(gx.end-0.05,want)); } }

    function bindCanvas(){
      const pos=e=>{ const r=cv.getBoundingClientRect(); return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]; };
      cv.onpointerdown=e=>{
        if(S.playing) return; const mp=mapper(); if(!mp) return; const q=pos(e); let best=null, bd=30*W/cv.getBoundingClientRect().width;
        for(const p of allPoints()){ const [px,py]=mp.to(p.xy), dd=Math.hypot(px-q[0],py-q[1]); const on=S.sel&&S.sel.list===p.list&&S.sel.i===p.i; if(dd<bd+(on?6:0)){ bd=dd; best=p; } }
        if(!best){ if(S.sel){ S.sel=null; refreshProps(); drawNow(); } return; }
        if(best.list!=='@graphic'&&(!S.sel||S.sel.list!==best.list||S.sel.i!==best.i)){ S.sel={list:best.list,i:best.i}; refreshProps(); }
        snap(); S.drag=best; cv.setPointerCapture(e.pointerId); drawNow();
      };
      cv.onpointermove=e=>{ if(!S.drag) return; const mp=mapper(); if(!mp) return; let g=mp.from(pos(e)); g=[round(g[0],mp.step),round(g[1],mp.step)];
        const tg=target(); const el=S.drag.list==='@graphic'?G():tg[S.drag.list][S.drag.i]; setPoint(el,S.drag.key,g); S.drag.xy=g; drawNow(); };
      cv.onpointerup=e=>{ if(!S.drag) return; S.drag=null; host.change(); refreshProps(); try{ cv.releasePointerCapture(e.pointerId); }catch(err){} };
      cv.onkeydown=e=>{ if(!S.sel) return; const mp=mapper(); if(!mp) return; const d1={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]; if(!d1) { if(e.key==='Delete'){ e.preventDefault(); delSel(); } return; }
        e.preventDefault(); const el=target()[S.sel.list][S.sel.i], p=points(S.sel.list,el)[0]; if(!p) return; snap(); const st=mp.step*(e.shiftKey?10:1); setPoint(el,p.key,[p.xy[0]+d1[0]*st,p.xy[1]+d1[1]*st]); changed(); };
    }
    function delSel(){ const tg=target(), l=tg[S.sel.list]; snap(); l.splice(S.sel.i,1); S.sel=null; host.change(); refreshProps(); drawNow(); }
    function getByPath(path){ if(path==='@g') return G(); const tg=target(); return path.split('.').reduce((o,k)=>o==null?o:o[k],tg); }
    function setField(t){
      const o=getByPath(t.dataset.sf); if(!o) return; const k=t.dataset.sk, kind=t.dataset.skind; let v;
      if(kind==='bool') v=t.checked; else if(kind==='num') v=num(t.value); else if(kind==='time') v=timeVal(t.value);
      else if(kind==='pair'){ const p=t.value.split(/[ ,]+/).map(parseFloat).filter(isFinite); v=p.length===2?p:undefined; }
      else if(kind==='json'){ try{ v=t.value.trim()?JSON.parse(t.value):undefined; t.classList.remove('bad'); }catch(err){ t.classList.add('bad'); return; } }
      else if(kind==='colour'){ v=t.value; if(v==='#custom'){ const c=prompt('Colour as a hex code, for example #DA291C'); if(!c||!/^#[0-9a-f]{6}$/i.test(c.trim())){ t.value=o[k]||''; return; } v=c.trim(); } if(v==='') v=undefined; }
      else v=t.value===''&&!['text','label'].includes(k)?undefined:t.value;
      if(v===undefined) delete o[k]; else o[k]=v;
      host.change(); if(t.dataset.sf==='@g'&&k==='start') render(); else { drawNow(); if(kind==='colour') refreshProps(); }
    }
    function addElement(spec){
      const [list,what]=spec.split(':'), tg=target(), k=kindOf(G());
      const el=k==='card'?YTT.ADD.card[what]():k==='shot'?YTT.ADD.shot[what]():list==='captions'?{text:'CAPTION',pos:[960,960],at:0.5}:YTT.ADD.board[what]();
      // new elements appear at the current moment of the preview
      const sl=tlSlide(), gx=sl&&sl.gfx[S.gi]; if(gx&&'at' in el) el.at=+(Math.max(0,S.t-gx.start)).toFixed(1);
      if(k==='shot'&&YTR.assets.images[G().file]){ const im=YTR.assets.images[G().file]; const c=[im.width/2,im.height/2]; for(const key of ['pos','from','to']) if(el[key]) el[key]=key==='to'?[c[0]-200,c[1]+120]:key==='from'?[c[0]+100,c[1]-40]:c; }
      snap(); (tg[list]=tg[list]||[]).push(el); S.sel={list,i:tg[list].length-1}; host.change(); refreshProps(); drawNow();
    }
    function onClick(e){
      if(!root||!root.contains(e.target)) return; const b=e.target.closest('button,[data-sword]'); if(!b) return;
      const D=b.dataset;
      if(D.sgi!=null) return selectGraphic(+D.sgi);
      if(D.slib) return host.library(D.slib,S.gi,g=>{ snap(); const gs=gfx(); if(D.slib==='replace'&&gs[S.gi]){ const st=gs[S.gi].start; gs[S.gi]=g; if(st!=null&&S.gi>0) g.start=st; } else { if(gs.length){ const sl=tlSlide(), prev=sl&&sl.gfx.length?sl.gfx[sl.gfx.length-1].start:0; g.start=g.start||+Math.max(prev+1,S.t).toFixed(1); } gs.push(g); S.gi=gs.length-1; } S.sel=null; host.change(); const sl2=tlSlide(); if(sl2&&sl2.gfx[S.gi]) S.t=Math.min(sl2.gfx[S.gi].end-0.05,sl2.gfx[S.gi].start+4); render(); });
      if(D.sgdel!=null){ if(!confirm('Remove this graphic from the slide?')) return; snap(); gfx().splice(S.gi,1); S.gi=Math.max(0,S.gi-1); S.sel=null; host.change(); return render(); }
      if(D.stpl!=null) return host.saveTemplate(JSON.parse(JSON.stringify(G())));
      if(D.sadd) return addElement(D.sadd);
      if(D.sside){ S.side=D.sside; S.sel=null; return render(); }
      if(D.sformation!=null){ const f=root.querySelector('#ytsForm').value, tm=root.querySelector('#ytsTeam').value, ln=root.querySelector('#ytsLine').value, tg=target();
        snap(); tg.players=(tg.players||[]).filter(p=>(p.team||'united')!==tm); const sl=tlSlide(), gx=sl&&sl.gfx[S.gi], at0=gx?Math.max(0,S.t-gx.start):0;
        YTT.formation(f,tm,ln).forEach(p=>{ p.at=+(at0+p.at).toFixed(2); tg.players.push(p); }); host.change(); S.sel=null; refreshProps(); return drawNow(); }
      if(D.ssel){ const [l,i]=D.ssel.split(':'); S.sel={list:l,i:+i}; refreshProps(); jumpToElement(target()[l][+i]); return drawNow(); }
      if(D.sdesel!=null){ S.sel=null; refreshProps(); return drawNow(); }
      if(D.seldel!=null) return delSel();
      if(D.sdup!=null){ const tg=target(), l=tg[S.sel.list], c=JSON.parse(JSON.stringify(l[S.sel.i])); snap(); for(const k of ['pos','from','to']) if(Array.isArray(c[k])) c[k]=[c[k][0]+(G().kind==='card'?40:3),c[k][1]+(G().kind==='card'?40:3)]; l.splice(S.sel.i+1,0,c); S.sel.i++; host.change(); refreshProps(); return drawNow(); }
      if(D.sorder){ const l=target()[S.sel.list], i=S.sel.i, j=i+ +D.sorder; if(j<0||j>=l.length) return; snap(); [l[i],l[j]]=[l[j],l[i]]; S.sel.i=j; host.change(); refreshProps(); return drawNow(); }
      if(D.smoveadd!=null){ const el=target()[S.sel.list][S.sel.i]; snap(); el.moves=el.moves||[]; const last=el.moves.length?el.moves[el.moves.length-1].to:el.pos; const sl=tlSlide(), gx=sl&&sl.gfx[S.gi]; el.moves.push({at:+(gx?Math.max(0,S.t-gx.start)+0.5:1).toFixed(1),to:[last[0]+6,last[1]],dur:1}); host.change(); refreshProps(); return drawNow(); }
      if(D.smovedel!=null){ const el=target()[S.sel.list][S.sel.i]; snap(); el.moves.splice(+D.smovedel,1); if(!el.moves.length) delete el.moves; host.change(); refreshProps(); return drawNow(); }
      if(D.spick){ const [path,k,lab]=D.spick.split('|'); S.pick={path,k,label:lab}; return refreshWords(); }
      if(D.spickx!=null){ S.pick=null; return refreshWords(); }
      if(D.sword!=null){ const sl=tlSlide(), w=sl.words[+D.sword];
        if(S.pick){ const o=getByPath(S.pick.path); if(o){ snap(); const word=String(w[0]).replace(/[.,!?;:"\u201C\u201D]+$/,'').replace(/^["\u201C]/,''); const n=+D.n; o[S.pick.k]=n>1?word+' #'+n:word; host.change(); }
          S.pick=null; refreshWords(); refreshProps(); setTime(w[1]+0.6); return; }
        return setTime(w[1]); }
      if(D.splay!=null) return togglePlay();
      if(D.sundo!=null) return undo(); if(D.sredo!=null) return redo();
      if(D.sjson!=null){ S.showJson=!S.showJson; return refreshProps(); }
      if(D.sjsonapply!=null){ try{ const g=JSON.parse(root.querySelector('#ytsJson').value); snap(); gfx()[S.gi]=g; S.showJson=false; host.change(); render(); }catch(err){ alert('That text has a mistake: '+err.message); } return; }
      if(D.seljson!=null){ try{ const el=JSON.parse(root.querySelector('#ytsElJson').value); snap(); target()[S.sel.list][S.sel.i]=el; host.change(); refreshProps(); drawNow(); }catch(err){ alert('That text has a mistake: '+err.message); } return; }
    }
    function togglePlay(){
      const sl=tlSlide(); if(!sl) return;
      if(!player) player=YTX.player({getContext:()=>x,width:W,height:H},()=>YTX.timeline(d()),host.load,host.drawOpts);
      if(S.playing){ player.pause(); S.playing=false; render(); return; }
      S.playing=true; const b=root.querySelector('[data-splay]'); if(b) b.textContent='❚❚';
      player.onTime=(T)=>{ const lt=T-sl.t0; if(lt>=sl.dur-0.02&&S.playing){ player.pause(); S.playing=false; S.t=sl.dur-0.02; render(); return; } S.t=Math.max(0,lt); const r=root.querySelector('[data-stime]'); if(r) r.value=S.t; const tc=root.querySelector('.yts-tc'); if(tc) tc.textContent=S.t.toFixed(1)+' / '+sl.dur.toFixed(1)+' s';
        const gi=sl.gfx.reduce((a,g,i)=>lt>=g.start?i:a,0); if(gi!==S.gi){ S.gi=gi; const tabs=root.querySelectorAll('.yts-gtab'); tabs.forEach((t,i)=>t.classList.toggle('on',i===gi)); } };
      player.seek(sl.t0+(S.t>=sl.dur-0.1?0:S.t)); player.play();
    }
    function onInput(e){ if(!root||!root.contains(e.target)) return; const t=e.target;
      if(t.matches('[data-stime]')){ setTime(+t.value); const sl=tlSlide(); if(sl){ const gi=sl.gfx.reduce((a,g,i)=>S.t>=g.start?i:a,0); if(gi!==S.gi){ S.gi=gi; S.sel=null; render(); } } return; }
      if(t.dataset.sf&&t.dataset.skind!=='colour'&&t.dataset.skind!=='bool'&&t.dataset.skind!=='select'){ if(!t._snapped){ snap(); t._snapped=true; } setField(t); } }
    async function onChange(e){ if(!root||!root.contains(e.target)) return; const t=e.target;
      if(t.dataset.sf&&['colour','bool','select'].includes(t.dataset.skind)){ snap(); setField(t); return; }
      if(t.dataset.sf) t._snapped=false;
      if(t.dataset.simg&&t.files[0]){ const [path,k]=t.dataset.simg.split('|'); const p=await host.saveImage(t.files[0]); const o=getByPath(path); if(o){ snap(); o[k]=p; host.change(); await host.assets(s()); render(); } } }
    function onKey(e){ if(!root||!root.isConnected) return; const tag=(e.target.tagName||'').toLowerCase(); if(tag==='input'||tag==='textarea'||tag==='select') return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){ e.preventDefault(); e.shiftKey?redo():undo(); } else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){ e.preventDefault(); redo(); }
      else if(e.key===' '&&root.contains(document.activeElement)){ e.preventDefault(); togglePlay(); } }
    document.addEventListener('click',onClick); document.addEventListener('input',onInput); document.addEventListener('change',onChange); document.addEventListener('keydown',onKey);
    return {render,destroy(){ if(player) player.stop(); document.removeEventListener('click',onClick); document.removeEventListener('input',onInput); document.removeEventListener('change',onChange); document.removeEventListener('keydown',onKey); root=null; },
      reset(){ S.gi=0; S.sel=null; S.t=0; S.undo=[]; S.redo=[]; S.pick=null; S.showJson=false; S.side='left'; if(player){ player.stop(); } S.playing=false; const sl=tlSlide(); if(sl&&sl.gfx[0]) S.t=Math.min(sl.gfx[0].end-0.05,6); },
      get playing(){ return S.playing; }};
  }
  return {create};
})();
