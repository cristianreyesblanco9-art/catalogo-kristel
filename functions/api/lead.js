function clean(value, max=180) {
  return String(value ?? "").trim().slice(0, max);
}
export async function onRequestPost({ request, env }) {
  try {
    if (!env.STATS) return Response.json({ok:false,error:"STATS no está enlazado."},{status:503});
    const body = await request.json().catch(()=>null);
    if (!body || body.consent !== true) return Response.json({ok:false,error:"Se requiere autorización del cliente."},{status:400});
    const name = clean(body.name,120), neighborhood = clean(body.neighborhood,120);
    if (!name || !neighborhood) return Response.json({ok:false,error:"Falta nombre o barrio."},{status:400});
    const channel = body.channel === "claro" ? "Claro" : "TIGO";
    const offer = body.offer && typeof body.offer === "object" ? body.offer : {};
    const answers = body.answers && typeof body.answers === "object" ? body.answers : {};
    const now = new Date();
    const id = crypto.randomUUID();
    const lead = {
      id, createdAt: now.toISOString(), name, neighborhood,
      address: clean(body.address,240),
      location: body.location && Number.isFinite(Number(body.location.lat)) && Number.isFinite(Number(body.location.lon))
        ? {lat:Number(body.location.lat),lon:Number(body.location.lon),accuracy:Number(body.location.accuracy)||null} : null,
      channel,
      offer: {
        name:clean(offer.name,100), group:clean(offer.group,80),
        mbps:clean(offer.mbps,20), monthlyTotal:Number(offer.monthlyTotal)||0,
        addon:clean(offer.addon,100)
      },
      answers: {
        devices:clean(answers.devices,40), tvCount:clean(answers.tvCount,20),
        tvTypes:Array.isArray(answers.tvTypes)?answers.tvTypes.slice(0,8).map(x=>clean(x,40)):[],
        camera:clean(answers.camera,20), cameraCount:clean(answers.cameraCount,20),
        resolution:clean(answers.resolution,20),
        usage:Array.isArray(answers.usage)?answers.usage.slice(0,10).map(x=>clean(x,80)):[],
        hasTigo:clean(answers.hasTigo,30)
      },
      consent:true, source:"catalogo-asesor.pages.dev", status:"Nuevo"
    };
    const key = `lead:${now.toISOString().slice(0,10)}:${id}`;
    await env.STATS.put(key, JSON.stringify(lead), {expirationTtl:60*60*24*365});
    return Response.json({ok:true,id});
  } catch (e) {
    return Response.json({ok:false,error:"No se pudo guardar la solicitud."},{status:500});
  }
}
export async function onRequestOptions() {
  return new Response(null,{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"}});
}
