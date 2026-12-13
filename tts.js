const HF='https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46/';
const HELPER='https://cdn.jsdelivr.net/gh/supertone-oss-archive/supertonic@main/web/helper.js';
const VOICES=['F1','F2','F3','F4','F5','M1','M2','M3','M4','M5'];
const FILES=[...['duration_predictor.onnx','text_encoder.onnx','vector_estimator.onnx','vocoder.onnx','tts.json','unicode_indexer.json'].map(f=>'onnx/'+f),...VOICES.map(v=>'voice_styles/'+v+'.json')];
let ttsKey='',ttsAudio=null,ttsRun=0,model_=null,chain=Promise.resolve();
function ttsStop(){ttsRun++;ttsAudio?.pause();ttsAudio=null}
let dbp;const adb=()=>dbp??=new Promise((ok,no)=>{const r=indexedDB.open('tts-audio',1);r.onupgradeneeded=()=>r.result.createObjectStore('a');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const idb=async(mode,f)=>{const d=await adb();return new Promise((ok,no)=>{const t=d.transaction('a',mode),r=f(t.objectStore('a'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})};
const cached=async()=>{const c=await caches.open('tts-model');return(await Promise.all(FILES.map(f=>c.match(HF+f)))).filter(Boolean).length};
async function supertonic(text,lang,voice,speed){
 if(await cached()<FILES.length)throw Error('спочатку завантажте модель');
 model_??=(async()=>{const h=await import(HELPER),base=HF+'onnx';let t;
  try{t=await h.loadTextToSpeech(base,{executionProviders:['webgpu']})}catch{t=await h.loadTextToSpeech(base,{executionProviders:['wasm']})}
  return{h,tts:t.textToSpeech,styles:{}}})().catch(e=>{model_=null;throw e});
 const m=await model_,v=VOICES.includes(voice)?voice:'F1';
 m.styles[v]??=await m.h.loadVoiceStyle([HF+'voice_styles/'+v+'.json']);
 const{wav,duration}=await m.tts.call(text,lang,m.styles[v],8,speed);
 return new Blob([m.h.writeWavFile(wav.slice(0,Math.floor(m.tts.sampleRate*duration[0])),m.tts.sampleRate)],{type:'audio/wav'});
}
async function synth(job){
 const{engine,model,url:u,text,lang,voice,speed}=job;
 const key=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(job))))].join('-');
 const hit=await idb('readonly',s=>s.get(key));if(hit)return hit;
 let blob;
 if(engine==='supertonic'){const next=chain.then(()=>supertonic(text,lang,voice,speed));chain=next.catch(()=>{});blob=await next}
 else{const r=await fetch(u.replace(/\/$/,'')+'/audio/speech',{method:'POST',headers:{'Content-Type':'application/json',...ttsKey&&{Authorization:'Bearer '+ttsKey}},body:JSON.stringify({model,voice,input:text,speed,language:lang})});if(!r.ok)throw Error('API '+r.status);blob=await r.blob()}
 await idb('readwrite',s=>s.put(blob,key));return blob;
}
async function ttsSpeak(p,node,book){
 ttsStop();const run=ttsRun,engine=localStorage.engine,map=Object.fromEntries((localStorage.ttsVoices||'').split('\n').map(l=>l.split('=').map(s=>s.trim())));
 const jobs=p.nodes[node].blocks.filter(x=>x.text).flatMap(x=>{const who=x.who||'NARRATOR',c=chars()[who]||{};
  const lang=localStorage.ttsLang||({ukrainian:'uk',english:'en'}[(p.meta.LANGUAGE||'').toLowerCase()])||(/[іїєґ]/i.test(x.text)?'uk':/[a-z]/i.test(x.text)?'en':'uk');
  const speed=(c.rate??+PROFILES[c.profile??0][1])*(+localStorage.rate||1),voice=map[who]||map.NARRATOR||(engine==='api'?'alloy':'F1');
  return Core.chunks(x.text).map(text=>({book,engine,url:engine==='api'?localStorage.ttsUrl||'':HF,model:engine==='api'?localStorage.ttsModel||'':'supertonic-3',voice,lang,speed,text}))});
 const mark='tts:'+book+':'+node;
 try{for(let i=+localStorage.getItem(mark)||0;i<jobs.length;i++){
  localStorage.setItem(mark,i);
  const blob=await synth(jobs[i]);if(run!==ttsRun)return;
  if(jobs[i+1])synth(jobs[i+1]).catch(()=>{});
  const a=ttsAudio=new Audio(URL.createObjectURL(blob));
  await new Promise((ok,no)=>{a.onended=ok;a.onerror=no;a.play().catch(no)});URL.revokeObjectURL(a.src);
  if(run!==ttsRun)return;
 }localStorage.removeItem(mark)}catch(e){if(run===ttsRun)alert('Озвучення недоступне: '+(e.message||'помилка аудіо')+'. Можна перейти на голос браузера.')}
}
function ttsPage(){
 clear();const out=el('p');
 const select=(label,key,opts,def)=>{const x=el('select',{onchange:()=>localStorage[key]=x.value},...opts.map(([value,textContent])=>el('option',{value,textContent})));x.value=localStorage[key]||def;return el('label',{},label+' ',x)};
 const f=(label,key,tag='input')=>{const i=el(tag,{value:localStorage[key]||'',onchange:()=>localStorage[key]=i.value});return el('label',{},label+' ',i)};
 const key=el('input',{type:'password',value:ttsKey,oninput:()=>ttsKey=key.value});
 const status=async()=>out.textContent=`Supertonic 3: ${await cached()} з ${FILES.length} файлів`;
 const load=async()=>{if(!confirm('Завантажити близько 400 МБ? Модель має ліцензію OpenRAIL-M з обмеженнями використання; проєкт заархівовано.'))return;
  try{const c=await caches.open('tts-model');for(const[i,n]of FILES.entries()){out.textContent=`Завантаження ${i+1}/${FILES.length}: ${n}`;if(!await c.match(HF+n)){const r=await fetch(HF+n);if(!r.ok)throw Error(r.status);await c.put(HF+n,r)}}status()}catch(e){out.textContent='Помилка завантаження: '+e.message}};
 const test=(text,who)=>btn('Тест '+who,()=>{localStorage.removeItem('tts:test:'+who);if((localStorage.engine||'browser')==='browser'){const u=new SpeechSynthesisUtterance(text);u.lang=who;speechSynthesis.speak(u)}else ttsSpeak({meta:{},nodes:{[who]:{blocks:[{text}]}}},who,'test')});
 main.append(btn('Бібліотека',library),
  select('Рушій','engine',[['browser','Голос браузера'],['supertonic','Supertonic 3 (локально, експериментально)'],['api','Зовнішній API']],'browser'),
  select('Мова','ttsLang',[['','Автоматично'],['uk','Українська'],['en','English'],['pl','Polski'],['de','Deutsch'],['fr','Français'],['es','Español']],''),
  f('Голоси, по рядку ID=голос (Supertonic: F1–F5, M1–M5; оповідач NARRATOR)','ttsVoices','textarea'),
  el('div',{className:'bar'},test('Привіт! Це перевірка українського голосу.','uk'),test('Hello! This is an English voice test.','en'),btn('Стоп',ttsStop)),
  el('div',{className:'bar'},btn('Завантажити модель (~400 МБ)',load),btn('Видалити модель',async()=>{await caches.delete('tts-model');model_=null;status()}),btn('Очистити аудіокеш',async()=>{await idb('readwrite',s=>s.clear());out.textContent='Аудіокеш очищено'})),out,
  el('h3',{textContent:'Зовнішній API (текст книги надсилається цьому сервісу)'}),f('Endpoint (…/v1)','ttsUrl'),f('Модель','ttsModel'),el('label',{},'Ключ або токен (не зберігається) ',key));
 status();
}
