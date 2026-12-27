export async function onRequestGet({ request, env }) {
  const auth = request.headers.get("Authorization") || "";
  if (!env.PANEL_PASSWORD) return Response.json({error:"Falta configurar PANEL_PASSWORD en las variables de entorno de Pages."},{status:503});
  if (auth !== `Bearer ${env.PANEL_PASSWORD}`) return Response.json({error:"Contraseña incorrecta."},{status:401});
  if (!env.STATS) return Response.json({error:"Falta enlazar el namespace KV STATS en Cloudflare Pages."},{status:503});

  const listed = await env.STATS.list({prefix:"stats:"});
  const months = [];
  const out = {totalVisits:0,totalWhatsApp:0,totalUniqueVisitors:0,events:{},plans:{},days:{},slots:{},months:[]};
  for (const k of listed.keys) {
    const d = await env.STATS.get(k.name,"json");
    if (!d) continue;
    const month = k.name.slice(6);
    const events = d.events || {};
    const interactions = (events.wizard_start||0)+(events.wizard_complete||0)+(events.whatsapp_click||0)+(events.plan_selected||0);
    const row = {
      month, visits:d.visits||0, uniqueVisitors:d.uniqueVisitors||0,
      whatsapp:d.whatsapp||0, starts:events.wizard_start||0,
      completed:events.wizard_complete||0, abandoned:events.wizard_abandon||0,
      selections:events.plan_selected||0, interactions,
      days:d.days||{}, slots:d.slots||{}, plans:d.plans||{}
    };
    months.push(row);
    out.totalVisits += row.visits;
    out.totalWhatsApp += row.whatsapp;
    out.totalUniqueVisitors += row.uniqueVisitors;
    for (const [name,count] of Object.entries(events)) out.events[name]=(out.events[name]||0)+count;
    for (const [name,count] of Object.entries(d.plans||{})) out.plans[name]=(out.plans[name]||0)+count;
    for (const [name,count] of Object.entries(d.days||{})) out.days[name]=(out.days[name]||0)+count;
    for (const [name,count] of Object.entries(d.slots||{})) out.slots[name]=(out.slots[name]||0)+count;
  }
  const leadList = await env.STATS.list({prefix:"lead:", limit:200});
  const leads = [];
  for (const item of leadList.keys) {
    const lead = await env.STATS.get(item.name, "json");
    if (lead && lead.consent === true) leads.push(lead);
  }
  leads.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  out.leads = leads.slice(0,200);
  out.totalLeads = leads.length;
  months.sort((a,b)=>a.month.localeCompare(b.month));
  const totalInteractions = months.reduce((s,m)=>s+m.interactions,0);
  const maxInteractions = Math.max(0,...months.map(m=>m.interactions));
  for (const m of months) {
    m.sharePercent = totalInteractions ? +(m.interactions/totalInteractions*100).toFixed(1) : 0;
    m.comparisonPercent = maxInteractions ? +(m.interactions/maxInteractions*100).toFixed(1) : 0;
  }
  const currentMonth = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Managua",year:"numeric",month:"2-digit"}).format(new Date());
  out.currentMonthVisits = months.find(m=>m.month===currentMonth)?.visits || 0;
  out.currentMonth = months.find(m=>m.month===currentMonth) || {month:currentMonth,visits:0,uniqueVisitors:0,whatsapp:0,starts:0,completed:0,abandoned:0,selections:0,interactions:0,sharePercent:0,comparisonPercent:0,days:{},slots:{},plans:{}};
  out.months = months;
  out.totalInteractions = totalInteractions;
  out.bestMonth = months.reduce((best,m)=>!best || m.interactions>best.interactions?m:best,null);
  return Response.json(out);
}
