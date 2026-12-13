require('../core.js');const fs=require('fs'),a=require('assert');
const load=n=>Core.parse(fs.readFileSync(__dirname+'/../samples/'+n+'.txt','utf8'));
(async()=>{
 for(const n of['standard','interactive','live','rpg']){const p=load(n);a.deepEqual([p.errors,p.warnings],[[],[]],n)}
 const i=load('interactive');a.equal(i.nodes.FOREST.goto,'CLEARING');a.equal(i.order.filter(x=>i.nodes[x].kind==='ENDING').length,4);
 const p=load('live'),st={vars:{...p.vars},items:[...p.items]},c=p.nodes.START.blocks.find(b=>b.opts).opts[1].cond;
 a(!Core.allowed(c,st));Core.effects(p.nodes.PRACTICE,st);Core.effects(p.nodes.PRACTICE,st);a(Core.allowed(c,st));
 Core.effects({fx:[{item:'Key',add:true},{item:'Old Broom',add:false}]},st);a.deepEqual(st.items,['Key']);
 a(Core.parse('TITLE: x\nTYPE: BAD\nCOVER: 0\n[SCENE: A]\n[GOTO: NO]').errors.length>=3);
 const z=await Core.unzip(await Core.zip([['Книга/book.txt','Привіт']]));a.equal(await z['Книга/book.txt'].text(),'Привіт');
 const b={state:{node:'START',vars:{},items:[],found:[]},marks:[]};Core.slots.ensure(b);Core.slots.add(b,b.slots[0],p);
 Core.slots.load(b,1);b.state.items.push('X');Core.slots.sync(b);a.deepEqual(b.slots[0].state.items,[]);
 a.throws(()=>Core.slots.add(b,{state:{node:'NO'}},p));Core.slots.remove(b,1);a.equal(b.cur,0);
 const g=Core.graph(load('rpg'));a.deepEqual(g.unreachable,[]);a(g.edges.some(e=>e.cond?.lacks));
 const r=Core.parse('TITLE: q\nTYPE: LIVE_STORY\nCOVER: 0\n[ITEM_DEF: Ring]\nslot: hand\nbonus: power 2\n[END_ITEM_DEF]\n[QUEST: w]\ndone: power >= 2\nreward: Medal\n[END_QUEST]\n[SCENE: START]\nx\n[END_SCENE]');a.deepEqual(r.errors,[]);
 const s={vars:{},items:['Ring'],eq:{}};Core.quests(r,s);a.equal(s.q.w,'active');s.eq.hand='Ring';Core.quests(r,s);a.equal(s.q.w,'done');a(s.items.includes('Medal'));
 const long=Core.chunks('Речення номер один. '.repeat(40));a(long.length>1&&long.every(s=>s.length<=280));a.equal(long.join(' '),'Речення номер один. '.repeat(40).trim());
 console.log('unit: OK');
})().catch(e=>{console.error(e);process.exit(1)});
