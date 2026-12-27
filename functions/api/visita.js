export async function onRequestPost({ request, env }) {
  const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type","Access-Control-Allow-Methods":"POST, OPTIONS"};
  try {
    const body = await request.json().catch(()=>({}));
    const now = new Date();
    const month = now.toISOString().slice(0,7);
    const date = now.toISOString().slice(0,10);
    const hour = now.getUTCHours();
    const slot = hour < 12 ? "Mañana (UTC)" : hour < 17 ? "Tarde (UTC)" : hour < 21 ? "Noche (UTC)" : "Madrugada (UTC)";
    if (env.STATS) {
      const key = `stats:${month}`;
      const data = await env.STATS.get(key, "json") || {visits:0,whatsapp:0,days:{},slots:{}};
      data.visits = (data.visits||0)+1;
      data.days[date] = (data.days[date]||0)+1;
      data.slots[slot] = (data.slots[slot]||0)+1;
      await env.STATS.put(key, JSON.stringify(data), {expirationTtl: 60*60*24*400});
    }
    return new Response(JSON.stringify({ok:true,stored:!!env.STATS}), {headers:{...cors,"Content-Type":"application/json"}});
  } catch (e) { return new Response(JSON.stringify({ok:false}), {status:200,headers:{...cors,"Content-Type":"application/json"}}); }
}
export async function onRequestOptions(){return new Response(null,{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"}})}
