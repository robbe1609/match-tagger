/* Into the Half-Space – timeline, preview player and MP4 export (all in the browser).
   Same rules as the old Python build (assemble.py): each slide lasts as long as its narration plus 0.6 s
   (or `hold` seconds when it has no narration), a slide can show several graphics one after the other
   (graphic.start = the phrase where it takes over), and every graphic dips to black for 0.25 s at its edges.
   Export: WebCodecs (H.264 + AAC) into an .mp4 written straight into the video folder. Chrome or Edge. */
const YTX=(function(){
  "use strict";
  const PAUSE=0.6, FADE=0.25, FPS=30, W=1920, H=1080;

  /* timeline: [{slide, t0, dur, words, audio, gfx:[{g, start, end, cue}]}] + total */
  function timeline(d,opt){
    opt=opt||{}; const respell=YTV.respeller((d.voice||{}).pronounce), out=[]; let t=0;
    for(const s of d.slides||[]){
      if(s.skip) continue;
      const real=s.audio&&Array.isArray(s.words)&&s.words.length, words=(real?s.words:YTV.estimate(respell(s.script))).map(w=>[w[0],w[1]]);
      let dur;
      if(s.hold) dur=+s.hold; else if(real) dur=(s.audioDuration||(s.words[s.words.length-1][2]+0.3))+PAUSE; else dur=words.length?YTV.estimate(respell(s.script)).slice(-1)[0][2]+PAUSE:4;
      const gs=(s.graphics&&s.graphics.length?s.graphics:[{kind:'card',items:[{type:'text',text:s.title||'',pos:[960,540],size:80,weight:'Black',at:0.1}]}]);
      const base=YTR.cue({words,respell}); const starts=gs.map((g,i)=>i===0?0:Math.max(0,Math.min(dur,base.when(g.start,0))));
      const gfx=gs.map((g,i)=>({g,start:starts[i],end:i<gs.length-1?Math.max(starts[i],starts[i+1]):dur,cue:YTR.cue({words,offset:starts[i],respell,missing:opt.missing})}));
      out.push({slide:s,t0:t,dur,words,real,gfx}); t+=dur;
    }
    out.total=t; return out;
  }
  function at(tl,T){ let lo=0; for(let i=0;i<tl.length;i++){ if(T<tl[i].t0+tl[i].dur){ lo=i; break; } lo=i; } const sl=tl[lo]; if(!sl) return null; const lt=T-sl.t0;
    let g=sl.gfx[0]; for(const x of sl.gfx) if(lt>=x.start) g=x; return {sl,g,lt}; }
  function drawAt(x,tl,T,o){
    const p=at(tl,T); if(!p){ x.fillStyle='#000'; x.fillRect(0,0,x.canvas.width,x.canvas.height); return; }
    const {g,lt}=p, gt=lt-g.start, len=g.end-g.start, fade=Math.min(1,gt/FADE,(len-gt)/FADE);
    YTR.draw(x,g.g,gt,len,g.cue,Object.assign({fade:Math.max(0,fade)},o));
  }

  /* ---------- audio ---------- */
  const bufs={};   // path+mtime -> AudioBuffer
  async function audioFor(s,load){
    if(!s.audio) return null; const f=await load(s.audio); if(!f) return null; const k=s.audio+'@'+f.lastModified+'/'+f.size;
    if(!bufs[k]) bufs[k]=await YTV.decode(await f.arrayBuffer()); return bufs[k];
  }

  /* ---------- preview player ---------- */
  function player(canvas,getTl,load,opts){
    const x=canvas.getContext('2d'); let ac=null, srcs=[], playing=false, startAt=0, offset=0, raf=0, onTime=null;
    const now=()=>playing?ac.currentTime-startAt:offset;
    function frame(){ const tl=getTl(); const T=Math.min(now(),tl.total-0.001); drawAt(x,tl,T,opts&&opts()); if(onTime) onTime(T,tl.total); if(playing){ if(T>=tl.total-0.01){ pause(); return; } raf=requestAnimationFrame(frame); } }
    async function play(){
      if(playing) return; const tl=getTl(); if(offset>=tl.total-0.05) offset=0;
      ac=ac||new AudioContext(); await ac.resume(); playing=true; startAt=ac.currentTime-offset; srcs=[];
      for(const sl of tl){ if(sl.t0+sl.dur<offset) continue; const b=await audioFor(sl.slide,load).catch(()=>null); if(!b||!playing) continue;
        const n=ac.createBufferSource(); n.buffer=b; n.connect(ac.destination); const when=startAt+sl.t0; const into=Math.max(0,offset-sl.t0);
        if(into<b.duration){ n.start(Math.max(ac.currentTime,when),into); srcs.push(n); } }
      cancelAnimationFrame(raf); raf=requestAnimationFrame(frame);
    }
    function pause(){ if(!playing) return; offset=now(); playing=false; srcs.forEach(n=>{ try{ n.stop(); }catch(e){} }); srcs=[]; cancelAnimationFrame(raf); frame(); }
    function seek(T){ const was=playing; if(was) pause(); offset=Math.max(0,T); frame(); if(was) play(); }
    return {play,pause,seek,toggle:()=>playing?pause():play(),draw:frame,get playing(){ return playing; },get time(){ return now(); },set onTime(f){ onTime=f; },stop:()=>{ pause(); }};
  }

  /* ---------- export ---------- */
  function supported(){ return typeof window.VideoEncoder==='function'&&typeof window.AudioEncoder==='function'&&typeof Mp4Muxer!=='undefined'; }
  async function pickVideo(){
    for(const codec of ['avc1.640028','avc1.4d0028','avc1.42e028']) for(const hw of ['prefer-hardware','no-preference']){
      const c={codec,width:W,height:H,bitrate:12e6,framerate:FPS,hardwareAcceleration:hw,avc:{format:'avc'}};
      try{ if((await VideoEncoder.isConfigSupported(c)).supported) return c; }catch(e){} }
    throw new Error('This browser cannot encode H.264 video. Use Chrome or Edge on a computer.');
  }
  async function pickAudio(){
    for(const [codec,mux] of [['mp4a.40.2','aac'],['opus','opus']]){ const c={codec,sampleRate:48000,numberOfChannels:2,bitrate:192000};
      try{ if((await AudioEncoder.isConfigSupported(c)).supported) return [c,mux]; }catch(e){} }
    throw new Error('This browser cannot encode audio.');
  }
  /* writable: FileSystemWritableFileStream. o.onProgress(fraction, text). o.cancelled() -> true to stop. */
  async function exportMp4(d,load,writable,o){
    o=o||{}; const tl=timeline(d), total=tl.total, frames=Math.ceil(total*FPS);
    const vcfg=await pickVideo(), [acfg,amux]=await pickAudio();
    o.onProgress&&o.onProgress(0,'Mixing the voiceover…');
    const off=new OfflineAudioContext(2,Math.ceil(total*48000)+48000,48000);
    for(const sl of tl){ const b=await audioFor(sl.slide,load).catch(()=>null); if(!b) continue; const n=off.createBufferSource(); n.buffer=b; n.connect(off.destination); n.start(sl.t0); }
    const mix=await off.startRendering();
    const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.FileSystemWritableFileStreamTarget(writable),video:{codec:'avc',width:W,height:H,frameRate:FPS},audio:{codec:amux,numberOfChannels:2,sampleRate:48000},fastStart:false,firstTimestampBehavior:'offset'});
    let err=null;
    const venc=new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m),error:e=>{ err=e; }}); venc.configure(vcfg);
    const aenc=new AudioEncoder({output:(c,m)=>muxer.addAudioChunk(c,m),error:e=>{ err=e; }}); aenc.configure(acfg);
    // audio first (fast), in 20 ms blocks
    const L=mix.getChannelData(0), R=mix.getChannelData(1), N=Math.ceil(total*48000), step=960;
    for(let i=0;i<N;i+=step){ const n=Math.min(step,N-i), pl=new Float32Array(n*2); pl.set(L.subarray(i,i+n),0); pl.set(R.subarray(i,i+n),n);
      const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i/48000*1e6),data:pl}); aenc.encode(ad); ad.close(); }
    await aenc.flush();
    const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const x=cv.getContext('2d',{alpha:false});
    const t0=performance.now();
    for(let f=0;f<frames;f++){
      if(err) throw err; if(o.cancelled&&o.cancelled()){ try{ venc.close(); }catch(e){} throw new Error('cancelled'); }
      drawAt(x,tl,f/FPS,o.drawOpts);
      const vf=new VideoFrame(cv,{timestamp:Math.round(f*1e6/FPS),duration:Math.round(1e6/FPS)}); venc.encode(vf,{keyFrame:f%(FPS*2)===0}); vf.close();
      while(venc.encodeQueueSize>6) await new Promise(r=>setTimeout(r,2));
      if(f%15===0){ const el=(performance.now()-t0)/1000, rate=(f+1)/el, left=(frames-f)/rate; o.onProgress&&o.onProgress(f/frames,`Frame ${f} of ${frames} · about ${Math.ceil(left/60)} min left`); await new Promise(r=>setTimeout(r,0)); }
    }
    await venc.flush(); if(err) throw err; muxer.finalize(); await writable.close();
    o.onProgress&&o.onProgress(1,'Done'); return {seconds:total,frames};
  }
  return {timeline,at,drawAt,player,exportMp4,supported,audioFor,PAUSE,FADE,FPS};
})();
