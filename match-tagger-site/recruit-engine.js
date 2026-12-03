/* Match Tagger: recruitment engine.
   1. Reads SciSports "Match Analysis — Player Version" PDFs (one team's players per file).
   2. Turns many of those reports into a benchmark: per-90 and rate metrics per player,
      compared with players in the same position group of the same competition and season.
   Pure functions only: no DOM, so the maths can be tested on its own. */
var RECRUIT=(function(){
'use strict';

/* ---------------- small helpers ---------------- */
const fold=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const slug=s=>fold(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function fnv(s,seed){ let h=seed>>>0; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h; }
const hashId=s=>fnv(s,2166136261).toString(36)+fnv(s,374761393).toString(36);
/* "RSC Anderlecht WU16" → competition "WU16", club "RSC Anderlecht" */
const AGE_RE=/\b(W?U\s?\d{1,2})\b/i;
const compOf=team=>{ const m=String(team||'').match(AGE_RE); return m?m[1].replace(/\s/g,'').toUpperCase():'Other'; };
const clubOf=team=>String(team||'').replace(/\b(W?U\s?\d{1,2})\b/ig,'').replace(/\s+/g,' ').trim()||String(team||'');
const seasonOf=ymd=>{ const m=/^(\d{4})-(\d{2})/.exec(ymd||''); if(!m) return ''; const y=+m[1], mo=+m[2], s=mo>=7?y:y-1; return s+'-'+String((s+1)%100).padStart(2,'0'); };
const playerKey=(name,team)=>'p'+hashId(fold(name)+'|'+fold(clubOf(team)));

/* ---------------- positions ----------------
   Benchmarks are only fair within a role: a winger's numbers mean nothing next to a centre back's. */
const GROUPS=['GK','CB','FB','DM','CM','AM','W','CF'];
const GROUP_NAME={GK:'Goalkeeper',CB:'Centre back',FB:'Full back',DM:'Defensive midfielder',CM:'Centre midfielder',AM:'Attacking midfielder',W:'Winger',CF:'Centre forward'};
const GROUP_PLURAL={GK:'goalkeepers',CB:'centre backs',FB:'full backs',DM:'defensive midfielders',CM:'centre midfielders',AM:'attacking midfielders',W:'wingers',CF:'centre forwards'};
const FAMILY={GK:'GK',CB:'DEF',FB:'DEF',DM:'MID',CM:'MID',AM:'MID',W:'ATT',CF:'ATT'};
const FAMILY_PLURAL={GK:'goalkeepers',DEF:'defenders',MID:'midfielders',ATT:'attackers',ALL:'outfield players'};
function posGroup(label){
  const p=fold(label);
  if(/goal ?keeper|keeper|^gk$/.test(p)) return 'GK';
  if(/(centre|center|central) ?back|centre-back|central defender|^cb$/.test(p)) return 'CB';
  if(/wing ?-?back|full ?-?back|(right|left) back|^(rb|lb|rwb|lwb)$/.test(p)) return 'FB';
  if(/defensive midfield|holding/.test(p)) return 'DM';
  if(/attacking midfield|number ?10|^am$/.test(p)) return 'AM';
  if(/(right|left) (wing|winger|midfield|midfielder)|winger|^(rw|lw|rm|lm)$/.test(p)) return 'W';
  if(/forward|striker|^(cf|st)$/.test(p)) return 'CF';
  if(/midfield/.test(p)) return 'CM';
  if(/back|defen/.test(p)) return 'CB';
  return 'CM';
}

/* ---------------- 1. reading a report ---------------- */
// label in the PDF → stat key. pct: the value is "n (xx.x%)" = attempts and success rate.
const FIELDS=[
  ['min','Minutes Played'],['act','Total Actions'],
  ['pas','Total Passes',1],['dir','Direct Passes',1],['sw','Switch Passes',1],
  ['shp','Short Passes \\(<10 ?m\\)',1],['mdp','Med\\. Passes \\(10-34 ?m\\)',1],['lgp','Long Passes \\(>34 ?m\\)',1],
  ['hz','Passes to Hot Zone',1],['az','Passes to Assist Zone',1],['f3','Passes to Final 3rd',1],['dc','Deep Completions',1],
  ['sh','(?<!Total )Shots(?! on)'],['sot','Shots on Target'],['cr','Crosses',1],
  ['kp','(?<!Pre-)Key Passes'],['pkp','Pre-Key Passes'],['dr','(?<!Forward )Dribbles'],['fdr','Forward Dribbles'],
  ['boxr','Box Receptions'],['f3r','Final 3rd Receptions'],['xg','xG(?:oals)?'],
  ['rec','Recoveries'],['clr','Clearances'],['int','Interceptions'],['blk','Blocks'],['tk','Tackles',1],['aer','Aerials',1],
  ['sav','Keeper Saves'],['xsav','Expected Saves'],['conc','Conceded Goals'],['clm','Keeper Claims'],['gkick','Goalkicks']
];
const NUM='(-?\\d+(?:[.,]\\d+)?)';
const FIELD_RE=FIELDS.map(([k,l,p])=>[k,new RegExp('(?:^|\\s)'+l+'\\s+'+NUM+(p?'\\s*\\(\\s*'+NUM+'\\s*%\\s*\\)':''),'')]);
const toN=s=>s==null?null:parseFloat(String(s).replace(',','.'));

/* text of one page, line by line, from pdf.js text items */
function pageLines(items){
  const rows=[];
  items.forEach(it=>{ const s=(it.str||'').replace(/\s+/g,' '); if(!s.trim()) return; const x=it.transform[4], y=it.transform[5];
    let r=rows.find(r=>Math.abs(r.y-y)<2.5); if(!r){ r={y,its:[]}; rows.push(r); } r.its.push({x,s}); });
  rows.sort((a,b)=>b.y-a.y);
  return rows.map(r=>r.its.sort((a,b)=>a.x-b.x).map(i=>i.s.trim()).join(' ').replace(/\s+/g,' ').trim());
}
function parseStats(text){
  const s={};
  FIELD_RE.forEach(([k,re])=>{ const m=text.match(re); if(m){ s[k]=toN(m[1]); if(m[2]!=null) s[k+'P']=toN(m[2]); } });
  const od=text.match(/Offensive\s*\/\s*Defensive\s+(\d+)\s*\/\s*(\d+)/); if(od){ s.off=+od[1]; s.def=+od[2]; }
  const ga=text.match(/Goals\s*\/\s*Assists\s+(\d+)\s*\/\s*(\d+)/); if(ga){ s.g=+ga[1]; s.a=+ga[2]; }
  return s;
}
function parseHeader(text){
  // "Player Performance (RSC Anderlecht WU16): Lola Dendooven (Centre midfield) 2026-11-28"
  const m=text.match(/Player Performance \((.+?)\)\s*:\s*(.+?)\s*\(([^()]{2,40})\)\s*(\d{4}-\d{2}-\d{2})?/);
  return m?{team:m[1].trim(),name:m[2].trim(),pos:m[3].trim(),date:m[4]||''}:null;
}
function parseCover(text){
  const r={};
  const d=text.match(/(\d{4}-\d{2}-\d{2})/); if(d) r.date=d[1];
  const t=text.match(/Match Report\s*[-–]\s*(.+?)(?:\n|$)/); if(t) r.team=t[1].trim();
  const sc=[...text.matchAll(/^(.+?)\s*:\s*(\d+)\s*$/gm)].filter(m=>!/^©|Match Report/.test(m[1]));
  if(sc.length>=2){ r.home=sc[0][1].trim(); r.hg=+sc[0][2]; r.away=sc[1][1].trim(); r.ag=+sc[1][2]; }
  return r;
}

/* the "Action Distribution" pitch: dots = where the player's actions started.
   Each dot is turned into x (0 left … 99 right touchline) and y (0 own goal … 99 opponent goal). */
function mapDots(img){
  if(!img||!img.data||!img.width) return null;
  const W=img.width, H=img.height, ch=img.data.length/(W*H)|0, d=img.data; if(ch<3) return null;
  const px=i=>{ const o=i*ch; return [d[o],d[o+1],d[o+2],ch===4?d[o+3]:255]; };
  const mask=new Uint8Array(W*H); let x0=W,x1=0,y0=H,y1=0, any=0;
  for(let i=0;i<W*H;i++){ const [r,g,b,a]=px(i); if(a<120) continue;
    if(r>200&&g>40&&g<125&&b<95){ mask[i]=1; any++; }
    else if(Math.abs(r-108)<14&&Math.abs(g-122)<14&&Math.abs(b-145)<14){ const x=i%W, y=(i/W)|0; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } }
  if(x1-x0<W*.5||y1-y0<H*.5){ x0=W*36/540; x1=W*503/540; y0=H*49/830; y1=H*780/830; }   // pitch lines not found: SciSports layout
  if(!any) return [];
  const unit=221*(W/540)*(H/830), out=[], seen=new Uint8Array(W*H), st=new Int32Array(W*H);
  for(let i=0;i<W*H;i++){ if(!mask[i]||seen[i]) continue;
    let n=0, sx=0, sy=0, top=0; st[top++]=i; seen[i]=1;
    while(top){ const j=st[--top], x=j%W, y=(j/W)|0; n++; sx+=x; sy+=y;
      if(x>0&&mask[j-1]&&!seen[j-1]){ seen[j-1]=1; st[top++]=j-1; } if(x<W-1&&mask[j+1]&&!seen[j+1]){ seen[j+1]=1; st[top++]=j+1; }
      if(y>0&&mask[j-W]&&!seen[j-W]){ seen[j-W]=1; st[top++]=j-W; } if(y<H-1&&mask[j+W]&&!seen[j+W]){ seen[j+W]=1; st[top++]=j+W; } }
    if(n<unit*.35) continue;   // anti-aliasing specks, legend marks
    const cx=sx/n, cy=sy/n, cl=v=>Math.max(0,Math.min(99,Math.round(v)));
    out.push(cl((cx-x0)/(x1-x0)*99), cl((y1-cy)/(y1-y0)*99), Math.max(1,Math.round(n/unit))); }
  return out;
}

/* pdfjs: the pdf.js library. buf: ArrayBuffer of the PDF. Returns a report object or throws. */
async function parsePdf(pdfjs,buf,fileName,opts){
  opts=opts||{};
  const doc=await pdfjs.getDocument({data:new Uint8Array(buf),isOffscreenCanvasSupported:false,isEvalSupported:false,disableFontFace:true}).promise;
  try{
    const pages=[];
    for(let i=1;i<=doc.numPages;i++){ const pg=await doc.getPage(i); const tc=await pg.getTextContent(); pages.push({pg,lines:pageLines(tc.items)}); }
    const cover=parseCover(pages[0].lines.join('\n'));
    const players=[], warn=[];
    for(const {pg,lines} of pages){
      const text=lines.join('\n'), flat=lines.join(' ');
      if(!/Player Performance/.test(flat)) continue;
      const h=parseHeader(flat); if(!h){ warn.push('A player page could not be read.'); continue; }
      const s=parseStats(text);
      if(s.min==null){ warn.push(h.name+': no minutes found.'); continue; }
      const gk=posGroup(h.pos)==='GK'||s.sav!=null;
      if(!gk) ['sav','xsav','conc','clm','gkick'].forEach(k=>delete s[k]);
      let map=null;
      if(opts.maps!==false){ try{ map=await actionMap(pdfjs,pg); }catch(e){ map=null; } }
      players.push({n:h.name,pos:h.pos,gk,s,map,team:h.team,date:h.date});
      if(!cover.team) cover.team=h.team; if(!cover.date&&h.date) cover.date=h.date;
    }
    if(!players.length) throw new Error('No player pages found. Is this a SciSports player report?');
    const team=cover.team||players[0].team, date=cover.date||players[0].date||'';
    const home=cover.home||'', away=cover.away||'';
    const side=fold(team)===fold(home)?'home':fold(team)===fold(away)?'away':(/_home\b/i.test(fileName||'')?'home':/_away\b/i.test(fileName||'')?'away':'');
    const opp=side==='home'?away:side==='away'?home:'';
    const id='r'+date.replace(/-/g,'')+'-'+slug(team).slice(0,48)+'-'+hashId(fold(home)+'|'+fold(away)).slice(0,5);
    return {v:1,src:'scisports',id,file:fileName||'',date,season:seasonOf(date),comp:compOf(team),
      home,away,hg:cover.hg==null?null:cover.hg,ag:cover.ag==null?null:cover.ag,team,opp,side,
      players:players.map(p=>({n:p.n,pos:p.pos,gk:p.gk||undefined,s:p.s,map:p.map||undefined})),warn};
  } finally { try{ doc.destroy(); }catch(e){} }
}
/* first portrait pitch image painted on the page = Action Distribution */
async function actionMap(pdfjs,pg){
  const ops=await pg.getOperatorList(), O=pdfjs.OPS;
  for(let i=0;i<ops.fnArray.length;i++){
    if(ops.fnArray[i]!==O.paintImageXObject) continue;
    const name=ops.argsArray[i][0];
    const img=await new Promise(res=>{ const store=String(name).startsWith('g_')?pg.commonObjs:pg.objs; try{ store.get(name,res); }catch(e){ try{ res(store.get(name)); }catch(e2){ res(null); } } setTimeout(()=>res(null),4000); });
    if(!img||!img.width||!img.data) continue;
    const ar=img.width/img.height; if(img.width<250||ar<.55||ar>.75) continue;
    return mapDots(img);
  }
  return null;
}

/* ---------------- 2. the benchmark ---------------- */
/* Every metric is num/den, so all of them can be pooled the same way:
   per-90 metrics: num = count, den = minutes/90. Rates: num = successes, den = attempts.
   Summing over matches first (then dividing) is fairer than averaging match percentages:
   a 3-pass match does not weigh as much as a 40-pass match. */
const succ=(s,k)=>s[k]==null?0:(s[k]*(s[k+'P']==null?100:s[k+'P'])/100);
// cats: output, shoot, create, prog, pass, def, inv, gk
const METRICS=[
  {id:'g90',l:'Goals',u:'p90',c:'output',f:s=>s.g},
  {id:'a90',l:'Assists',u:'p90',c:'output',f:s=>s.a},
  {id:'ga90',l:'Goals + assists',u:'p90',c:'output',f:s=>(s.g||0)+(s.a||0)},
  {id:'xg90',l:'xG',u:'p90',c:'shoot',f:s=>s.xg,dp:2},
  {id:'sh90',l:'Shots',u:'p90',c:'shoot',f:s=>s.sh},
  {id:'sot90',l:'Shots on target',u:'p90',c:'shoot',f:s=>s.sot},
  {id:'shacc',l:'Shots on target %',u:'pct',c:'shoot',f:s=>s.sot,d:s=>s.sh,k:5},
  {id:'xgps',l:'xG per shot',u:'ratio',c:'shoot',f:s=>s.xg,d:s=>s.sh,k:5,dp:2},
  {id:'gmx90',l:'Goals minus xG',u:'p90',c:'shoot',f:s=>(s.g||0)-(s.xg||0),dp:2,signed:1},
  {id:'boxr90',l:'Box receptions',u:'p90',c:'shoot',f:s=>s.boxr},
  {id:'kp90',l:'Key passes',u:'p90',c:'create',f:s=>s.kp},
  {id:'pkp90',l:'Pre-key passes',u:'p90',c:'create',f:s=>s.pkp},
  {id:'cr90',l:'Crosses',u:'p90',c:'create',f:s=>s.cr},
  {id:'cracc',l:'Cross accuracy',u:'pct',c:'create',f:s=>succ(s,'cr'),d:s=>s.cr,k:5},
  {id:'az90',l:'Passes into assist zone',u:'p90',c:'create',f:s=>succ(s,'az'),note:'completed'},
  {id:'hz90',l:'Passes into hot zone',u:'p90',c:'create',f:s=>succ(s,'hz'),note:'completed'},
  {id:'dc90',l:'Deep completions',u:'p90',c:'create',f:s=>succ(s,'dc')},
  {id:'f390',l:'Passes into final third',u:'p90',c:'prog',f:s=>succ(s,'f3'),note:'completed'},
  {id:'dir90',l:'Direct passes',u:'p90',c:'prog',f:s=>succ(s,'dir'),note:'completed'},
  {id:'lg90',l:'Long passes',u:'p90',c:'prog',f:s=>succ(s,'lgp'),note:'completed, >34 m'},
  {id:'sw90',l:'Switches of play',u:'p90',c:'prog',f:s=>succ(s,'sw'),note:'completed'},
  {id:'dr90',l:'Dribbles',u:'p90',c:'prog',f:s=>s.dr},
  {id:'fdr90',l:'Forward dribbles',u:'p90',c:'prog',f:s=>s.fdr},
  {id:'f3r90',l:'Final-third receptions',u:'p90',c:'prog',f:s=>s.f3r},
  {id:'pas90',l:'Passes',u:'p90',c:'pass',f:s=>s.pas},
  {id:'pasacc',l:'Pass accuracy',u:'pct',c:'pass',f:s=>succ(s,'pas'),d:s=>s.pas,k:20},
  {id:'diracc',l:'Direct pass accuracy',u:'pct',c:'pass',f:s=>succ(s,'dir'),d:s=>s.dir,k:15},
  {id:'mdacc',l:'Medium pass accuracy',u:'pct',c:'pass',f:s=>succ(s,'mdp'),d:s=>s.mdp,k:15,note:'10–34 m'},
  {id:'lgacc',l:'Long pass accuracy',u:'pct',c:'pass',f:s=>succ(s,'lgp'),d:s=>s.lgp,k:8,note:'>34 m'},
  {id:'def90',l:'Defensive actions',u:'p90',c:'def',f:s=>s.def,padj:1},
  {id:'rec90',l:'Recoveries',u:'p90',c:'def',f:s=>s.rec,padj:1},
  {id:'int90',l:'Interceptions',u:'p90',c:'def',f:s=>s.int,padj:1},
  {id:'tkw90',l:'Tackles won',u:'p90',c:'def',f:s=>succ(s,'tk'),padj:1},
  {id:'tkacc',l:'Tackle success',u:'pct',c:'def',f:s=>succ(s,'tk'),d:s=>s.tk,k:5},
  {id:'aerw90',l:'Aerials won',u:'p90',c:'def',f:s=>succ(s,'aer')},
  {id:'aeracc',l:'Aerial win %',u:'pct',c:'def',f:s=>succ(s,'aer'),d:s=>s.aer,k:5},
  {id:'blk90',l:'Blocks',u:'p90',c:'def',f:s=>s.blk,padj:1},
  {id:'clr90',l:'Clearances',u:'p90',c:'def',f:s=>s.clr,padj:1},
  {id:'act90',l:'Actions',u:'p90',c:'inv',f:s=>s.act},
  {id:'off90',l:'Offensive actions',u:'p90',c:'inv',f:s=>s.off},
  {id:'ft',l:'Actions in final third',u:'pct',c:'inv',f:s=>s._ft,d:s=>s._mapn,k:20,note:'share of all actions, from the action map'},
  {id:'sav90',l:'Saves',u:'p90',c:'gk',f:s=>s.sav,gk:1},
  {id:'savpct',l:'Save %',u:'pct',c:'gk',f:s=>s.sav,d:s=>(s.sav||0)+(s.conc||0),k:8,gk:1},
  {id:'sax90',l:'Saves above expected',u:'p90',c:'gk',f:s=>(s.sav||0)-(s.xsav||0),dp:2,signed:1,gk:1},
  {id:'conc90',l:'Goals conceded',u:'p90',c:'gk',f:s=>s.conc,low:1,gk:1},
  {id:'clm90',l:'Claims',u:'p90',c:'gk',f:s=>s.clm,gk:1}
];
const MET={}; METRICS.forEach(m=>{ MET[m.id]=m; });
const CATS=[['output','Output'],['shoot','Shooting'],['create','Creating'],['prog','Progressing'],['pass','Passing'],['def','Defending'],['inv','Involvement'],['gk','Goalkeeping']];
const CAT_NAME=Object.fromEntries(CATS);
/* the 12 numbers that describe each role best: used for the pizza, the profile score and "similar players" */
const TEMPLATES={
  CF:['g90','xg90','sh90','shacc','xgps','boxr90','a90','kp90','f3r90','dr90','pasacc','rec90'],
  W:['ga90','xg90','sh90','kp90','cr90','az90','dr90','fdr90','f3r90','dc90','pasacc','rec90'],
  AM:['ga90','xg90','sh90','kp90','pkp90','hz90','dc90','f390','dr90','f3r90','pasacc','rec90'],
  CM:['pas90','pasacc','dir90','f390','lg90','kp90','pkp90','dr90','rec90','int90','tkw90','def90'],
  DM:['pas90','pasacc','diracc','f390','lg90','sw90','rec90','int90','tkw90','tkacc','aerw90','blk90'],
  FB:['pasacc','f390','cr90','az90','kp90','dr90','fdr90','rec90','int90','tkw90','tkacc','aeracc'],
  CB:['pas90','pasacc','lgacc','f390','dir90','rec90','int90','tkw90','tkacc','aerw90','aeracc','clr90'],
  GK:['savpct','sax90','sav90','conc90','clm90','pasacc','pas90','lgacc','lg90','rec90']
};
const OUTFIELD_ALL=['ga90','xg90','kp90','f390','dr90','pasacc','rec90','def90'];

/* ---------- which rows count ---------- */
function rowsIn(reports,ctx){
  const out=[];
  reports.forEach(r=>{
    const comp=(ctx.compOf&&ctx.compOf(r))||r.comp;
    if(ctx.comp&&ctx.comp!=='all'&&comp!==ctx.comp) return;
    if(ctx.season&&ctx.season!=='all'&&r.season!==ctx.season) return;
    r.players.forEach(p=>{ if(!p.s||!(p.s.min>0)) return; out.push({r,p,comp}); });
  });
  return out;
}
/* possession, when both teams of a match were uploaded: share of the passes */
function possession(reports){
  const by={}, out={};
  reports.forEach(r=>{ const k=r.date+'|'+fold(r.home)+'|'+fold(r.away); (by[k]=by[k]||[]).push(r); });
  Object.values(by).forEach(list=>{ if(list.length<2) return;
    const tot=r=>r.players.reduce((t,p)=>t+((p.s&&p.s.pas)||0),0);
    const a=list.find(r=>r.side==='home'), b=list.find(r=>r.side==='away'); if(!a||!b) return;
    const ta=tot(a), tb=tot(b); if(ta+tb<50) return;
    out[a.id]=ta/(ta+tb); out[b.id]=tb/(ta+tb); });
  return out;
}
/* defensive numbers grow when your team has less of the ball: scale them to a 50/50 match.
   A team with 70% of the ball gets x1.76, one with 30% x0.24 (sigmoid used in public analytics). */
const padjFactor=poss=>poss==null?1:2/(1+Math.exp(-0.1*(poss*100-50)));   // poss = own team's share of the ball

/* team totals per report: for "share of the team" numbers */
function teamTotals(r){ const t={}; r.players.forEach(p=>{ Object.entries(p.s||{}).forEach(([k,v])=>{ if(typeof v==='number'&&!/P$/.test(k)) t[k]=(t[k]||0)+v; }); }); return t; }

/* add up a player's matches */
function aggregate(rows,opts){
  opts=opts||{}; const poss=opts.poss||{}, padj=!!opts.padj;
  const by=new Map();
  rows.forEach(({r,p,comp})=>{
    const key=playerKey(p.n,r.team), grp=posGroup(p.pos);
    let a=by.get(key);
    if(!a){ a={key,name:p.n,teams:{},clubs:{},comps:{},grpMin:{},posMin:{},s:{},sAdj:{},log:[],maps:[],share:{xg:[0,0],sh:[0,0],kp:[0,0],pas:[0,0],def:[0,0]},gk:false}; by.set(key,a); }
    const s=p.s, m=s.min;
    a.teams[r.team]=(a.teams[r.team]||0)+m; a.clubs[clubOf(r.team)]=1; a.comps[comp]=(a.comps[comp]||0)+m;
    a.grpMin[grp]=(a.grpMin[grp]||0)+m; a.posMin[p.pos]=(a.posMin[p.pos]||0)+m; if(p.gk) a.gk=true;
    const f=padj?padjFactor(poss[r.id]):1;
    Object.entries(s).forEach(([k,v])=>{ if(typeof v!=='number'||/P$/.test(k)) return;
      if(s[k+'P']!=null){ a.s[k+'S']=(a.s[k+'S']||0)+v*s[k+'P']/100; }
      a.s[k]=(a.s[k]||0)+v; });
    // defensive counts, possession-adjusted copy
    ['def','rec','int','blk','clr'].forEach(k=>{ if(s[k]!=null) a.sAdj[k]=(a.sAdj[k]||0)+s[k]*f; });
    if(s.tk!=null) a.sAdj.tkS=(a.sAdj.tkS||0)+succ(s,'tk')*f;
    if(p.map&&p.map.length){ let n=0, ft=0; for(let i=0;i<p.map.length;i+=3){ n+=p.map[i+2]; if(p.map[i+1]>=66.7) ft+=p.map[i+2]; } a.s._mapn=(a.s._mapn||0)+n; a.s._ft=(a.s._ft||0)+ft; a.maps.push(p.map); }
    const tt=opts.tt?opts.tt(r):teamTotals(r);
    [['xg','xg'],['sh','sh'],['kp','kp'],['pas','pas'],['def','def']].forEach(([k,t])=>{ if(tt[t]){ a.share[k][0]+=s[k]||0; a.share[k][1]+=tt[t]; } });
    const us=r.side==='home'?r.hg:r.ag, them=r.side==='home'?r.ag:r.hg;
    a.log.push({rid:r.id,date:r.date,team:r.team,opp:r.opp||'',side:r.side,us,them,pos:p.pos,grp,s,poss:poss[r.id]});
  });
  by.forEach(a=>{
    a.min=a.s.min||0; a.mp=a.log.length; a.log.sort((x,y)=>(y.date||'').localeCompare(x.date||''));
    a.grp=Object.entries(a.grpMin).sort((x,y)=>y[1]-x[1])[0][0]; if(a.gk) a.grp='GK';
    a.team=Object.entries(a.teams).sort((x,y)=>y[1]-x[1])[0][0];
    a.pos=Object.entries(a.posMin).sort((x,y)=>y[1]-x[1])[0][0];
  });
  return [...by.values()];
}
/* num and den of a metric for one player (sums over her matches) */
function numDen(a,m,padj){
  const s=a.s;
  // the stats object for metric functions: successes come from the summed "kS" fields
  const v=padj&&m.padj?(a._va||(a._va=STATVIEW(s,a.sAdj,{padj:1}))):(a._v||(a._v=STATVIEW(s,null,{})));   // cached per player
  const num=m.f(v); if(num==null) return null;
  if(m.u==='p90'){ if(!(a.min>0)) return null; return [num,a.min/90]; }
  const den=m.d(v); if(!(den>0)) return null; return [num,den];
}
function STATVIEW(s,adj,m){
  const v=Object.assign({},s);
  // make succ() work on summed data: attempts * pct/100 = summed successes
  Object.keys(s).forEach(k=>{ if(/S$/.test(k)&&s[k.slice(0,-1)]>0){ const base=k.slice(0,-1); v[base+'P']=s[k]/s[base]*100; } });
  if(adj&&m.padj){ ['def','rec','int','blk','clr'].forEach(k=>{ if(adj[k]!=null) v[k]=adj[k]; }); if(adj.tkS!=null&&s.tk>0) v.tkP=adj.tkS/s.tk*100; }
  return v;
}
const metricVal=(m,nd)=>nd?(m.u==='pct'?Math.max(0,Math.min(100,nd[0]/nd[1]*100)):nd[0]/nd[1]):null;

/* the comparison pool: same position group, enough minutes. Too few? widen to the family, then to all outfield players. */
function poolFor(all,grp,opts){
  const minMin=opts.minMin||0, need=opts.minPool||8;
  const q=all.filter(a=>a.min>=minMin);
  if(grp==='GK') return {list:q.filter(a=>a.grp==='GK'),label:GROUP_PLURAL.GK,level:'group'};
  const g=q.filter(a=>a.grp===grp); if(g.length>=need) return {list:g,label:GROUP_PLURAL[grp],level:'group'};
  const fam=FAMILY[grp], f=q.filter(a=>FAMILY[a.grp]===fam); if(f.length>=need) return {list:f,label:FAMILY_PLURAL[fam],level:'family',want:GROUP_PLURAL[grp]};
  return {list:q.filter(a=>a.grp!=='GK'),label:FAMILY_PLURAL.ALL,level:'all',want:GROUP_PLURAL[grp]};
}
/* league average of a metric in a pool = pooled sums (not an average of averages) + spread for z-scores */
function poolStats(pool,m,padj){
  let N=0,D=0; const vals=[];
  pool.forEach(a=>{ const nd=numDen(a,m,padj); if(!nd) return; N+=nd[0]; D+=nd[1]; });
  const mean=D>0?(m.u==='pct'?N/D*100:N/D):null;
  return {mean,N,D};
}
/* small samples: pull a value towards the pool average. k = how many "matches" (p90) or attempts the average counts for. */
function shrunk(m,nd,ps,K90){
  if(!nd) return null; if(!ps||ps.mean==null) return metricVal(m,nd);
  const k=m.u==='p90'?(K90==null?3:K90):(m.k||10), prior=m.u==='pct'?ps.mean/100:ps.mean;
  const v=(nd[0]+prior*k)/(nd[1]+k); return m.u==='pct'?v*100:v;
}
function pctRank(vals,v,low){ if(v==null||!vals.length) return null; let b=0,e=0; vals.forEach(x=>{ if(x<v-1e-9) b++; else if(Math.abs(x-v)<=1e-9) e++; }); let p=(b+e*.5)/vals.length*100; if(low) p=100-p; return Math.max(0,Math.min(100,p)); }

/* ---------- the whole benchmark for one scope ---------- */
function build(reports,ctx){
  ctx=Object.assign({comp:'all',season:'all',minMin:180,shrink:true,padj:false,minPool:8,K90:3},ctx||{});
  const rows=rowsIn(reports,ctx), poss=possession(reports);
  const players=aggregate(rows,{poss,padj:ctx.padj});
  const byKey=new Map(players.map(a=>[a.key,a]));
  const cache={};
  function pool(grp){ if(cache[grp]) return cache[grp];
    const p=poolFor(players,grp,ctx); p.stats={}; p.vals={};
    METRICS.forEach(m=>{ const ps=poolStats(p.list,m,ctx.padj); p.stats[m.id]=ps;
      p.vals[m.id]=p.list.map(a=>{ const nd=numDen(a,m,ctx.padj); return ctx.shrink?shrunk(m,nd,ps,ctx.K90):metricVal(m,nd); }).filter(v=>v!=null).sort((x,y)=>x-y); });
    // spread for z-scores (similarity)
    p.sd={}; METRICS.forEach(m=>{ const v=p.vals[m.id]; if(v.length<2){ p.sd[m.id]=null; return; } const mu=v.reduce((t,x)=>t+x,0)/v.length; p.sd[m.id]=Math.sqrt(v.reduce((t,x)=>t+(x-mu)*(x-mu),0)/(v.length-1))||null; p.mu=p.mu||{}; p.mu[m.id]=mu; });
    return cache[grp]=p; }
  /* one player's line for a metric, against the pool of group grp (default: her own) */
  function line(a,mid,grp){
    const m=MET[mid], P=pool(grp||a.grp), ps=P.stats[mid], nd=numDen(a,m,ctx.padj);
    const raw=metricVal(m,nd), adj=ctx.shrink?shrunk(m,nd,ps,ctx.K90):raw;
    return {m,raw,adj,avg:ps.mean,pct:pctRank(P.vals[mid],adj,m.low),n:P.vals[mid].length,num:nd&&nd[0],den:nd&&nd[1]};
  }
  const template=grp=>(TEMPLATES[grp]||OUTFIELD_ALL);
  function score(a,grp){ const t=template(grp||a.grp); const ps=t.map(id=>line(a,id,grp).pct).filter(v=>v!=null); return ps.length?ps.reduce((x,y)=>x+y,0)/ps.length:null; }
  function catScores(a,grp){ const out={}; const g=grp||a.grp;
    CATS.forEach(([c])=>{ if((c==='gk')!==(g==='GK')) return; const ids=METRICS.filter(m=>m.c===c&&!(g==='GK'&&!m.gk&&c!=='pass')).map(m=>m.id);
      const v=ids.map(id=>line(a,id,g).pct).filter(x=>x!=null); if(v.length) out[c]=v.reduce((x,y)=>x+y,0)/v.length; });
    return out; }
  /* players most like a, on her role's template (z-scores, so every metric counts the same) */
  function similar(a,n){
    const g=a.grp, t=template(g), P=pool(g), fam=FAMILY[g];
    const zs=x=>t.map(id=>{ const l=line(x,id,g); const sd=P.sd[id], mu=P.mu&&P.mu[id]; if(l.adj==null||!sd) return null; return (l.adj-mu)/sd*(MET[id].low?-1:1); });
    const za=zs(a);
    return players.filter(x=>x!==a&&x.min>=ctx.minMin&&FAMILY[x.grp]===fam).map(x=>{ const zx=zs(x); let d=0,c=0; za.forEach((v,i)=>{ if(v!=null&&zx[i]!=null){ d+=(v-zx[i])**2; c++; } });
      return c?{a:x,sim:100*Math.exp(-(d/c)/2)}:null; }).filter(Boolean).sort((x,y)=>y.sim-x.sim).slice(0,n||8);
  }
  /* league table from the uploaded matches */
  function table(){
    const seen={}, t={};
    reports.forEach(r=>{ const comp=(ctx.compOf&&ctx.compOf(r))||r.comp; if(ctx.comp!=='all'&&comp!==ctx.comp) return; if(ctx.season!=='all'&&r.season!==ctx.season) return;
      if(r.hg==null||r.ag==null||!r.home||!r.away) return; const k=r.date+'|'+fold(r.home)+'|'+fold(r.away); if(seen[k]) return; seen[k]=1;
      [[r.home,r.hg,r.ag],[r.away,r.ag,r.hg]].forEach(([tm,f,a])=>{ const x=t[tm]=t[tm]||{team:tm,p:0,w:0,d:0,l:0,gf:0,ga:0,sides:0}; x.p++; x.gf+=f; x.ga+=a; if(f>a) x.w++; else if(f===a) x.d++; else x.l++; }); });
    reports.forEach(r=>{ if(t[r.team]) t[r.team].sides++; });
    return Object.values(t).map(x=>Object.assign(x,{gd:x.gf-x.ga,pts:x.w*3+x.d})).sort((a,b)=>b.pts-a.pts||b.gd-a.gd||b.gf-a.gf||a.team.localeCompare(b.team));
  }
  const possKnown=new Set(rows.map(x=>x.r.id).filter(id=>poss[id]!=null)).size, nRep=new Set(rows.map(x=>x.r.id)).size;
  return {ctx,players,byKey,pool,line,score,catScores,similar,template,table,poss,possKnown,nRep};
}

/* zones from the action map, for the profile: thirds and channels */
function zones(maps){
  const z={def:0,mid:0,att:0,left:0,centre:0,right:0,n:0,ax:0,ay:0};
  maps.forEach(mp=>{ for(let i=0;i<mp.length;i+=3){ const x=mp[i], y=mp[i+1], w=mp[i+2]; z.n+=w; z.ax+=x*w; z.ay+=y*w;
    if(y<33.3) z.def+=w; else if(y<66.7) z.mid+=w; else z.att+=w; if(x<33.3) z.left+=w; else if(x<66.7) z.centre+=w; else z.right+=w; } });
  if(z.n){ z.ax/=z.n; z.ay/=z.n; } return z;
}

return {parsePdf,mapDots,parseStats,parseHeader,parseCover,pageLines,build,zones,posGroup,compOf,clubOf,seasonOf,playerKey,fold,
  METRICS,MET,CATS,CAT_NAME,TEMPLATES,GROUPS,GROUP_NAME,GROUP_PLURAL,FAMILY,FAMILY_PLURAL,OUTFIELD_ALL,padjFactor,possession,teamTotals};
})();
if(typeof module!=='undefined') module.exports=RECRUIT;
