export default{async fetch(req,env){
 const cors={'Access-Control-Allow-Origin':env.ALLOWED_ORIGIN,'Access-Control-Allow-Headers':'Authorization, Content-Type'};
 const reply=(body,status)=>new Response(body,{status,headers:cors});
 if(req.method==='OPTIONS')return reply(null,204);
 if(!env.ACCESS_TOKEN||req.headers.get('Authorization')!=='Bearer '+env.ACCESS_TOKEN)return reply('Unauthorized',401);
 if(req.method!=='POST'||!new URL(req.url).pathname.endsWith('/audio/speech'))return reply('Not found',404);
 const{input,voice,model}=await req.json();
 if(!input||input.length>600||!/^\w+$/.test(voice))return reply('Bad request',400);
 const r=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+voice,{method:'POST',headers:{'xi-api-key':env.ELEVENLABS_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({text:input,model_id:model||'eleven_multilingual_v2'})});
 return new Response(r.body,{status:r.status,headers:{...cors,'Content-Type':r.headers.get('Content-Type')||'audio/mpeg'}});
}}
