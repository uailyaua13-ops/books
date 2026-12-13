(()=>{
const MARKS=/^\[(\/?[A-Z_]+)(?::\s*(.*?))?\]$/;
function parse(text){
 const meta={},nodes={},order=[],errors=[],warnings=[];
 let cur=null,choice=null,opt=null,speaker=null,stats=false,n=0,head=true;
 const err=(i,m)=>errors.push(`Line ${i+1}: ${m}`);
 const vars={},items=[],defs={CHARACTER:{},ITEM_DEF:{},QUEST:{}};let def=null;
 const cond=a=>{const c=a.match(/^(?:(has|lacks)\s+(.+)|(.+?)\s*(>=|<=|==|!=|>|<)\s*(-?\d+))$/);return c&&(c[1]?{[c[1]]:c[2]}:{v:c[3],op:c[4],n:+c[5]})};
 const open=(i,id,title,kind)=>{if(nodes[id])err(i,'duplicate ID '+id);nodes[id]={id,title,kind,blocks:[],fx:[]};order.push(id);cur=nodes[id]};
 text.replace(/^\uFEFF/,'').split(/\r?\n/).forEach((raw,i)=>{
  const s=raw.trim();if(!s)return;
  const m=s.match(MARKS);
  if(def&&!m){const v=s.match(/^([^:]+):\s*(.+)$/);if(!v)return err(i,'expected "field: value"');const k=v[1].trim(),x=v[2];
    if(['start','done','fail','when'].includes(k)){def[k]=cond(x);if(!def[k])err(i,'bad condition')}else if(k==='reward')(def.reward??=[]).push(x);else def[k]=x;return}
  if(!m){
   const h=head&&s.match(/^(TITLE|TYPE|COVER|AUTHOR|GENRE|LANGUAGE|DESCRIPTION|BOOKCASE|SHELF):\s*(.*)$/);
   if(h){meta[h[1]]=h[2];return}
   if(stats){const v=s.match(/^([^:]+):\s*(-?\d+)$/);v?vars[v[1].trim()]=+v[2]:err(i,'stat must be "name: number"');return}
   if(opt){opt.text+=(opt.text?' ':'')+s;return}
   if(!cur||choice){err(i,'text outside a chapter, scene, ending or option');return}
   cur.blocks.push(speaker?{t:'say',who:speaker,text:s}:{t:'p',text:s,who:cur.narr});return}
  head=false;const[,k,a='']=m;
  const need=()=>{if(!a)err(i,k+' needs a value');return!a};
  if(defs[k]){if(cur||def)err(i,'previous block is not closed');if(!need())def=defs[k][a]={id:a}}
  else if(k.startsWith('END_')&&defs[k.slice(4)])def=null;
  else if(k==='CHAPTER'||k==='SCENE'){if(cur)err(i,'previous block is not closed');if(!need())open(i,a,k==='CHAPTER'?'Chapter '+a:a,k)}
  else if(k==='ENDING'){if(need())return;const parent=cur;if(parent)parent.goto=a;open(i,a,'Ending',k);cur.parent=parent}
  else if(k==='END_ENDING'){if(cur?.kind!=='ENDING')err(i,'no open ending');else cur=cur.parent}
  else if(k==='END_CHAPTER'||k==='END_SCENE'){if(cur?.kind!==k.slice(4))err(i,k+' does not match an open block');if(choice||speaker)err(i,'choice or dialogue not closed');cur=null}
  else if(k==='STATS')stats=true;else if(k==='END_STATS')stats=false;
  else if(k==='INVENTORY')items.push(...a.split(',').map(x=>x.trim()).filter(Boolean));
  else if(!cur)err(i,k+' must be inside a chapter, scene or ending');
  else if(k==='CHAPTER_TITLE')cur.title=a;
  else if(k==='NARRATOR')cur.narr=a;
  else if(k==='MUSIC'||k==='SOUND')cur.blocks.push({t:k.toLowerCase(),name:a});
  else if(k==='IMAGE')cur.blocks.push({t:'img',name:a});
  else if(k==='S'){if(speaker)err(i,'previous dialogue not closed');speaker=a}
  else if(k==='E'){if(speaker!==a)err(i,'E does not match S:'+speaker);speaker=null}
  else if(k==='CHOICE'){choice={t:'choice',opts:[]};cur.blocks.push(choice)}
  else if(k==='OPTION'){if(!choice)err(i,'OPTION outside CHOICE');else choice.opts.push(opt={id:a,text:''})}
  else if(k==='CONDITION'){const c=a.match(/^(?:(has|lacks)\s+(.+)|(.+?)\s*(>=|<=|==|!=|>|<)\s*(-?\d+))$/);if(!c||!opt)err(i,'bad CONDITION');else opt.cond=c[1]?{[c[1]]:c[2]}:{v:c[3],op:c[4],n:+c[5]}}
  else if(k==='GOTO'){if(opt){opt.goto=a;opt=null}else cur.goto=a}
  else if(k==='END_CHOICE'){if(!choice?.opts.length)err(i,'empty or unopened CHOICE');else if(choice.opts.some(o=>!o.goto||!o.text))err(i,'every OPTION needs text and GOTO');choice=opt=null}
  else if(k==='SET'){const v=a.match(/^(.+?)\s*(\+=|-=|=)\s*(-?\d+)$/);v?cur.fx.push({v:v[1],op:v[2],n:+v[3]}):err(i,'SET format: name += 1')}
  else if(k==='ITEM'){/^[+-]./.test(a)?cur.fx.push({item:a.slice(1),add:a[0]==='+'}):err(i,'ITEM format: +Name or -Name')}
  else if(k==='EVOLVE'){const v=a.match(/^(.+?)\s*>=\s*(\d+)\s*->\s*(.+)$/);v?cur.fx.push({from:v[1],n:+v[2],to:v[3]}):err(i,'EVOLVE format: Skill >= 3 -> New Skill')}
  else warnings.push(`Line ${i+1}: unsupported marker ${k}`);
 });
 for(const k of['TITLE','TYPE','COVER'])if(!meta[k])errors.push('Missing header '+k);
 if(meta.TYPE&&!['STANDARD','INTERACTIVE','LIVE_STORY'].includes(meta.TYPE))errors.push('Unknown TYPE');
 if(cur||choice||speaker||stats||def)errors.push('File ends with an unclosed block');
 if(!order.length)errors.push('Book has no chapters or scenes');
 for(const id of order){const d=nodes[id];delete d.parent;
  for(const g of[d.goto,...d.blocks.flatMap(b=>b.opts?.map(o=>o.goto)||[])])if(g&&!nodes[g])errors.push(`${id}: target ${g} does not exist`)}
 const chap=order.filter(id=>nodes[id].kind==='CHAPTER');
 chap.forEach((id,i)=>{const d=nodes[id];if(!d.goto&&!d.blocks.some(b=>b.opts))d.goto=chap[i+1]});
 const start=nodes.START?'START':order[0];
 return{meta,nodes,order,start,vars,items,defs,errors,warnings};
}
const T=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc=u=>{let c=~0;for(const b of u)c=T[(c^b)&255]^(c>>>8);return~c>>>0};
async function zip(files){
 const out=[],dir=[];let off=0,len=0;
 const rec=(a)=>{const b=[];for(const[v,s]of a)for(let i=0;i<s;i++)b.push(v>>>(8*i)&255);return new Uint8Array(b)};
 for(const[name,data]of files){
  const nm=new TextEncoder().encode(name),u=new Uint8Array(await new Blob([data]).arrayBuffer());
  const common=[[20,2],[0x800,2],[0,2],[0,4],[crc(u),4],[u.length,4],[u.length,4],[nm.length,2],[0,2]];
  out.push(rec([[0x04034b50,4],...common]),nm,u);
  const c=rec([[0x02014b50,4],[20,2],...common,[0,2],[0,2],[0,2],[0,4],[off,4]]);
  dir.push(c,nm);len+=c.length+nm.length;off+=30+nm.length+u.length;
 }
 const n=files.length;
 return new Blob([...out,...dir,rec([[0x06054b50,4],[0,4],[n,2],[n,2],[len,4],[off,4],[0,2]])]);
}
async function unzip(blob){
 const buf=await blob.arrayBuffer(),d=new DataView(buf),files={};
 let e=buf.byteLength-22;while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw Error('Not a ZIP file');
 let p=d.getUint32(e+16,true);
 for(let i=d.getUint16(e+10,true);i>0;i--){
  const method=d.getUint16(p+10,true),size=d.getUint32(p+20,true),nl=d.getUint16(p+28,true),lo=d.getUint32(p+42,true);
  const name=new TextDecoder().decode(new Uint8Array(buf,p+46,nl));
  p+=46+nl+d.getUint16(p+30,true)+d.getUint16(p+32,true);
  if(name.endsWith('/'))continue;
  let data=new Blob([new Uint8Array(buf,lo+30+d.getUint16(lo+26,true)+d.getUint16(lo+28,true),size)]);
  if(method===8)data=await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  else if(method)throw Error('Unsupported ZIP compression');
  files[name]=data;
 }
 return files;
}
function effects(node,st){
 for(const f of node.fx){
  if(f.v){const o=st.vars[f.v]||0;st.vars[f.v]=f.op==='='?f.n:f.op==='+='?o+f.n:o-f.n}
  else if(f.item){st.items=st.items.filter(x=>x!==f.item);if(f.add)st.items.push(f.item)}
  else if((st.vars[f.from]||0)>=f.n){st.vars[f.to]=st.vars[f.from];delete st.vars[f.from]}
 }
}
const allowed=(c,st)=>!c||(c.has?st.items.includes(c.has):c.lacks?!st.items.includes(c.lacks):{'>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'>':(a,b)=>a>b,'<':(a,b)=>a<b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b}[c.op](st.vars[c.v]||0,c.n));
const slots={
 ensure(b){if(b.slots?.length)return;b.slots=[{name:'Проходження 1',time:Date.now(),state:structuredClone(b.state)},...(b.marks||[]).map(m=>({name:m.label,time:Date.now(),state:m.state}))];b.cur=0;b.marks=[]},
 sync(b){const s=b.slots?.[b.cur];if(s&&b.state){s.state=structuredClone(b.state);s.time=Date.now()}},
 load(b,i){b.cur=i;b.state=structuredClone(b.slots[i].state)},
 add(b,s,p){const x=s?.state;if(!p.nodes[x?.node]||!Array.isArray(x.items)||!x.vars||!Array.isArray(x.found))throw Error('Слот не підходить до цієї книги');b.slots.push({name:String(s.name||'Слот'),time:Date.now(),state:structuredClone(x)})},
 remove(b,i){b.slots.splice(i,1);if(i===b.cur)slots.load(b,0);else if(i<b.cur)b.cur--}
};
function graph(p){
 const edges=p.order.flatMap(id=>{const n=p.nodes[id],o=n.blocks.flatMap(x=>x.opts||[]);return o.length?o.map(o=>({from:id,to:o.goto,text:o.text,cond:o.cond})):n.goto?[{from:id,to:n.goto}]:[]});
 const level={[p.start]:0},q=[p.start];
 for(const id of q)for(const e of edges)if(e.from===id&&!(e.to in level)){level[e.to]=level[id]+1;q.push(e.to)}
 return{edges,level,unreachable:p.order.filter(id=>!(id in level))};
}
function effective(p,st){const vars={...st.vars};
 for(const id of Object.values(st.eq||{})){const m=st.items.includes(id)&&p.defs.ITEM_DEF[id]?.bonus?.match(/^(.+?)\s+([+-]?\d+)$/);if(m)vars[m[1]]=(vars[m[1]]||0)+ +m[2]}
 return{vars,items:st.items}}
function quests(p,st){st.q??={};
 for(const q of Object.values(p.defs.QUEST)){const e=effective(p,st);
  if(!st.q[q.id]&&allowed(q.start,e))st.q[q.id]='active';
  if(st.q[q.id]!=='active')continue;
  if(q.fail&&allowed(q.fail,e))st.q[q.id]='failed';
  else if(q.done&&allowed(q.done,e)){st.q[q.id]='done';
   effects({fx:(q.reward||[]).map(r=>{const m=r.match(/^(.+?)\s*(\+=|-=|=)\s*(-?\d+)$/);return m?{v:m[1],op:m[2],n:+m[3]}:{item:r.replace(/^\+/,''),add:true}})},st)}
 }}
function chunks(text,max=280){const out=[''];for(const s of text.match(/[^.!?…]+[.!?…]*\s*/g)||[text])for(const w of s.length>max?s.split(/(?<=\s)/):[s]){if(out.at(-1)&&(out.at(-1)+w).length>max)out.push('');out[out.length-1]+=w}return out.map(s=>s.trim()).filter(Boolean)}
globalThis.Core={chunks,effective,quests,slots,graph,parse,zip,unzip,effects,allowed};
})();
