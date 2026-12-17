/* Into the Half-Space – graphics renderer (browser port of the Python build kit, videos 1 to 3).
   One graphic = one object with kind "board" | "card" | "shot" | "split", the same keys as the
   old graphics/*.toml files (see youtube/TEMPLATES.md). draw(ctx, g, t, T, cue) paints frame t
   (seconds since the graphic appeared) on a 1920x1080 canvas.
   Times ("at", "until", ...) are seconds or a phrase from the narration: "half-spaces",
   "half-spaces +0.5", "Tielemans #2 -0.3". The cue object turns a phrase into seconds. */
const YTR=(function(){
  "use strict";
  const W=1920,H=1080;
  const C={bg:'#0B0E0D',pitch:'#14201A',line:'#8A9690',green:'#39FF88',united:'#DA291C',opp:'#E8ECEA',orange:'#FF8A3D',text:'#F2F4F3',grey:'#8A9690'};
  const NAMED={united:C.united,red:C.united,opponent:C.opp,white:C.opp,green:C.green,orange:C.orange,text:C.text,grey:C.grey,pitch:C.pitch,bg:C.bg,us:null,them:null};
  const WEIGHT={Medium:500,SemiBold:600,Bold:700,Black:900};
  const FAMILY='ITHS Display';
  const CLUBS={ARS:["Arsenal","#EF0107","#FFFFFF","#FFFFFF"],MCI:["Man City","#6CABDD","#1C2C5B","#1C2C5B"],BHA:["Brighton","#0057B8","#FFFFFF","#FFFFFF"],LIV:["Liverpool","#C8102E","#F6EB61","#FFFFFF"],BRE:["Brentford","#E30613","#FFFFFF","#FFFFFF"],HUL:["Hull City","#F5A12D","#111111","#111111"],LEE:["Leeds","#FFFFFF","#1D428A","#1D428A"],CHE:["Chelsea","#034694","#FFFFFF","#FFFFFF"],AVL:["Aston Villa","#670E36","#95BFE5","#FFFFFF"],NEW:["Newcastle","#111111","#FFFFFF","#FFFFFF"],BOU:["Bournemouth","#DA291C","#111111","#FFFFFF"],TOT:["Tottenham","#FFFFFF","#132257","#132257"],EVE:["Everton","#003399","#FFFFFF","#FFFFFF"],NFO:["Nott'm Forest","#DD0000","#FFFFFF","#FFFFFF"],COV:["Coventry","#59CBE8","#FFFFFF","#0B2A4A"],FUL:["Fulham","#FFFFFF","#111111","#111111"],SUN:["Sunderland","#EB172B","#FFFFFF","#FFFFFF"],IPS:["Ipswich","#3A64A3","#FFFFFF","#FFFFFF"],MUN:["Man United","#DA291C","#FBE122","#FFFFFF"],CRY:["Crystal Palace","#1B458F","#C4122E","#FFFFFF"],RMA:["Real Madrid","#FFFFFF","#FEBE10","#00529F"],BAR:["Barcelona","#A50044","#004D98","#FFFFFF"],POR:["Porto","#00428C","#FFFFFF","#FFFFFF"],LAZ:["Lazio","#87D8F7","#FFFFFF","#0B2A4A"],INT:["Inter","#0068A8","#111111","#FFFFFF"],MIL:["AC Milan","#FB090B","#111111","#FFFFFF"],ATM:["Atletico","#CB3524","#FFFFFF","#FFFFFF"],WHU:["West Ham","#7A263A","#1BB1E7","#FFFFFF"],WOL:["Wolves","#FDB913","#231F20","#231F20"],BUR:["Burnley","#6C1D45","#99D6EA","#FFFFFF"],LEI:["Leicester","#003090","#FDBE11","#FFFFFF"],SOU:["Southampton","#D71920","#FFFFFF","#FFFFFF"],BAY:["Bayern","#DC052D","#FFFFFF","#FFFFFF"],BVB:["Dortmund","#FDE100","#000000","#000000"],PSG:["PSG","#004170","#DA291C","#FFFFFF"],JUV:["Juventus","#111111","#FFFFFF","#FFFFFF"]};
  const RESULT={W:C.green,D:C.grey,L:C.orange};
  const LIGHT_DISC={TOT:1};
  const BOX_R=0;   // house style: square corners on every box

  /* ---------- assets: fonts, logo, crests, pictures ---------- */
  const A={logo:null,crests:{},images:{},fontsReady:null};
  function loadFonts(base){
    if(A.fontsReady) return A.fontsReady;
    base=base||'vendor/yt/';
    A.fontsReady=Promise.all(Object.entries(WEIGHT).map(([n,w])=>{ const f=new FontFace(FAMILY,`url(${base}InterDisplay-${n}.woff2)`,{weight:String(w)}); return f.load().then(x=>{ document.fonts.add(x); }).catch(()=>{}); }))
      .then(()=>new Promise(res=>{ const i=new Image(); i.onload=()=>{ A.logo=i; res(); }; i.onerror=()=>res(); i.src=base+'logo.png'; }));
    return A.fontsReady;
  }
  function setCrest(code,img){ A.crests[code]=img; }
  function setImage(path,img){ A.images[path]=img; }
  // every picture a graphic needs: [{kind:'image'|'crest', key}]
  function needs(g){
    const out=[], seen={};
    const add=(kind,key)=>{ if(key&&!seen[kind+key]){ seen[kind+key]=1; out.push({kind,key}); } };
    const walk=o=>{ if(!o||typeof o!=='object') return; if(Array.isArray(o)){ o.forEach(walk); return; }
      for(const k in o){ const v=o[k]; if((k==='club'||k==='home'||k==='away')&&typeof v==='string') add('crest',v);
        else if(k==='file'&&typeof v==='string') add('image',v); else if(k==='keep'&&Array.isArray(v)) v.forEach(c=>add('crest',c));
        else if(k==='order'&&Array.isArray(v)) v.forEach(c=>add('crest',c)); else walk(v); } };
    walk(g); if(g&&g.kind==='shot'&&g.file) add('image',g.file);
    return out;
  }

  /* ---------- timing ---------- */
  const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
  const prog=(t,t0,d)=>d>0?clamp((t-t0)/d):(t>=t0?1:0);
  const ease=p=>1-Math.pow(1-clamp(p),3);
  const easeIO=p=>3*p*p-2*p*p*p;
  const back=p=>{ const c=1.7; return p>0?1+(c+1)*Math.pow(p-1,3)+c*Math.pow(p-1,2):0; };
  const lerp=(a,b,p)=>a+(b-a)*p;
  const tok=w=>String(w).toLowerCase().replace(/\u2019/g,"'").replace(/[^a-z0-9'\-]/g,'');
  /* cue({words:[[word,start],...], offset, respell}) : when(spec, default) -> seconds since the graphic appeared */
  function cue(o){
    o=o||{}; const words=o.words||[], off=o.offset||0, toks=words.map(w=>tok(w[0])), respell=o.respell||(s=>s);
    const missing=o.missing||[]; const memo={};
    function find(phrase,n){
      const key=phrase+'#'+n; if(key in memo) return memo[key];
      const p=String(respell(phrase)).split(/\s+/).map(tok).filter(Boolean); let hit=0, r=null;
      if(p.length) for(let i=0;i+p.length<=toks.length;i++){ let ok=true; for(let j=0;j<p.length;j++) if(toks[i+j]!==p[j]){ ok=false; break; } if(ok&&++hit===n){ r=words[i][1]-off; break; } }
      if(r===null&&!missing.includes(phrase)) missing.push(phrase);
      return memo[key]=r;
    }
    function when(spec,def){
      if(spec==null||spec==='') return def==null?0:def;
      if(typeof spec==='number') return spec;
      const m=String(spec).match(/^(.*?)\s*(?:#(\d+))?\s*(?:([+-])\s*(\d+(?:\.\d+)?))?\s*$/);
      let base=0; if(m[1]){ const f=find(m[1],+(m[2]||1)); if(f===null) return 1e9; base=f; }
      if(m[4]) base+=parseFloat(m[4])*(m[3]==='+'?1:-1);
      return base;
    }
    return {when,find,missing,words,offset:off};
  }

  /* ---------- drawing helpers ---------- */
  function hex(c){ c=String(c); if(c.length===4) c='#'+c[1]+c[1]+c[2]+c[2]+c[3]+c[3]; return [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)]; }
  function colour(c,def,g){
    if(c==null||c==='') return def==null?C.text:def;
    if(Array.isArray(c)) return '#'+c.slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join('');
    if(c==='us'||c==='united') return (g&&g.__us)||C.united;
    if(c==='them'||c==='opponent') return (g&&g.__them)||C.opp;
    if(String(c)[0]==='#') return c;
    return NAMED[c]||def||C.text;
  }
  const rgba=(c,a)=>{ const [r,g,b]=hex(c); return `rgba(${r},${g},${b},${clamp(a)})`; };
  const mix=(c1,c2,k)=>{ const a=hex(c1),b=hex(c2); return '#'+a.map((v,i)=>Math.round(lerp(v,b[i],k)).toString(16).padStart(2,'0')).join(''); };
  const font=(size,weight)=>`${WEIGHT[weight]||WEIGHT[String(weight)]||700} ${Math.max(1,Math.round(size))}px "${FAMILY}", "Inter", "Segoe UI", sans-serif`;
  const ANCH={mm:['center','middle'],lm:['left','middle'],rm:['right','middle'],ls:['left','alphabetic'],rs:['right','alphabetic'],ms:['center','alphabetic'],mb:['center','bottom'],mt:['center','top'],lt:['left','top']};
  const ALIGN={center:'mm',left:'lm',right:'rm'};
  function txt(x,s,px,py,f,fill,anchor){ s=String(s==null?'':s); if(!s) return; const a=ANCH[anchor||'mm']; x.font=f; x.textAlign=a[0]; x.textBaseline=a[1]; x.fillStyle=fill; x.fillText(s,px,py); }
  function tw(x,s,f){ x.font=f; return x.measureText(String(s)).width; }
  function text(x,xy,s,f,col,a,anchor,rise){ if(a<=0) return; txt(x,s,xy[0],xy[1]+(1-a)*(rise==null?24:rise),f,rgba(col,a),anchor); }
  function rect(x,x0,y0,x1,y1,fill,stroke,lw){ const l=Math.min(x0,x1),t=Math.min(y0,y1),w=Math.abs(x1-x0),h=Math.abs(y1-y0); if(fill){ x.fillStyle=fill; x.fillRect(l,t,w,h); } if(stroke){ x.strokeStyle=stroke; x.lineWidth=lw||3; x.strokeRect(l,t,w,h); } }
  function ellipse(x,cx,cy,rx,ry,fill,stroke,lw){ if(rx<=0||ry<=0) return; x.beginPath(); x.ellipse(cx,cy,rx,ry,0,0,Math.PI*2); if(fill){ x.fillStyle=fill; x.fill(); } if(stroke){ x.strokeStyle=stroke; x.lineWidth=lw||3; x.stroke(); } }
  function line(x,pts,col,w,dash){ x.beginPath(); x.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++) x.lineTo(pts[i][0],pts[i][1]); x.strokeStyle=col; x.lineWidth=w; x.lineCap='butt'; x.setLineDash(dash||[]); x.stroke(); x.setLineDash([]); }
  function dashed(x,a,b,col,w,dash,gap){ line(x,[a,b],col,w,[dash||18,gap||12]); }
  function wrap(x,s,f,width){ const ws=String(s).split(/\s+/).filter(Boolean), out=[]; let cur=''; for(const w of ws){ const t=(cur+' '+w).trim(); if(tw(x,t,f)<=width) cur=t; else { if(cur) out.push(cur); cur=w; } } out.push(cur); return out; }
  function drawArrow(x,A,B,p,col,run,width,head,trim){
    width=width||6; head=head||26; trim=trim||[30,26];
    const L=Math.hypot(B[0]-A[0],B[1]-A[1]); if(L<1||p<=0) return;
    const ux=(B[0]-A[0])/L, uy=(B[1]-A[1])/L;
    A=[A[0]+ux*trim[0],A[1]+uy*trim[0]]; B=[B[0]-ux*trim[1],B[1]-uy*trim[1]];
    const E=[lerp(A[0],B[0],p),lerp(A[1],B[1],p)];
    if(Math.hypot(E[0]-A[0],E[1]-A[1])<=head) return;
    const base=[E[0]-ux*head,E[1]-uy*head];
    if(run) dashed(x,A,base,col,width,18+width,12+Math.floor(width/2)); else line(x,[A,base],col,width);
    const nx=-uy, ny=ux, hw=head*0.55;
    x.beginPath(); x.moveTo(E[0],E[1]); x.lineTo(base[0]+nx*hw,base[1]+ny*hw); x.lineTo(base[0]-nx*hw,base[1]-ny*hw); x.closePath(); x.fillStyle=col; x.fill();
  }
  function vis(c,it,dur){ let a=ease(prog(c.t,c.when(it.at),dur==null?0.45:dur)); if(it.until!=null) a*=1-ease(prog(c.t,c.when(it.until),0.35)); return a; }
  function pathFn(c,start,moves){
    const keys=[]; let cur=start;
    for(const m of moves||[]){ const t0=c.when(m.at); keys.push([t0,t0+(m.dur==null?1:m.dur),cur,m.to]); cur=m.to; }
    return t=>{ let pos=start; for(const [t0,t1,a,b] of keys){ if(t<t0) break; const p=easeIO(prog(t,t0,t1-t0)); pos=[lerp(a[0],b[0],p),lerp(a[1],b[1],p)]; } return pos; };
  }
  function brandTag(x){ txt(x,'INTO THE HALF-SPACE',W-60,H-50,font(24,'SemiBold'),C.grey,'rs'); }
  function roundel(x,code,cx,cy,r,a){
    if(a==null) a=1; if(r<=0.5) return;
    const img=A.crests[code];
    if(img){
      x.save(); x.globalAlpha*=clamp(a);
      let size=r*1.9;
      if(LIGHT_DISC[code]){ ellipse(x,cx,cy,r,r,rgba('#E8ECEA',0.92)); size=r*1.45; }
      const k=Math.min(size/img.width,size/img.height); const w=img.width*k,h=img.height*k;
      x.drawImage(img,cx-w/2,cy-h/2,w,h); x.restore(); return;
    }
    const cl=CLUBS[code]||[code,'#14201A','#39FF88','#F2F4F3'];
    ellipse(x,cx,cy,r,r,rgba(cl[1],a)); ellipse(x,cx,cy,r-Math.max(2,r*0.12)/2,r-Math.max(2,r*0.12)/2,null,rgba(cl[2],a),Math.max(2,r*0.12));
    txt(x,String(code).slice(0,3),cx,cy+1,font(Math.max(8,r*0.62),'Black'),rgba(cl[3],a),'mm');
  }
  const clubName=code=>(CLUBS[code]||[code])[0];
  function formBlocks(x,res,x0,y,s,a,gap,letters){
    gap=gap==null?s*0.18:gap; String(res).split('').forEach((r,i)=>{ const bx=x0+i*(s+gap); rect(x,bx,y-s/2,bx+s,y+s/2,rgba(RESULT[r]||C.grey,a)); if(letters!==false) txt(x,r,bx+s/2,y+1,font(s*0.55,'Black'),rgba(C.bg,a),'mm'); });
  }

  /* ---------- backdrop (cards) ---------- */
  let backdrop=null;
  function makeBackdrop(){
    const BW=W+240, BH=H+140, cv=document.createElement('canvas'); cv.width=BW; cv.height=BH; const x=cv.getContext('2d');
    x.fillStyle=C.bg; x.fillRect(0,0,BW,BH);
    const g=x.createRadialGradient(BW/8,10,10,BW/8,10,620); g.addColorStop(0,'rgba(14,40,26,1)'); g.addColorStop(1,'rgba(14,40,26,0)'); x.globalCompositeOperation='lighter'; x.fillStyle=g; x.fillRect(0,0,BW,BH); x.globalCompositeOperation='source-over';
    const ln='rgba(138,150,144,0.08)', cx=BW/2, cy=BH/2;
    line(x,[[cx,0],[cx,BH]],ln,3); ellipse(x,cx,cy,230,230,null,ln,3);
    for(const sx of [-1,1]){ const px=cx+sx*(BW/2-60); x.strokeStyle=ln; x.lineWidth=3; x.strokeRect(Math.min(px,px-sx*300),cy-360,300,720); }
    for(const lx of [BW*0.33,BW*0.67]){ x.fillStyle='rgba(57,255,136,0.024)'; x.fillRect(lx-70,0,140,BH); }
    return cv;
  }

  /* ---------- boards ---------- */
  const PX0=(W-1240)/2, PY0=185, PS=1240/105;
  const P=xy=>[PX0+xy[0]*PS,PY0+xy[1]*PS];
  let pitchCache=null;
  function pitchBase(){
    if(pitchCache) return pitchCache;
    const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const x=cv.getContext('2d');
    x.fillStyle=C.bg; x.fillRect(0,0,W,H);
    x.fillStyle=C.pitch; x.beginPath(); x.roundRect(PX0-30,PY0-30,1240+60,68*PS+60,18); x.fill();
    const lc='rgba(138,150,144,0.43)', lw=3; x.strokeStyle=lc; x.lineWidth=lw;
    const box=(a,b)=>{ const p=P(a),q=P(b); x.strokeRect(Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.abs(q[0]-p[0]),Math.abs(q[1]-p[1])); };
    box([0,0],[105,68]); line(x,[P([52.5,0]),P([52.5,68])],lc,lw); ellipse(x,...P([52.5,34]),9.15*PS,9.15*PS,null,lc,lw);
    for(const [gx,d] of [[0,1],[105,-1]]){ box([gx,13.85],[gx+d*16.5,54.15]); box([gx,24.85],[gx+d*5.5,43.15]); }
    return pitchCache=cv;
  }
  function legend(x,g){
    let px=110; const y=H-46, f=font(24,'Medium');
    const items=[['us',g.__usName||'Our team'],['opp',g.__themName||'Opponent'],['pass','Pass'],['run','Run / carry']];
    for(const [k,l] of items){
      if(k==='us'){ ellipse(x,px+12,y,12,12,g.__us||C.united); px+=36; }
      else if(k==='opp'){ ellipse(x,px+12,y,12,12,g.__them||C.opp); px+=36; }
      else if(k==='pass'){ line(x,[[px,y],[px+50,y]],C.text,5); px+=62; }
      else { dashed(x,[px,y],[px+50,y],C.orange,5,12,8); px+=62; }
      txt(x,l,px,y,f,C.grey,'lm'); px+=tw(x,l,f)+44;
    }
  }
  function board(x,g,c){
    const t=c.t;
    x.drawImage(pitchBase(),0,0);
    if(g.legend!==false) legend(x,g);
    brandTag(x);
    let a=ease(prog(t,0,0.5)); txt(x,g.title||'',110-(1-a)*40,62,font(52,'Black'),rgba(C.text,a),'lm');
    const b=ease(prog(t,0.2,0.5)); txt(x,g.subtitle||'',110-(1-b)*40,112,font(28,'Medium'),rgba(C.grey,b),'lm');
    for(const ln of g.lanes||[]){ const la=vis(c,ln,0.6); if(la>0) for(const y of [13.85,24.85,43.15,54.15]) dashed(x,P([ln.from_x||0,y]),P([ln.to_x==null?105:ln.to_x,y]),`rgba(138,150,144,${0.47*la})`,2,14,12); }
    for(const z of g.zones||[]) zone(x,g,c,z);
    for(const ar of g.arrows||[]) arrow(x,g,c,ar);
    (g.players||[]).forEach((pl,i)=>player(x,g,c,pl,i));
    for(const bl of g.ball||[]) ball(x,c,bl);
    for(const n of g.notes||[]){ const na=vis(c,n,0.35); if(na>0){ const p=P(n.pos); txt(x,n.text,p[0],p[1]+(1-na)*20,font(n.size||30,'Black'),rgba(colour(n.colour,C.orange,g),na),'mm'); } }
    for(const co of g.callouts||[]) callout(x,g,c,co);
  }
  function zone(x,g,c,z){
    const a=vis(c,z,0.6); if(a<=0) return;
    let col=colour(z.colour,C.orange,g);
    if(z.turn){ const k=ease(prog(c.t,c.when(z.turn.at),0.6)); col=mix(col,colour(z.turn.colour,C.orange,g),k); }
    const A_=P(z.from), B_=P(z.to), fill=z.fill==null?0.22:z.fill;
    rect(x,A_[0],A_[1],B_[0],B_[1],rgba(col,fill*a)); x.strokeStyle=rgba(col,0.85*a); x.lineWidth=3; x.strokeRect(Math.min(A_[0],B_[0]),Math.min(A_[1],B_[1]),Math.abs(B_[0]-A_[0]),Math.abs(B_[1]-A_[1]));
    if(z.label){ const top=Math.min(A_[1],B_[1]), bot=Math.max(A_[1],B_[1]); const y=(z.label_pos||'top')==='top'?top+22:bot-22; txt(x,z.label,(A_[0]+B_[0])/2,y,font(26,'Bold'),rgba(col,a),'mm'); }
  }
  function arrow(x,g,c,ar){
    const t0=c.when(ar.at), p=ease(prog(c.t,t0,ar.dur==null?0.8:ar.dur)); let a=ar.opacity==null?1:ar.opacity;
    if(ar.until!=null) a*=1-ease(prog(c.t,c.when(ar.until),0.35));
    const run=(ar.type||'pass')==='run';
    drawArrow(x,P(ar.from),P(ar.to),p,rgba(colour(ar.colour,run?C.orange:C.text,g),a),run);
  }
  function player(x,g,c,pl,i){
    const t=c.t, appear=c.when(pl.at,0.15+0.1*i), sc=back(prog(t,appear,0.45)); if(sc<=0) return;
    let alpha=1; if(pl.fade!=null) alpha=1-(1-(pl.fade_to==null?0.25:pl.fade_to))*ease(prog(t,c.when(pl.fade),0.6));
    if(pl.until!=null) alpha*=1-ease(prog(t,c.when(pl.until),0.35)); if(alpha<=0) return;
    const team=pl.team||'united', tc=team==='united'||team==='us'?(g.__us||C.united):(g.__them||C.opp);
    const pos=pathFn(c,pl.pos,pl.moves);
    if(pl.ghost&&pl.moves&&pl.moves.length){ const ga=ease(prog(t,c.when(pl.moves[0].at),0.4))*0.5*alpha; if(ga>0){ const q=P(pl.pos); ellipse(x,q[0],q[1],22,22,null,rgba(tc,ga),3); } }
    const [px,py]=P(pos(t)), r=22*sc, col=colour(pl.colour,tc,g);
    if(pl.ring!=null){ const r0=c.when(pl.ring); let ra=ease(prog(t,r0,0.35)); if(pl.ring_until!=null) ra*=1-ease(prog(t,c.when(pl.ring_until),0.35));
      if(ra>0){ const rr=r+10+8*(1-back(prog(t,r0,0.45))); ellipse(x,px,py,rr,rr,null,rgba(colour(pl.ring_colour,C.green,g),ra*alpha),4); } }
    ellipse(x,px,py,r,r,rgba(col,alpha)); ellipse(x,px,py,r-1.5,r-1.5,null,C.bg,3);
    if(pl.number!=null&&pl.number!=='') txt(x,pl.number,px,py+1,font(r*0.85,'Black'),rgba(team==='opponent'||team==='them'?C.bg:C.text,alpha),'mm');
    if(pl.label){ const la=ease(prog(t,appear+0.2,0.4))*alpha, dy=pl.above?-(r+20):(r+20); txt(x,pl.label,px,py+dy,font(24,'SemiBold'),rgba(C.text,la),'mm'); }
  }
  function ball(x,c,bl){ const a=vis(c,bl,0.3); if(a<=0) return; let [px,py]=P(pathFn(c,bl.pos,bl.moves)(c.t)); px+=22; py-=22; ellipse(x,px,py,10,10,rgba(C.text,a)); ellipse(x,px,py,9,9,null,C.bg,2); }
  function callout(x,g,c,co){
    const a=vis(c,co,0.35); if(a<=0) return; const col=colour(co.colour,C.orange,g), f=font(co.size||40,'Black'), [px,py]=P(co.pos), w=tw(x,co.text,f);
    if(co.point_to) drawArrow(x,[px,py],P(co.point_to),ease(prog(c.t,c.when(co.at),0.6)),rgba(col,a),false,5,22,[50,30]);
    rect(x,px-w/2-30,py-50,px+w/2+30,py+50,rgba(C.bg,0.88*a)); x.strokeStyle=rgba(col,a); x.lineWidth=3; x.strokeRect(px-w/2-30,py-50,w+60,100);
    txt(x,co.text,px,py,f,rgba(col,a),'mm');
  }

  /* ---------- cards ---------- */
  const I={};
  I.text=(x,g,c,it)=>text(x,it.pos||[W/2,H/2],it.text,font(it.size||40,it.weight||'Bold'),colour(it.colour,null,g),vis(c,it),ALIGN[it.align||'center'],it.rise==null?24:it.rise);
  I.number=(x,g,c,it)=>{ const a=vis(c,it,0.3); if(a<=0) return; const k=ease(prog(c.t,c.when(it.at),it.count==null?1.2:it.count)); const v=(+it.value||0)*k;
    txt(x,(it.prefix||'')+v.toFixed(it.decimals||0)+(it.suffix||''),(it.pos||[W/2,H/2])[0],(it.pos||[W/2,H/2])[1],font(it.size||200,'Black'),rgba(colour(it.colour,C.orange,g),a),ALIGN[it.align||'center']); };
  I.banner=(x,g,c,it)=>{ const a=vis(c,it,0.3); if(a<=0) return; const [px,py]=it.pos||[W/2,H/2]; let [w,h]=it.box||[640,70]; w*=a;
    rect(x,px-w/2,py-h/2,px+w/2,py+h/2,rgba(colour(it.colour,C.orange,g),0.92*a)); if(a>0.6) txt(x,it.text,px,py,font(it.size||44,'Black'),colour(it.text_colour,C.bg,g),'mm'); };
  I.logo=(x,g,c,it)=>{ const s=back(prog(c.t,c.when(it.at),0.7)); const size=it.size||360; if(!A.logo||s<=0.05) return; const sz=size*s, [px,py]=it.pos||[W/2,H/2]; x.save(); if(it.until!=null) x.globalAlpha*=1-ease(prog(c.t,c.when(it.until),0.35)); x.drawImage(A.logo,px-sz/2,py-sz/2,sz,sz); x.restore(); };
  I.tiles=(x,g,c,it)=>{ const tiles=it.tiles||[], n=tiles.length, tw_=it.tile_width||330, gap=40, y=it.y||560; let px=(it.cx||W/2)-(n*tw_+(n-1)*gap)/2;
    for(const tl of tiles){ const a=vis(c,tl,0.5); if(a>0){ const dy=(1-a)*60; rect(x,px,y-170+dy,px+tw_,y+170+dy,rgba(C.pitch,a)); const k=ease(prog(c.t,c.when(tl.at),1)); const v=((+tl.value||0)*k).toFixed(tl.decimals||0);
      txt(x,(tl.prefix||'')+v+(tl.suffix||''),px+tw_/2,y-30+dy,font(it.size||120,'Black'),rgba(colour(tl.colour,null,g),a),'mm'); txt(x,tl.label||'',px+tw_/2,y+100+dy,font(32,'SemiBold'),rgba(C.grey,a),'mm'); } px+=tw_+gap; } };
  I.table=(x,g,c,it)=>{ const t=c.t, header=it.header||[], rows=it.rows||[], cols=Math.max(2,header.length), x0=160, x1=W-160, first=it.first_column||560, other=(x1-x0-first)/(cols-1);
    const xs=[x0]; for(let i=0;i<cols-1;i++) xs.push(x0+first+i*other); let y=it.y||330; const ha=ease(prog(t,c.when(it.at),0.5));
    header.forEach((h,i)=>txt(x,h,xs[i]+(i?other/2:0),y,font(28,'SemiBold'),rgba(C.grey,ha),i?'mm':'lm'));
    y+=50; line(x,[[x0,y],[x0+(x1-x0)*ha,y]],'rgba(138,150,144,0.47)',2);
    const ra=it.row_at||[], ca=it.cell_at||[];
    rows.forEach((row,r)=>{ y+=it.row_height||100; const a=ease(prog(t,c.when(ra[r],0.4+0.3*r+c.when(it.at)),0.5)); if(a<=0) return; const dx=(1-a)*-80;
      const hl=it.highlight_row!=null&&r===it.highlight_row&&t>=c.when(it.highlight_at);
      if(hl){ const k=ease(prog(t,c.when(it.highlight_at),0.4)); rect(x,x0-30,y-45,x0-30+(x1-x0+60)*k,y+45,rgba(C.orange,0.18*k)); }
      row.forEach((v,i)=>{ let a2=a; if(ca[r]&&ca[r][i]!=null&&ca[r][i]!=='') a2=Math.min(a,ease(prog(t,c.when(ca[r][i]),0.4))); txt(x,v,xs[i]+(i?other/2:0)+dx,y,font(40,'Bold'),rgba(hl&&i===row.length-1?C.orange:C.text,a2),i?'mm':'lm'); }); }); };
  I.bars=(x,g,c,it)=>{ const t=c.t, bars=it.bars||[], base=it.base_y||880, unit=it.unit||120, bw=it.bar_width||120, gap=it.gap||52; let px=(W-(bars.length*bw+(bars.length-1)*gap))/2; const la=ease(prog(t,0.3,0.5));
    for(const b of bars){ const p=ease(prog(t,c.when(b.at),0.6)); let col=colour(b.colour,C.grey,g); if(b.flash!=null&&t>=c.when(b.flash)) col=mix('#FFFFFF',col,prog(t,c.when(b.flash),0.5));
      txt(x,b.label,px+bw/2,base+40,font(30,'SemiBold'),rgba(C.grey,la),'mm');
      if(p>0){ const h=(+b.value||0)*unit*p; rect(x,px,base-h,px+bw,base,col); txt(x,b.value,px+bw/2,base-h-34,font(44,'Black'),rgba(C.text,p),'mm'); } px+=bw+gap; }
    line(x,[[200,base],[W-200,base]],'rgba(138,150,144,0.55)',2); };
  I.compare=(x,g,c,it)=>{ const t=c.t, players=it.players||[]; let y=it.y||300; const rh=it.row_height||140, lx=160, bx=700, bmax=640;
    for(const m of it.metrics||[]){ const a=vis(c,m,0.5);
      if(a>0){ text(x,[lx,y+10],m.label,font(38,'Black'),C.text,a,'lm',0); if(m.sub) text(x,[lx,y+56],m.sub,font(24,'Medium'),C.grey,a,'lm',0);
        const vals=m.values||[], top=Math.max(...vals)||1, best=vals.indexOf((m.best||'high')==='high'?Math.max(...vals):Math.min(...vals)), worst=m.flag;
        players.forEach((pl,j)=>{ const v=vals[j]||0, by=y-18+j*38, k=ease(prog(t,c.when(m.at)+0.12*j,0.8)), w=bmax*v/top*k; const col=j===worst?C.orange:colour(pl.colour,g.__us||C.united,g), dim=(j===best||j===worst)?1:0.45;
          txt(x,pl.name,bx-16,by+14,font(24,'SemiBold'),rgba(C.grey,a),'rm'); rect(x,bx,by,bx+Math.max(w,4),by+28,rgba(col,a*dim)); txt(x,(v*k).toFixed(m.decimals==null?2:m.decimals)+(m.suffix||''),bx+w+14,by+14,font(26,'Bold'),rgba(C.text,a),'lm'); });
        if(worst!=null&&m.note){ const na=ease(prog(t,c.when(m.note_at==null?m.at:m.note_at)+0.4,0.4)); text(x,[W-120,y+10],m.note,font(26,'Bold'),C.orange,na,'rm',0); } }
      y+=rh; }
    if(it.source) text(x,[160,H-50],it.source,font(22,'Medium'),C.grey,ease(prog(t,0.5,0.5)),'ls',0); };
  I.quote=(x,g,c,it)=>{ const size=it.size||64, f=font(size,'Bold'), lines=wrap(x,it.text||'',f,it.width||1640), start=c.when(it.start==null?it.at:it.start), end=c.when(it.end,start+3), n=Math.max(1,String(it.text||'').split(/\s+/).filter(Boolean).length), per=(end-start)/n;
    let shown=0; const lh=size*1.4; let y=(it.y||540)-(lines.length-1)*lh/2;
    for(const ln of lines){ let px=W/2-tw(x,ln,f)/2; for(const w of ln.split(' ')){ const a=ease(prog(c.t,start+shown*per,0.3)); txt(x,w,px,y,f,rgba(C.text,Math.max(0.12,a)),'lm'); px+=tw(x,w+' ',f); shown++; } y+=lh; }
    if(it.author) text(x,[W/2,y+60],it.author,font(36,'SemiBold'),C.green,ease(prog(c.t,0.2,0.5))); };
  function pic(x,path,box,face,cropH,zoom,a){   // cover-crop a picture into box [x,y,w,h], face a third of the way down
    const img=A.images[path]; if(!img) return false; const [bx,by,bw,bh]=box;
    let ch=Math.min((cropH||img.height)*(zoom||1),img.height), cw=ch*bw/bh; if(cw>img.width){ cw=img.width; ch=cw*bh/bw; }
    const [fx,fy]=face||[img.width/2,img.height/3]; const sx=clamp(fx-cw/2,0,Math.max(0,img.width-cw)), sy=clamp(fy-ch*0.36,0,Math.max(0,img.height-ch));
    x.save(); x.globalAlpha*=clamp(a); x.drawImage(img,sx,sy,cw,ch,bx,by,bw,bh); x.restore(); return true;
  }
  I.photo=(x,g,c,it)=>{ const a=vis(c,it,0.5); if(a<=0) return; const [cx,cy]=it.pos||[W/2,H/2], h=it.height||520, w=Math.round(h*0.8), x0=cx-w/2, y0=cy-h/2+(1-a)*50, col=colour(it.colour,C.green,g);
    const z=1+0.06*prog(c.t,c.when(it.at),8); const ok=pic(x,it.file,[x0,y0,w,h],it.face,it.crop_height?it.crop_height/z:null,1/z,a);
    if(!ok){ rect(x,x0,y0,x0+w,y0+h,rgba(C.pitch,a)); if(it.club) roundel(x,it.club,cx,y0+h/2,w*0.3,a); }
    else if(it.club) roundel(x,it.club,x0+w-50,y0+h-50,40,a);
    x.strokeStyle=rgba(col,a); x.lineWidth=5; x.strokeRect(x0,y0,w,h);
    if(it.name) text(x,[cx,y0+h+50],it.name,font(it.name_size||44,'Black'),C.text,a,'mm',0);
    if(it.sub) text(x,[cx,y0+h+100],it.sub,font(28,'SemiBold'),colour(it.sub_colour,C.grey,g),a,'mm',0); };
  I.picture=(x,g,c,it)=>{ // any picture from images/, fitted in a box, slow push-in
    const a=vis(c,it,0.5); if(a<=0) return; const [cx,cy]=it.pos||[W/2,H/2], [w,h]=it.box||[1200,680], x0=cx-w/2, y0=cy-h/2+(1-a)*40;
    const z=1+0.05*prog(c.t,c.when(it.at),10); const img=A.images[it.file];
    if(img){ const k=Math.max(w/img.width,h/img.height)*z, sw=w/k, sh=h/k; x.save(); x.globalAlpha*=a; x.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,x0,y0,w,h); x.restore(); }
    else { rect(x,x0,y0,x0+w,y0+h,rgba(C.pitch,a)); txt(x,it.file?('Picture missing: '+it.file):'Pick a picture',cx,cy,font(32,'SemiBold'),rgba(C.grey,a),'mm'); }
    if(it.border!==false){ x.strokeStyle=rgba(colour(it.colour,C.green,g),a); x.lineWidth=4; x.strokeRect(x0,y0,w,h); }
    if(it.caption) text(x,[cx,y0+h+44],it.caption,font(30,'SemiBold'),C.grey,a,'mm',0); };
  I.header=(x,g,c,it)=>{ const a=vis(c,it,0.5); if(a<=0) return; const s=it.text||String(clubName(it.club)).toUpperCase(), size=it.size||64, f=font(size,'Black'), w=tw(x,s,f), r=it.club?size*0.75:0, cx=it.cx||W/2, y=(it.y||85)-(1-a)*30, x0=cx-(w+2*r+(r?24:0))/2;
    if(it.club) roundel(x,it.club,x0+r,y,r,a); txt(x,s,x0+2*r+(r?24:0),y,f,rgba(colour(it.colour,null,g),a),'lm');
    if(it.line!==false){ const k=ease(prog(c.t,c.when(it.at)+0.2,0.6)), lw=(w+2*r+(r?24:0))*k; line(x,[[cx-lw/2,y+size*0.75],[cx+lw/2,y+size*0.75]],rgba(C.green,a),4); } };
  I.names=(x,g,c,it)=>{ const t=c.t, ps=it.persons||[]; const pk=it.shrink_at!=null?easeIO(prog(t,c.when(it.shrink_at),0.9)):0; const uk=it.until!=null?1-ease(prog(t,c.when(it.until),0.4)):1;
    const fs=lerp(it.size||42,it.small_size||28,pk), f=font(fs,'Black'), bh=lerp(it.box_h||100,64,pk), r=bh*0.27, pad=lerp(28,18,pk), gap=lerp(it.gap==null?30:it.gap,18,pk);
    const ws=ps.map(p=>pad+(p.club?2*r+14:0)+tw(x,p.name,f)+pad), pres=ps.map(p=>ease(prog(t,c.when(p.at==null?it.at:p.at),0.5)));
    const tot=ws.reduce((s,w,i)=>s+w*pres[i],0)+gap*Math.max(0,pres.reduce((s,v)=>s+v,0)-1); let run=(it.cx||W/2)-tot/2; const y=lerp(it.y||560,it.dot_y==null?300:it.dot_y,pk);
    ps.forEach((p,i)=>{ const a=pres[i]*uk; const w=ws[i], x0=run; run+=(w+gap)*pres[i]; if(a<=0.01) return; const yy=y+(1-pres[i])*30, col=colour(p.ring||it.ring,C.green,g);
      rect(x,x0,yy-bh/2,x0+w,yy+bh/2,rgba(C.pitch,0.95*a)); x.strokeStyle=rgba(col,a); x.lineWidth=3; x.strokeRect(x0,yy-bh/2,w,bh); rect(x,x0,yy-bh/2,x0+7,yy+bh/2,rgba(col,a));
      let tx=x0+pad; if(p.club){ roundel(x,p.club,tx+r,yy,r,a); tx+=2*r+14; } txt(x,p.name,tx,yy+2,f,rgba(C.text,a),'lm');
      if(p.label){ const la=a*ease(prog(t,c.when(p.label_at!=null?p.label_at:(p.at!=null?p.at:it.at)),0.4)); txt(x,p.label,x0+w/2,yy+bh/2+10,font(fs*0.62,'Bold'),rgba(col,la),'mt'); }
      if(p.strike!=null&&t>=c.when(p.strike)){ const k=ease(prog(t,c.when(p.strike),0.4))*a; line(x,[[x0+12,yy],[x0+12+(w-24)*k,yy]],rgba(C.orange,a),5); } }); };
  I.people=I.names;   // house rule since 15 Dec: no face photos in the video, people are name boxes
  I.form=(x,g,c,it)=>{ const res=String(it.results||''), s=it.size||110, gap=s*0.2; let [px,y]=it.pos||[W/2,H/2]; const cx=px; px-=(res.length*s+(res.length-1)*gap)/2; const t0=c.when(it.at), step=it.step==null?0.25:it.step;
    res.split('').forEach((r,i)=>{ const k=back(prog(c.t,t0+i*step,0.45)); if(k<=0.02) return; const ss=s*k, bx=px+i*(s+gap)+(s-ss)/2; rect(x,bx,y-ss/2,bx+ss,y+ss/2,RESULT[r]||C.grey); if(k>0.6) txt(x,r,bx+ss/2,y+2,font(ss*0.55,'Black'),C.bg,'mm'); });
    if(it.label) text(x,[cx,y+s*0.5+40],it.label,font(28,'SemiBold'),C.grey,ease(prog(c.t,t0,0.5)),'mm',0); };
  I.badge=(x,g,c,it)=>{ let k=back(prog(c.t,c.when(it.at),0.6)); if(it.until!=null) k*=1-ease(prog(c.t,c.when(it.until),0.35)); if(k<=0.02) return; const [px,py]=it.pos||[W/2,H/2], s=it.size||80;
    roundel(x,it.club,px,py,s*k,Math.min(1,k)); if(it.name) text(x,[px,py+s+40],it.name===true?clubName(it.club):it.name,font(30,'Bold'),C.text,Math.min(1,k),'mm',0); };
  I.formgrid=(x,g,c,it)=>{ const t=c.t, clubs=it.clubs||[], cols=it.cols||4, [cw,ch]=it.cell||[420,150], x0=(W-cols*cw)/2, y0=it.y||200, start=c.when(it.at), dim=it.dim;
    clubs.forEach((cl,i)=>{ const cx=x0+(i%cols)*cw, cy=y0+Math.floor(i/cols)*ch; let a=ease(prog(t,start+0.06*i,0.4)); if(a<=0) return; const kept=dim&&(dim.keep||[]).includes(cl.club);
      if(dim&&!kept) a*=1-0.8*ease(prog(t,c.when(dim.at)+0.05*i,0.5));
      if(kept&&t>=c.when(dim.at)){ const k=ease(prog(t,c.when(dim.at)+1,0.5)); rect(x,cx+10,cy-58,cx+cw-10,cy+58,rgba(C.green,0.12*k)); x.strokeStyle=rgba(C.green,k); x.lineWidth=5; x.strokeRect(cx+10,cy-58,cw-20,116); }
      roundel(x,cl.club,cx+70,cy,42,a); formBlocks(x,cl.form||'',cx+135,cy,44,a,9); }); };
  I.standings=(x,g,c,it)=>{ const t=c.t, rows=it.rows||[], header=it.header||[], y0=it.y||220, rh=it.row_height||70, x0=it.x||260, colx=it.col_x||[], formx=it.form_x, fs=it.font||36, ha=ease(prog(t,c.when(it.at),0.5));
    header.forEach((h,i)=>{ if(h&&i<colx.length) txt(x,h,colx[i],y0-rh*0.8,font(24,'SemiBold'),rgba(C.grey,ha),'mm'); });
    if(it.form_header&&formx) txt(x,it.form_header,formx,y0-rh*0.8,font(24,'SemiBold'),rgba(C.grey,ha),'lm');
    const o0=rows.map(r=>r.club), rs=it.resort, o1=rs?rs.order:o0, pr=rs?easeIO(prog(t,c.when(rs.at),rs.dur||1.6)):0;
    const hl={}; for(const h of it.highlight||[]){ const k=ease(prog(t,c.when(h.at),0.4)); if(k>0) hl[h.club]=[colour(h.colour,C.green,g),k]; }
    const dim=it.dim, dk=dim?ease(prog(t,c.when(dim.at),0.6)):0, rat=it.row_at, swap=rs&&rs.cols;
    rows.forEach((row,ri)=>{ const cl=row.club; let a=ease(prog(t,c.when(rat&&ri<rat.length?rat[ri]:null,c.when(it.at)+0.08*ri),0.45)); if(a<=0) return;
      if(dim&&!(dim.keep||[]).includes(cl)) a*=1-0.7*dk;
      const ya=y0+o0.indexOf(cl)*rh, yb=o1.includes(cl)?y0+o1.indexOf(cl)*rh:ya, y=lerp(ya,yb,pr), dx=(1-a)*-60;
      if(hl[cl]){ const [col,k]=hl[cl]; rect(x,x0-120,y-rh/2+5,x0-120+((colx.length?colx[colx.length-1]+60-x0+120:1200)+(formx?420:0))*k,y+rh/2-5,rgba(col,0.2*k*a)); }
      const pos=(rs&&pr>0.5&&o1.includes(cl))?o1.indexOf(cl)+1:o0.indexOf(cl)+1;
      txt(x,pos,x0-80+dx,y,font(fs-6,'Bold'),rgba(C.grey,a),'mm'); roundel(x,cl,x0-14+dx,y,rh*0.36,a); txt(x,clubName(cl),x0+30+dx,y,font(fs,'Bold'),rgba(hl[cl]?hl[cl][0]:C.text,a),'lm');
      let vals=row.cols||[]; if(swap&&pr>0.5&&swap[cl]) vals=swap[cl];
      vals.forEach((v,i)=>{ if(i+1<colx.length){ const last=i===vals.length-1; txt(x,v,colx[i+1]+dx,y,font(fs,last?'Black':'Bold'),rgba(last&&hl[cl]?hl[cl][0]:C.text,a),'mm'); } });
      if(formx&&row.form){ const fa=ease(prog(t,c.when(it.form_at,0),0.5))*a; formBlocks(x,row.form,formx+dx,y,rh*0.5,fa); } }); };
  I.results=(x,g,c,it)=>{ const res=it.results||[], cols=it.columns||1, rh=it.row_height||120, y0=it.y||260, per=Math.ceil(res.length/cols), cw=it.width||900, gx=it.gap||80, x0=(it.cx||W/2)-(cols*cw+(cols-1)*gx)/2;
    res.forEach((r,i)=>{ const a=vis(c,r,0.4); if(a<=0) return; const cx=x0+Math.floor(i/per)*(cw+gx), cy=y0+(i%per)*rh+(1-a)*30, mid=cx+cw/2, s=back(prog(c.t,c.when(r.at),0.5));
      rect(x,cx,cy-rh*0.4,cx+cw,cy+rh*0.4,rgba(C.pitch,a)); const cr=rh*0.28; roundel(x,r.home,cx+24+cr,cy,cr*Math.min(1,s),a); roundel(x,r.away,cx+cw-24-cr,cy,cr*Math.min(1,s),a);
      const sc=`${r.hs} - ${r.as}`, sf=font(it.score_size||46,'Black'), sw=tw(x,sc,sf); txt(x,sc,mid,cy,sf,rgba(colour(r.colour,C.green,g),a),'mm');
      const room=cw/2-sw/2-(24+2*cr+18)-20;
      for(const [nm,px,an] of [[clubName(r.home),cx+24+2*cr+18,'lm'],[clubName(r.away),cx+cw-24-2*cr-18,'rm']]){ let fs=it.name_size||32; while(fs>18&&tw(x,nm,font(fs,'Bold'))>room) fs-=2; txt(x,nm,px,cy,font(fs,'Bold'),rgba(C.text,a),an); }
      if(r.note) txt(x,r.note,mid,cy+rh*0.4+4,font(22,'SemiBold'),rgba(C.orange,a),'mt'); }); };
  I.timeline=(x,g,c,it)=>{ const s=it.size||70, gap=s*0.18, segs=it.segments||[], n=segs.reduce((k,sg)=>k+String(sg.results||'').length,0)+(segs.length-1); let px=(it.cx||W/2)-(n*(s+gap)-gap)/2; const y=it.y||600;
    for(const sg of segs){ const t0=c.when(sg.at), xs=px; String(sg.results||'').split('').forEach((r,j)=>{ const k=back(prog(c.t,t0+j*(it.step||0.12),0.4)); if(k>0.02){ const ss=s*k; rect(x,px+(s-ss)/2,y-ss/2,px+(s+ss)/2,y+ss/2,RESULT[r]||C.grey); if(k>0.6) txt(x,r,px+s/2,y+2,font(s*0.5,'Black'),C.bg,'mm'); } px+=s+gap; });
      if(sg.label){ const a=ease(prog(c.t,t0+0.3,0.5)), col=colour(sg.colour,C.grey,g); line(x,[[xs,y+s*0.8],[px-gap,y+s*0.8]],rgba(col,a),4); text(x,[(xs+px-gap)/2,y+s*0.8+40],sg.label,font(32,'Bold'),col,a,'mm',0); }
      px+=s+gap; } };
  I.tags=(x,g,c,it)=>{ const size=it.size||34, f=font(size,'Bold'), pad=28, tags=it.tags||[], ws=tags.map(tg=>tw(x,tg.text,f)+2*pad), gap=22; let px=it.x!=null?it.x:W/2-(ws.reduce((a,b)=>a+b,0)+gap*(tags.length-1))/2; const y=it.y||860, h=size*1.9;
    tags.forEach((tg,i)=>{ const w=ws[i], a=vis(c,tg,0.35); if(a>0){ const col=colour(tg.colour,C.grey,g), dy=(1-a)*30; rect(x,px,y-h/2+dy,px+w,y+h/2+dy,rgba(col,0.18*a)); x.strokeStyle=rgba(col,a); x.lineWidth=3; x.strokeRect(px,y-h/2+dy,w,h); txt(x,tg.text,px+w/2,y+dy,f,rgba(C.text,a),'mm');
      if(tg.strike!=null&&c.t>=c.when(tg.strike)){ const k=ease(prog(c.t,c.when(tg.strike),0.4)); line(x,[[px+14,y],[px+14+(w-28)*k,y]],rgba(C.orange,a),5); } } px+=w+gap; }); };
  I.managers=(x,g,c,it)=>{ const tiles=it.tiles||[], cols=it.cols||6, [tw_,th]=it.tile||[240,300], [gx,gy]=it.gap||[26,30], y0=it.y||200;
    tiles.forEach((tl,i)=>{ const r=Math.floor(i/cols), cI=i%cols, nr=Math.min(cols,tiles.length-r*cols), x0=(W-(nr*tw_+(nr-1)*gx))/2, px=x0+cI*(tw_+gx), py=y0+r*(th+gy), a=vis(c,tl,0.4); if(a<=0) return;
      const col=colour(tl.colour,C.green,g), ph=th-70; rect(x,px,py,px+tw_,py+ph,rgba(C.pitch,a)); roundel(x,tl.club,px+tw_/2,py+ph/2,Math.min(tw_,ph)*0.3,a);
      x.strokeStyle=rgba(col,a); x.lineWidth=4; x.strokeRect(px,py,tw_,ph); txt(x,tl.name,px+tw_/2,py+ph+30,font(it.name_size||28,'Black'),rgba(C.text,a),'mm'); }); };
  const day=s=>Date.parse(s+'T00:00:00Z')/864e5;
  I.calendar=(x,g,c,it)=>{ const t=c.t, [x0,x1]=it.x||[180,W-180], y=it.y||560, D0=day(it.start), D1=day(it.end), tot=Math.max(1,D1-D0), X=s=>x0+(x1-x0)*((day(s)-D0)/tot);
    const k=ease(prog(t,c.when(it.at),1)); if(k<=0) return; line(x,[[x0,y],[x0+(x1-x0)*k,y]],rgba(C.grey,0.8),6);
    const d0=new Date(it.start+'T00:00:00Z'); let m=new Date(Date.UTC(d0.getUTCFullYear(),d0.getUTCMonth(),1)); const MON=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
    while(m.getTime()/864e5<=D1){ const dd=m.getTime()/864e5; if(dd>=D0){ const xm=x0+(x1-x0)*((dd-D0)/tot); if(xm<=x0+(x1-x0)*k){ line(x,[[xm,y-14],[xm,y+14]],rgba(C.grey,0.8),3); txt(x,MON[m.getUTCMonth()],xm+8,y+34,font(26,'Bold'),rgba(C.grey,0.9),'lm'); } } m=new Date(Date.UTC(m.getUTCFullYear(),m.getUTCMonth()+1,1)); }
    for(const sp of it.spans||[]){ const a=vis(c,sp,0.4); if(a<=0) continue; const gk=ease(prog(t,c.when(sp.at),1)), xa=X(sp.from), xb=X(sp.to), col=colour(sp.colour,C.orange,g), yy=y+(sp.dy==null?-70:sp.dy);
      rect(x,xa,yy-16,xa+(xb-xa)*gk,yy+16,rgba(col,0.85*a)); if(gk>0.6) txt(x,sp.label,(xa+xb)/2,yy-44,font(sp.size||34,'Black'),rgba(col,a),'mm'); }
    for(const ev of it.events||[]){ const p=back(prog(t,c.when(ev.at),0.5)); if(p<=0.02) continue; let a=Math.min(1,p); if(ev.until!=null) a*=1-ease(prog(t,c.when(ev.until),0.35));
      const px=X(ev.date), col=colour(ev.colour,C.green,g), up=ev.above!==false, L=(ev.length||150)*Math.min(1,p), y2=up?y-L:y+L+40;
      line(x,[[px,y],[px,y2]],rgba(col,a),4); ellipse(x,px,y,16*p,16*p,rgba(col,a)); const ty=up?y2-30:y2+10;
      txt(x,ev.label,px,ty,font(ev.size||36,'Black'),rgba(C.text,a),up?'mb':'mt'); if(ev.sub) txt(x,ev.sub,px,ty+(up?8:46),font(26,'SemiBold'),rgba(col,a),'mt'); }
    const ph=it.playhead; if(ph&&t>=c.when(ph.at)){ const q=easeIO(prog(t,c.when(ph.at),ph.dur||3)), xa=X(ph.from), px=lerp(xa,X(ph.to),q); line(x,[[xa,y],[px,y]],C.green,8); ellipse(x,px,y,14,14,C.green,C.bg,3); } };
  I.week=(x,g,c,it)=>{ const t=c.t, days=it.days||[], n=days.length, cw=it.cell||120, y=it.y||560, x0=(it.cx||W/2)-n*cw/2, a0=ease(prog(t,c.when(it.at),0.5));
    days.forEach((dn,i)=>{ const px=x0+i*cw+cw/2; txt(x,dn,px,y+70,font(24,'Bold'),rgba(C.grey,a0),'mm'); ellipse(x,px,y,6,6,rgba(C.grey,0.6*a0)); });
    let prev=null; for(const gm of it.games||[]){ const p=back(prog(t,c.when(gm.at),0.5)); if(p<=0.02) continue; const px=x0+gm.day*cw+cw/2, col=colour(gm.colour,C.green,g);
      ellipse(x,px,y,40*p,40*p,rgba(col,Math.min(1,p))); if(p>0.6){ txt(x,gm.short||'',px,y,font(24,'Black'),C.bg,'mm'); txt(x,gm.label||'',px,y-70,font(28,'Black'),col,'mm'); }
      if(prev!=null){ const k=ease(prog(t,c.when(gm.at),0.6)), xa=prev+48, xb=xa+(px-48-xa)*k; x.beginPath(); x.ellipse((xa+xb)/2,y-40,Math.max(1,(xb-xa)/2),80,0,Math.PI*1.11,Math.PI*1.89); x.strokeStyle=rgba(C.grey,0.8); x.lineWidth=3; x.stroke(); }
      prev=px; } };
  I.box=(x,g,c,it)=>{ const a=vis(c,it,0.4); if(a<=0) return; const [cx,cy]=it.pos||[W/2,H/2], [w,h]=it.box||[600,200], col=colour(it.colour,C.green,g);
    rect(x,cx-w/2,cy-h/2+(1-a)*30,cx+w/2,cy+h/2+(1-a)*30,rgba(it.fill?colour(it.fill,C.pitch,g):C.pitch,(it.fill_opacity==null?0.9:it.fill_opacity)*a)); x.strokeStyle=rgba(col,a); x.lineWidth=it.width||4; x.strokeRect(cx-w/2,cy-h/2+(1-a)*30,w,h); };
  I.board=(x,g,c,it)=>{ // a small board inside a card: same keys as a board graphic, drawn into a box
    const a=vis(c,it,0.5); if(a<=0) return; const sub=Object.assign({},it,{kind:'board',__us:g.__us,__them:g.__them,__usName:g.__usName,__themName:g.__themName,title:it.title||'',subtitle:it.subtitle||'',legend:false});
    const cv=scratch(); const sx=cv.getContext('2d'); sx.clearRect(0,0,W,H); board(sx,sub,c);
    const [cx,cy]=it.pos||[W/2,H/2], w=it.width||900, h=w*(880/1320); x.save(); x.globalAlpha*=a; x.drawImage(cv,300,150,1320,880,cx-w/2,cy-h/2+(1-a)*30,w,h); x.restore(); };
  let scr=null; const scratch=()=>{ if(!scr){ scr=document.createElement('canvas'); scr.width=W; scr.height=H; } return scr; };
  function card(x,g,c){
    if(g.backdrop!==false){ if(!backdrop) backdrop=makeBackdrop(); const ox=120+100*Math.sin(c.t*0.05), oy=70+50*Math.cos(c.t*0.04); x.drawImage(backdrop,-ox,-oy); }
    else { x.fillStyle=C.bg; x.fillRect(0,0,W,H); }
    for(const it of g.items||[]){ const fn=I[it.type]; if(!fn) continue;
      if(it.until!=null&&it.type!=='names'&&it.type!=='people'){ const t1=c.when(it.until); if(c.t>=t1+0.4) continue; if(c.t>t1){ x.save(); x.globalAlpha=1-ease(prog(c.t,t1,0.4)); fn(x,g,c,Object.assign({},it,{until:undefined})); x.restore(); continue; } }
      fn(x,g,c,it); }
    if(g.brand_tag!==false) brandTag(x);
  }

  /* ---------- screenshots ---------- */
  function shot(x,g,c){
    const img=A.images[g.file];
    if(!img){ x.fillStyle=C.bg; x.fillRect(0,0,W,H); x.strokeStyle=C.orange; x.lineWidth=6; x.strokeRect(140,140,W-280,H-280);
      txt(x,'SCREENSHOT SLOT',W/2,330,font(80,'Black'),C.orange,'mm'); txt(x,g.file||'(no picture yet)',W/2,430,font(40,'SemiBold'),C.grey,'mm');
      let y=560; for(const ln of wrap(x,g.capture||'Drop a screenshot on this slide.',font(40,'Medium'),1400)){ txt(x,ln,W/2,y,font(40,'Medium'),C.text,'mm'); y+=60; } return; }
    const PAD=1.08, k=Math.max(W*PAD/img.width,H*PAD/img.height), bw=img.width*k, bh=img.height*k, S=xy=>[xy[0]*k,xy[1]*k];
    const p=easeIO(prog(c.t,0,c.T||8)), z=lerp(1,g.zoom==null?1.25:g.zoom,p), [fx,fy]=g.focus?S(g.focus):[bw/2,bh/2], sw=W/z, sh=H/z;
    const cx=clamp(lerp(bw/2,fx,p),sw/2,bw-sw/2), cy=clamp(lerp(bh/2,fy,p),sh/2,bh-sh/2);
    // the notes live in picture space, so draw picture + notes with one transform
    x.save(); const s=W/sw; x.setTransform(s,0,0,s,-(cx-sw/2)*s,-(cy-sh/2)*s); x.drawImage(img,0,0,bw,bh);
    for(const n of g.notes||[]){ const t0=c.when(n.at), a=vis(c,n); if(a<=0) continue; const col=colour(n.colour,C.orange,g);
      if(n.kind==='ring'){ const [rx0,ry0]=n.size||[46,16], q=back(prog(c.t,t0,0.45)), rx=rx0*q, ry=ry0*q, [px,py]=S(n.pos); ellipse(x,px,py,rx,ry,null,rgba(col,a),5);
        if(n.label){ const [ox,oy]=n.label_offset||[0,-110], lx=px+ox, ly=py+oy; line(x,[[px,oy<0?py-ry:py+ry],[lx,oy<0?ly+22:ly-30]],rgba(col,a*0.8),3); shotLabel(x,lx,ly,n.label,n.sub,col,a); } }
      else if(n.kind==='run'||n.kind==='pass'){ const q=ease(prog(c.t,t0,n.dur==null?1:n.dur)); drawArrow(x,S(n.from),S(n.to),q,rgba(n.kind==='run'?col:colour(n.colour,C.text,g),a),n.kind==='run',8,30,[0,0]); }
      else if(n.kind==='label'){ const [px,py]=S(n.pos); shotLabel(x,px,py,n.label,n.sub,col,a); }
      else if(n.kind==='zone'){ const A_=S(n.from), B_=S(n.to); rect(x,A_[0],A_[1],B_[0],B_[1],rgba(col,(n.fill==null?0.22:n.fill)*a)); x.strokeStyle=rgba(col,0.85*a); x.lineWidth=4; x.strokeRect(Math.min(A_[0],B_[0]),Math.min(A_[1],B_[1]),Math.abs(B_[0]-A_[0]),Math.abs(B_[1]-A_[1])); } }
    x.restore();
  }
  function shotView(g,t,T){   // picture px -> screen px for a screenshot at time t (null when the picture is missing)
    const img=A.images[g.file]; if(!img) return null;
    const PAD=1.08, k=Math.max(W*PAD/img.width,H*PAD/img.height), bw=img.width*k, bh=img.height*k;
    const p=easeIO(prog(t,0,T||8)), z=lerp(1,g.zoom==null?1.25:g.zoom,p), f=g.focus?[g.focus[0]*k,g.focus[1]*k]:[bw/2,bh/2], sw=W/z, sh=H/z;
    const cx=clamp(lerp(bw/2,f[0],p),sw/2,bw-sw/2), cy=clamp(lerp(bh/2,f[1],p),sh/2,bh-sh/2), s=W/sw, ox=cx-sw/2, oy=cy-sh/2;
    return {to:xy=>[(xy[0]*k-ox)*s,(xy[1]*k-oy)*s],from:xy=>[(xy[0]/s+ox)/k,(xy[1]/s+oy)/k],img};
  }
  function shotLabel(x,lx,ly,label,sub,col,a){ const f=font(34,'Black'), fs=font(24,'SemiBold'), bw=Math.max(tw(x,label,f),sub?tw(x,sub,fs):0)+36, bh=50+(sub?34:0);
    rect(x,lx-bw/2,ly-bh+22,lx+bw/2,ly+22,rgba(C.bg,0.85*a)); x.strokeStyle=rgba(col,a); x.lineWidth=3; x.strokeRect(lx-bw/2,ly-bh+22,bw,bh); txt(x,label,lx,ly-bh+47,f,rgba(col,a),'mm'); if(sub) txt(x,sub,lx,ly+2,fs,rgba(C.text,a),'mm'); }

  /* ---------- side by side ---------- */
  function split(x,g,c){
    x.fillStyle=C.bg; x.fillRect(0,0,W,H); const sw=936, sh=624, y0=215, cv=scratch(), sx=cv.getContext('2d');
    for(const [side,x0,key] of [[g.left,16,'left_at'],[g.right,968,'right_at']]){ if(!side) continue; const a=ease(prog(c.t,c.when(g[key]),0.6)); if(a<=0) continue;
      sx.clearRect(0,0,W,H); board(sx,inherit(side,g),c); x.save(); x.globalAlpha=a; x.drawImage(cv,300,150,1320,880,x0,y0+(1-a)*30,sw,sh); x.restore(); }
    const a=ease(prog(c.t,0,0.5)); txt(x,g.title||'',W/2,110,font(56,'Black'),rgba(C.text,a),'mm'); if(g.subtitle) txt(x,g.subtitle,W/2,175,font(30,'Medium'),rgba(C.grey,a),'mm');
    for(const cp of g.captions||[]) text(x,cp.pos||[W/2,H-80],cp.text,font(cp.size||44,'Black'),colour(cp.colour,C.text,g),vis(c,cp));
    brandTag(x);
  }
  function inherit(child,g){ return Object.assign({},child,{__us:g.__us,__them:g.__them,__usName:g.__usName,__themName:g.__themName,title:'',subtitle:''}); }

  /* ---------- end screen (20 s, everything inside YouTube's end-screen safe area) ---------- */
  let esBase=null;
  function endscreen(x,g,c){
    if(!esBase){ const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const e=cv.getContext('2d'); e.fillStyle=C.bg; e.fillRect(0,0,W,H);
      line(e,[[W/2,0],[W/2,H]],'rgba(138,150,144,0.11)',3); for(const y of [H*0.3,H*0.7]) for(let px=0;px<W;px+=60) line(e,[[px,y],[px+30,y]],'rgba(57,255,136,0.1)',3);
      const gr=e.createRadialGradient(480,450,20,480,450,330); gr.addColorStop(0,'rgba(57,255,136,0.33)'); gr.addColorStop(1,'rgba(57,255,136,0)'); e.fillStyle=gr; e.fillRect(0,0,W,H); esBase=cv; }
    x.drawImage(esBase,0,0); const a=ease(c.t/0.8), D=280;
    if(A.logo){ x.save(); x.globalAlpha=a; x.beginPath(); x.arc(480,450+40*(1-a),D/2,0,Math.PI*2); x.clip(); x.drawImage(A.logo,480-D/2-20,450-D/2-20+40*(1-a),D+40,D+40); x.restore(); }
    txt(x,g.heading||'KEEP WATCHING',480,215,font(60,'Black'),rgba(C.text,a),'mm');
    txt(x,g.subscribe||'SUBSCRIBE FOR MORE TACTICS',480,690,font(44,'Black'),rgba(C.green,a),'mm');
    txt(x,g.tagline||'SEE THE GAME BETWEEN THE LINES',480,750,font(30,'Bold'),rgba(C.grey,a),'mm');
    [[1280,225,1820,529],[1280,600,1820,904]].forEach(([x0,y0,x1,y1],i)=>{ const k=ease((c.t-0.2-0.15*i)/0.7); if(k<=0) return; rect(x,x0,y0,x1,y1,rgba(C.pitch,k)); const w=(x1-x0)*k, h=(y1-y0)*k, col=rgba(C.green,0.9*k);
      line(x,[[x0,y0],[x0+w,y0]],col,4); line(x,[[x1,y1],[x1-w,y1]],col,4); line(x,[[x0,y1],[x0,y1-h]],col,4); line(x,[[x1,y0],[x1,y0+h]],col,4);
      txt(x,g['slot'+(i+1)+'_label']||(i?'MORE TACTICS':'WATCH NEXT'),x0,y0-22,font(34,'Black'),rgba(C.text,k),'ls'); });
  }

  /* ---------- public ---------- */
  const KINDS={board,card,shot,split,endscreen};
  function draw(x,g,t,T,cueObj,opts){
    opts=opts||{}; const c=Object.assign({t,T:T||8},cueObj||cue({}));
    const gg=Object.assign({},g,{__us:colour(opts.us||g.us_colour,C.united),__them:colour(opts.them||g.them_colour,C.opp),__usName:g.us_name||opts.usName,__themName:g.them_name||opts.themName});
    x.save(); x.setTransform(x.canvas.width/W,0,0,x.canvas.height/H,0,0); x.globalAlpha=1;
    try{ (KINDS[gg.kind]||card)(x,gg,c); }catch(e){ x.fillStyle=C.bg; x.fillRect(0,0,W,H); txt(x,'This graphic has a mistake: '+e.message,W/2,H/2,font(32,'SemiBold'),C.orange,'mm'); console.warn(e); }
    if(opts.fade!=null&&opts.fade<1){ x.fillStyle=`rgba(0,0,0,${1-clamp(opts.fade)})`; x.fillRect(0,0,W,H); }
    x.restore();
  }
  return {W,H,C,CLUBS,KINDS:Object.keys(KINDS),ITEMS:Object.keys(I),draw,cue,loadFonts,shotView,setCrest,setImage,needs,pitch:P,PX0,PY0,PS,assets:A,clamp,lerp};
})();
if(typeof module!=='undefined') module.exports=YTR;
