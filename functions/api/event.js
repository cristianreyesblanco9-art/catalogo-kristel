const ALLOWED = new Set(["page_view","wizard_start","wizard_abandon","wizard_complete","whatsapp_click","plan_selected"]);
function localParts(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Managua", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", hourCycle: "h23"
  }).formatToParts(date);
  const get = (t) => parts.find(p => p.type === t)?.value || "";
  return { month: `${get("year")}-${get("month")}`, day: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}
function slotFor(hour) {
  return hour < 6 ? "Madrugada" : hour < 12 ? "Mañana" : hour < 18 ? "Tarde" : "Noche";
}
export async function onRequestPost({ request, env }) {
  try {
    if (!env.STATS) return Response.json({ok:false,error:"STATS no está enlazado."},{status:503});
    const body = await request.json().catch(() => ({}));
    const type = String(body.type || "");
    if (!ALLOWED.has(type)) return Response.json({ok:false,error:"Evento no permitido."},{status:400});
    const now = new Date();
    const {month,day,hour} = localParts(now);
    const key = `stats:${month}`;
    const data = await env.STATS.get(key,"json") || {
      visits:0, whatsapp:0, days:{}, slots:{}, events:{}, plans:{}, uniqueVisitors:0
    };
    data.events ||= {}; data.days ||= {}; data.slots ||= {}; data.plans ||= {};
    data.events[type] = (data.events[type] || 0) + 1;
    if (type === "page_view") {
      data.visits = (data.visits || 0) + 1;
      data.days[day] = (data.days[day] || 0) + 1;
      const slot = slotFor(hour);
      data.slots[slot] = (data.slots[slot] || 0) + 1;
      const visitorId = String(body.visitorId || "").slice(0,100);
      if (visitorId) {
        const uniqueKey = `unique:${month}:${visitorId}`;
        const seen = await env.STATS.get(uniqueKey);
        if (!seen) {
          await env.STATS.put(uniqueKey,"1",{expirationTtl:60*60*24*400});
          data.uniqueVisitors = (data.uniqueVisitors || 0) + 1;
        }
      }
    }
    if (type === "whatsapp_click") data.whatsapp = (data.whatsapp || 0) + 1;
    if (type === "plan_selected") {
      const d = body.details || {};
      const label = `${String(d.mbps || "—")} Mbps`;
      data.plans[label] = (data.plans[label] || 0) + 1;
    }
    await env.STATS.put(key,JSON.stringify(data),{expirationTtl:60*60*24*400});
    return Response.json({ok:true});
  } catch (e) {
    return Response.json({ok:false,error:"No se pudo guardar el evento."},{status:500});
  }
}
export async function onRequestOptions() {
  return new Response(null,{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"}});
}
