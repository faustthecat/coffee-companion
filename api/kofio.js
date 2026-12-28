// Vercel serverless function: fetch and extract coffee product details from Kofio.
function decodeEntities(s) {
  return s.replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
}
function textOnly(html) {
  return decodeEntities(html.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ")).trim();
}
function valueAfter(text,label,nextLabels) {
  const start=text.toLowerCase().indexOf(label.toLowerCase()); if(start<0)return "";
  let rest=text.slice(start+label.length).replace(/^\s*[:：]?\s*/,"");
  let end=rest.length;
  for(const next of nextLabels){const i=rest.toLowerCase().indexOf(next.toLowerCase());if(i>=0&&i<end)end=i;}
  return rest.slice(0,end).trim().replace(/^[|,;\s]+|[|,;\s]+$/g,"");
}
export default async function handler(req,res){
 if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});
 try{
  const raw=String(req.body?.url||"").trim();let u;
  try{u=new URL(raw)}catch{return res.status(400).json({error:"Zkontroluj adresu Kofio.cz."});}
  if(u.protocol!=="https:"||!(u.hostname==="kofio.cz"||u.hostname==="www.kofio.cz"))return res.status(400).json({error:"Podporuji pouze produktové odkazy z kofio.cz."});
  if(!/^\/kava\//.test(u.pathname))return res.status(400).json({error:"Vlož odkaz na konkrétní kávu z Kofio.cz."});
  const response=await fetch(u.toString(),{headers:{"User-Agent":"Mozilla/5.0 (compatible; CoffeeCompanion/1.0)","Accept":"text/html"},redirect:"follow",signal:AbortSignal.timeout(12000)});
  if(!response.ok)return res.status(502).json({error:`Kofio vrátilo chybu ${response.status}. Zkus údaje vložit ručně.`});
  if(!["kofio.cz","www.kofio.cz"].includes(new URL(response.url).hostname))return res.status(400).json({error:"Odkaz přesměroval mimo Kofio.cz."});
  const html=await response.text();if(html.length>5_000_000)return res.status(502).json({error:"Stránka je příliš velká."});
  const titleMatch=html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title=titleMatch?textOnly(titleMatch[1]):"";
  const text=textOnly(html);
  const labels=["Datum pražení","Pražírna","Země původu","Region","Odrůda","Použití","Způsob zpracování","Chuťový profil","Stupeň pražení","Metoda přípravy","Nadmořská výška"];
  const vals={};for(let i=0;i<labels.length;i++) vals[labels[i]]=valueAfter(text,labels[i],labels.slice(i+1));
  // Product data may appear in structured JSON or page copy even if a spec row is not exposed.
  const descriptionMatch=text.match(/Tato káva[\s\S]{0,1800}/i);
  const fields=[
    ["Pražírna",vals["Pražírna"]],["Země původu",vals["Země původu"]],["Region",vals["Region"]],
    ["Odrůda",vals["Odrůda"]],["Zpracování",vals["Způsob zpracování"]],["Chuťový profil",vals["Chuťový profil"]],
    ["Pražení",vals["Stupeň pražení"]],["Datum pražení",vals["Datum pražení"]],["Nadmořská výška",vals["Nadmořská výška"]],
    ["Doporučené metody",vals["Metoda přípravy"]]
  ].filter(x=>x[1]).map(([k,v])=>`${k}: ${v}`);
  if(descriptionMatch)fields.push(`Popis: ${descriptionMatch[0]}`);
  const details=fields.join("\n");
  if(!title&&!details)return res.status(502).json({error:"Na stránce se nepodařilo najít údaje o kávě. Zkus je vložit ručně."});
  const roast=vals["Stupeň pražení"]||"";
  const use=(vals["Použití"]||"").toLowerCase();
  const methodHint=/espresso/.test(use)?"Moka pot":/filtr/.test(use)?"V60":"";
  return res.status(200).json({name:title,details,roast,method_hint:methodHint,source:u.toString()});
 }catch(e){return res.status(502).json({error:"Kofio se nepodařilo načíst. Může dočasně blokovat automatické načítání; údaje můžeš vložit ručně."});}
}
