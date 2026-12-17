/* Into the Half-Space – voice tools for the hands-on editor.
   Route 1 (recommended): you speak a slide in your own words -> ElevenLabs Scribe writes it down ->
     Claude rewrites it as clean British English narration -> you approve the text -> the narrator voice
     (ElevenLabs text to speech) reads all approved slides in one consistent pass, with word timings.
   Route 2 ("keep my delivery"): ElevenLabs voice changer turns your recording into the narrator's voice.
     Your words and timing stay exactly as recorded, grammar included.
   API keys are typed in by you and kept in this browser only (localStorage), never in the project files. */
const YTV=(function(){
  "use strict";
  const EL='https://api.elevenlabs.io';
  const KEYS='ithKeys';
  const GAP=0.3;       // extra silence after each sentence (Robbe likes the longer pauses)
  function keys(){ try{ return Object.assign({eleven:'',anthropic:'',model:'claude-opus-5-5'},JSON.parse(localStorage.getItem(KEYS)||'{}')); }catch(e){ return {eleven:'',anthropic:'',model:'claude-opus-5-5'}; } }
  function setKeys(k){ localStorage.setItem(KEYS,JSON.stringify(Object.assign(keys(),k))); }
  const need=k=>{ const v=keys()[k]; if(!v) throw new Error(k==='eleven'?'Add your ElevenLabs API key first (Settings).':'Add an Anthropic API key first (Settings), or ask Claude in chat.'); return v; };
  async function check(r,what){
    if(r.ok) return r;
    let msg=''; try{ const j=await r.json(); msg=(j.detail&&(j.detail.message||j.detail.status||(typeof j.detail==='string'?j.detail:JSON.stringify(j.detail))))||(j.error&&j.error.message)||JSON.stringify(j); }catch(e){ try{ msg=await r.text(); }catch(e2){} }
    if(r.status===401) msg='the API key was refused. '+msg;
    throw new Error(what+' failed ('+r.status+'): '+String(msg).slice(0,300));
  }

  /* ---------- microphone ---------- */
  function recorder(){
    let rec=null, stream=null, chunks=[], t0=0, ctx=null, an=null;
    return {
      async start(){
        stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
        const type=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported(t))||'';
        rec=new MediaRecorder(stream,type?{mimeType:type,audioBitsPerSecond:128000}:undefined); chunks=[]; rec.ondataavailable=e=>{ if(e.data.size) chunks.push(e.data); };
        rec.start(250); t0=performance.now();
        try{ ctx=new AudioContext(); an=ctx.createAnalyser(); an.fftSize=512; ctx.createMediaStreamSource(stream).connect(an); }catch(e){ an=null; }
      },
      level(){ if(!an) return 0; const a=new Uint8Array(an.fftSize); an.getByteTimeDomainData(a); let m=0; for(const v of a) m=Math.max(m,Math.abs(v-128)); return m/128; },
      seconds(){ return rec?(performance.now()-t0)/1000:0; },
      stop(){ return new Promise(res=>{ if(!rec) return res(null); rec.onstop=()=>{ stream.getTracks().forEach(t=>t.stop()); try{ ctx&&ctx.close(); }catch(e){} const b=new Blob(chunks,{type:rec.mimeType||'audio/webm'}); rec=null; res(b); }; rec.stop(); }); },
      cancel(){ try{ rec&&rec.stop(); }catch(e){} if(stream) stream.getTracks().forEach(t=>t.stop()); try{ ctx&&ctx.close(); }catch(e){} rec=null; },
    };
  }

  /* ---------- ElevenLabs ---------- */
  // speech to text: {text, words:[[word,start,end]]}
  async function transcribe(blob,o){
    o=o||{}; const key=need('eleven');
    const send=async model=>{ const fd=new FormData(); fd.append('file',blob,'recording.'+(/mp4/.test(blob.type)?'m4a':/mpeg|mp3/.test(blob.type)?'mp3':/wav/.test(blob.type)?'wav':'webm')); fd.append('model_id',model); fd.append('timestamps_granularity','word'); fd.append('tag_audio_events','false'); if(o.language!==false) fd.append('language_code',o.language||'en');
      return fetch(EL+'/v1/speech-to-text',{method:'POST',headers:{'xi-api-key':key},body:fd}); };
    let r=await send('scribe_v2'); if(r.status===400||r.status===422) r=await send('scribe_v1');
    const j=await (await check(r,'Transcribing')).json();
    const words=(j.words||[]).filter(w=>w.type==='word'&&w.start!=null).map(w=>[w.text,+w.start.toFixed(3),+w.end.toFixed(3)]);
    return {text:String(j.text||'').trim(),words};
  }
  // text to speech with character timings
  async function tts(text,o){
    const key=need('eleven');
    const body={text,model_id:o.model||'eleven_multilingual_v2',voice_settings:{stability:o.stability==null?0.6:o.stability,similarity_boost:0.75,style:0,use_speaker_boost:true,speed:o.speed||0.97}};
    if(o.prev) body.previous_text=o.prev; if(o.next) body.next_text=o.next;
    const r=await fetch(EL+'/v1/text-to-speech/'+encodeURIComponent(o.voice)+'/with-timestamps?output_format=mp3_44100_128',{method:'POST',headers:{'xi-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(body)});
    const j=await (await check(r,'Recording the voice')).json();
    const bin=atob(j.audio_base64), u8=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i);
    return {mp3:u8.buffer,al:j.alignment||j.normalized_alignment};
  }
  // voice changer: your recording, the narrator's voice
  async function voiceChange(blob,o){
    const key=need('eleven');
    const send=path=>{ const fd=new FormData(); fd.append('audio',blob,'recording.webm'); fd.append('model_id','eleven_multilingual_sts_v2'); fd.append('remove_background_noise','true');
      fd.append('voice_settings',JSON.stringify({stability:0.6,similarity_boost:0.8,style:0,use_speaker_boost:true}));
      return fetch(EL+path+encodeURIComponent(o.voice)+'?output_format=mp3_44100_128',{method:'POST',headers:{'xi-api-key':key},body:fd}); };
    let r=await send('/v1/speech-to-speech/'); if(r.status===404) r=await send('/v1/voice-changer/');
    return (await check(r,'Changing the voice')).arrayBuffer();
  }

  /* ---------- Claude: your spoken English -> narration ---------- */
  const SYSTEM=`You turn a spoken first draft into narration for "Into the Half-Space", a faceless YouTube channel about football tactics. The draft is a transcript of the channel owner speaking a slide in his own words; English is not his first language, so it has grammar mistakes, filler words and restarts.
Rewrite it as natural, clear British English, read later by a calm British narrator voice.
Rules:
- Keep his meaning, his opinions, every fact, number and name. Never add facts, numbers or claims that are not in the draft or the slide notes.
- Teacher-style tone for casual fans and tactics nerds. Short, simple sentences. One number per sentence. Write numbers the way they are spoken ("thirty-four points", "twenty sixteen").
- British spelling (defence, centre, favourite). No headings, lists, stage directions or quotation marks around the whole text.
- Never use the characters "·", "—" or "–".
- Remove filler ("uh", "you know", "so yeah"), repeats and false starts. Keep about the same length as what he meant to say.
- Write player and club names with their normal spelling.
Reply with the narration text only.`;
  async function polish(raw,o){
    o=o||{}; const k=keys(), key=need('anthropic');
    const ctx=[o.title?'Slide: '+o.title:'',o.say?'What the slide should say (his notes): '+o.say:'',o.prev?'The narration just before this slide (for flow, do not repeat it): '+o.prev:'',o.names?'Names in this video: '+o.names:''].filter(Boolean).join('\n');
    const body={model:k.model||'claude-opus-5-5',max_tokens:4000,output_config:{effort:'low'},fallbacks:'default',system:SYSTEM,
      messages:[{role:'user',content:(ctx?ctx+'\n\n':'')+'His spoken draft:\n'+raw}]};
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':key,'anthropic-version':'2026-10-21','anthropic-beta':'server-side-fallback-2026-07-01','anthropic-dangerous-direct-browser-access':'true','content-type':'application/json'},body:JSON.stringify(body)});
    const j=await (await check(r,'Rewriting')).json();
    if(j.stop_reason==='refusal') throw new Error('Claude declined to rewrite this text.');
    return (j.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('').trim().replace(/[·—–]/g,',');
  }

  /* ---------- audio helpers ---------- */
  let dctx=null;
  async function decode(buf){ dctx=dctx||new (window.AudioContext||window.webkitAudioContext)(); return dctx.decodeAudioData(buf.slice(0)); }
  function wav(chans,rate){   // Float32Array[] -> 16-bit PCM WAV blob
    const n=chans[0].length, c=chans.length, b=new ArrayBuffer(44+n*c*2), v=new DataView(b); let p=0;
    const s=x=>{ for(let i=0;i<x.length;i++) v.setUint8(p++,x.charCodeAt(i)); }, u32=x=>{ v.setUint32(p,x,true); p+=4; }, u16=x=>{ v.setUint16(p,x,true); p+=2; };
    s('RIFF'); u32(36+n*c*2); s('WAVE'); s('fmt '); u32(16); u16(1); u16(c); u32(rate); u32(rate*c*2); u16(c*2); u16(16); s('data'); u32(n*c*2);
    for(let i=0;i<n;i++) for(let k=0;k<c;k++){ const x=Math.max(-1,Math.min(1,chans[k][i])); v.setInt16(p,x<0?x*0x8000:x*0x7FFF,true); p+=2; }
    return new Blob([b],{type:'audio/wav'});
  }
  // stitch pieces [[from,to],...] of one decoded buffer, with `gap` seconds of silence after each piece
  function stitch(buf,pieces,gap){
    const r=buf.sampleRate, lens=pieces.map(([a,b])=>Math.max(0,Math.round((b-a)*r))), g=Math.round(gap*r);
    const total=lens.reduce((s,l)=>s+l+g,0), out=new Float32Array(total), src=buf.getChannelData(0); let o=0;
    pieces.forEach(([a],i)=>{ const s0=Math.round(a*r), l=lens[i]; out.set(src.subarray(Math.max(0,s0),Math.min(src.length,s0+l)),o);
      // 8 ms fades so cuts never click
      const f=Math.min(Math.round(0.008*r),l>>1); for(let j=0;j<f;j++){ out[o+j]*=j/f; out[o+l-1-j]*=j/f; } o+=l+g; });
    return {data:out,rate:r};
  }

  /* ---------- the narrator pass ---------- */
  const sentenceEnd=w=>/[.!?]["'\u2019\u201D)]*$/.test(w);
  function respeller(guide){
    const rules=(guide||[]).filter(g=>g&&g.name&&g.tts).sort((a,b)=>b.name.length-a.name.length).map(g=>[new RegExp('(?<![\\w-])'+g.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\w-])','g'),g.tts]);
    return s=>{ s=String(s||''); for(const [rx,t] of rules) s=s.replace(rx,t); return s; };
  }
  // words from the character timings of one take
  function alignWords(al){
    const ch=al.characters||[], st=al.character_start_times_seconds||[], en=al.character_end_times_seconds||[], out=[]; let cur=null;
    for(let i=0;i<ch.length;i++){ if(/\s/.test(ch[i])){ if(cur){ out.push(cur); cur=null; } continue; } if(!cur) cur={w:'',s:st[i],e:en[i]}; cur.w+=ch[i]; cur.e=en[i]; }
    if(cur) out.push(cur); return out;
  }
  /* Record the narration for the given slides in as few takes as possible (max ~4,500 characters each, split
     between slides), then cut each slide out of its take sentence by sentence and add the pauses.
     Returns [{slide, wav (Blob), words:[[w,s,e]], duration}]. onStep(text) reports progress. */
  async function narrate(slides,o){
    const say=respeller(o.pronounce), take=[], takes=[];
    let len=0; for(const s of slides){ const t=say(s.script).trim(); if(!t) continue; if(len&&len+t.length>4500){ takes.push(take.splice(0)); len=0; } take.push({s,t}); len+=t.length+2; }
    if(take.length) takes.push(take);
    const out=[];
    for(let k=0;k<takes.length;k++){
      const tk=takes[k], text=tk.map(x=>x.t).join('\n\n');
      o.onStep&&o.onStep(`Recording take ${k+1} of ${takes.length} (${text.length} characters)…`);
      const {mp3,al}=await tts(text,{voice:o.voice,speed:o.speed,prev:k?takes[k-1].slice(-1)[0].t:'',next:k<takes.length-1?takes[k+1][0].t:''});
      if(o.saveTake) await o.saveTake(k+1,mp3);
      const buf=await decode(mp3), ws=alignWords(al||{});
      let wi=0;
      for(const {s,t} of tk){
        const n=(t.match(/\S+/g)||[]).length, mine=ws.slice(wi,wi+n); wi+=n;
        if(!mine.length) continue;
        const next=ws[wi]; const pieces=[], words=[]; let start=Math.max(0,mine[0].s-0.12), local=0, piece0=start;
        const flush=(endT)=>{ pieces.push([piece0,endT]); local+=endT-piece0+GAP; };
        for(let i=0;i<mine.length;i++){
          const w=mine[i]; words.push([w.w,+(local+w.s-piece0).toFixed(3),+(local+w.e-piece0).toFixed(3)]);
          const last=i===mine.length-1;
          if(last){ const nx=next?next.s:buf.duration; flush(Math.min(buf.duration,Math.min(w.e+0.35,(w.e+nx)/2+0.05))); }
          else if(sentenceEnd(w.w)){ const cut=(w.e+mine[i+1].s)/2; flush(cut); piece0=cut; }
        }
        const st=stitch(buf,pieces,GAP);
        out.push({slide:s,wav:wav([st.data],st.rate),words,duration:st.data.length/st.rate});
      }
    }
    return out;
  }
  // words guessed from the text (about the narrator's pace), for timing graphics before the voice exists
  function estimate(text){
    let t=0; const out=[];
    for(const w of String(text||'').split(/\s+/).filter(Boolean)){ const d=0.03+0.058*w.length; out.push([w,+t.toFixed(3),+(t+d).toFixed(3)]); t+=d; if(/[.?!:]$/.test(w)) t+=0.35; else if(/[,;]$/.test(w)) t+=0.16; }
    return out;
  }
  const credits=slides=>slides.reduce((n,s)=>n+String(s.script||'').length,0);
  return {keys,setKeys,recorder,transcribe,tts,voiceChange,polish,decode,wav,stitch,narrate,respeller,estimate,credits,GAP};
})();
