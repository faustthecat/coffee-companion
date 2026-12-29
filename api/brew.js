export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: "Na Vercelu chybí OPENAI_API_KEY." });
  const p = req.body || {};
  const schema = {
    type:"object", additionalProperties:false,
    properties:{
      method:{type:"string"}, style:{type:"string"}, summary:{type:"string"},
      coffee_g:{type:"number"}, water_g:{type:"number"}, grind_clicks:{type:"integer"},
      temperature_c:{type:"integer"}, brew_time:{type:"string"}, reason:{type:"string"},
      steps:{type:"array",items:{type:"string"}}, expected_cup:{type:"string"},
      dial_in:{type:"string"}, flavour_notes:{type:"array",items:{type:"string"}}
    },
    required:["method","style","summary","coffee_g","water_g","grind_clicks","temperature_c","brew_time","reason","steps","expected_cup","dial_in","flavour_notes"]
  };
  const instructions = `Jsi zkušený specialty coffee brew scientist a osobní barista. Navrhni proveditelný recept pro domácí vybavení uživatele.
Zohledni skutečně zadané údaje o kávě: původ, odrůdu, zpracování, pražení, chuťové tóny a případně stáří kávy. Pokud údaj chybí, nevymýšlej ho a explicitně uveď nejistotu. Rozliš fakta z popisu a hypotézy.
Vybavení: Moccamaster, Hario V60, moka konvička, vacuum pot, Chemex, Kalita, AeroPress. Mlýnek Timemore Chestnut C3S Max.
Zvol metodu odpovídající objemu, charakteru kávy a cíli. Při explicitně zvolené metodě ji respektuj, ale upozorni na nevhodnou kapacitu. U moka konvičky dávku neurčuj pouze poměrem: vysvětli, že se plní košík po okraj bez pěchování; zvol rozumný odhad a jasně ho označ.
Grind clicks jsou orientační počet kliků od nulového bodu, ne univerzální pravda. Uváděj rozumné startovní hodnoty pro danou metodu a upozorni, že kalibrace konkrétního mlýnku je nutná.
Výstup musí být praktický, v češtině. Dávka a voda musí být konzistentní; u filtrovaných metod drž typicky poměr 1:15 až 1:17, uprav dle zrna a cíle. Teplota 88–97 °C podle pražení a kávy. Nepředstírej vědeckou přesnost. Kroky musí obsahovat konkrétní dávky vody/časování, pokud to metoda umožňuje. Vrátíš pouze JSON podle schématu.`;
  const input = `Vstup uživatele:\n${JSON.stringify(p, null, 2)}`;
  try {
    const allowedModels = new Set(["gpt-6-luna", "gpt-6.1-terra", "gpt-6.2-sol", "gpt-6.3-astra"]);
    const envModel = process.env.OPENAI_MODEL;
    const fallbackModel = allowedModels.has(envModel) ? envModel : "gpt-6.1-terra";
    const requestedModel = typeof p.model === "string" && allowedModels.has(p.model) ? p.model : fallbackModel;
    const response = await fetch("https://api.openai.com/v1/responses", {
      method:"POST",
      headers:{ "Authorization":`Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type":"application/json" },
      body:JSON.stringify({
        model: requestedModel,
        instructions,
        input,
        text:{ format:{ type:"json_schema", name:"coffee_recipe", strict:true, schema } },
        max_output_tokens:1400
      })
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({error:data.error?.message || "OpenAI API request failed"});
    const output = (data.output||[]).flatMap(x=>x.content||[]).find(x=>x.type==="output_text")?.text;
    if (!output) return res.status(502).json({error:"AI nevrátila recept."});
    const recipe=JSON.parse(output);
    if (!Number.isFinite(recipe.coffee_g)||!Number.isFinite(recipe.water_g)||recipe.coffee_g<=0||recipe.water_g<=0) return res.status(502).json({error:"AI vrátila neplatné hodnoty."});
    return res.status(200).json({recipe});
  } catch(e) { return res.status(500).json({error:"Chyba při generování receptu."}); }
}