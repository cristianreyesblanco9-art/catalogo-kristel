export async function onRequestPost({ request, env }) {
  const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type","Access-Control-Allow-Methods":"POST, OPTIONS"};
  try {
    const now = new Date(), month = now.toISOString().slice(0,7);
    if (env.STATS) {
      const key = `stats:${month}`;
      const data = await env.STATS.get(key, "json") || {visits:0,whatsapp:0,days:{},slots:{}};
      data.whatsapp = (data.whatsapp||0)+1;
      await env.STATS.put(key, JSON.stringify(data), {expirationTtl: 60*60*24*400});
    }
    return new Response(JSON.stringify({ok:true,stored:!!env.STATS}), {headers:{...cors,"Content-Type":"application/json"}});
  } catch (e) { return new Response(JSON.stringify({ok:false}), {status:200,headers:{...cors,"Content-Type":"application/json"}}); }
}
export async function onRequestOptions(){return new Response(null,{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"}})}
