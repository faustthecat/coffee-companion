// Coffee Companion: import pouze základních údajů o jedné kávě z její produktové stránky Kofio.
// Neprochází další odkazy, kategorie, recenze ani doporučené produkty.
function decodeEntities(s) {
  return s.replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
}
function textOnly(html) {
  return decodeEntities(html.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ")).trim();
}
const FIELDS = [
  ["Datum pražení", ["Datum pražení"]],
  ["Pražírna", ["Pražírna"]],
  ["Země původu", ["Země původu", "Země"]],
  ["Region", ["Region"]],
  ["Farma / producent", ["Farma", "Producent"]],
  ["Odrůda", ["Odrůda", "Varieta"]],
  ["Zpracování", ["Způsob zpracování", "Zpracování"]],
  ["Nadmořská výška", ["Nadmořská výška"]],
  ["Chuťové tóny", ["Chuťový profil", "Chuťové tóny"]],
  ["Stupeň pražení", ["Stupeň pražení", "Pražení"]],
  ["Doporučené metody", ["Metoda přípravy", "Doporučená příprava", "Použití"]]
];
const NON_COFFEE_LABELS = ["Cena", "Dostupnost", "Skladem", "Hmotnost", "Do košíku", "Související produkty", "Recenze", "Hodnocení", "Doprava"];
function findValue(text, aliases, allLabels) {
  const lower = text.toLocaleLowerCase("cs-CZ");
  let found = -1, label = "";
  for (const alias of aliases) {
    const i = lower.indexOf(alias.toLocaleLowerCase("cs-CZ"));
    if (i >= 0 && (found < 0 || i < found)) { found = i; label = alias; }
  }
  if (found < 0) return "";
  let rest = text.slice(found + label.length).replace(/^\s*[:：–-]?\s*/, "");
  let end = rest.length;
  for (const item of [...allLabels, ...NON_COFFEE_LABELS]) {
    const i = rest.toLocaleLowerCase("cs-CZ").indexOf(item.toLocaleLowerCase("cs-CZ"));
    if (i > 0 && i < end) end = i;
  }
  // Hodnota jednoho pole nikdy nesmí pohltit okolní obsah produktové stránky.
  return rest.slice(0, Math.min(end, 180)).trim().replace(/^[|,;\s]+|[|,;\s]+$/g, "");
}
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const raw = String(req.body?.url || "").trim();
    let url;
    try { url = new URL(raw); } catch { return res.status(400).json({ error: "Zkontroluj adresu Kofio.cz." }); }
    if (url.protocol !== "https:" || !["kofio.cz", "www.kofio.cz"].includes(url.hostname)) return res.status(400).json({ error: "Podporuji pouze produktové odkazy z kofio.cz." });
    if (!/^\/kava\/[^/]+\/\d+\/?$/.test(url.pathname)) return res.status(400).json({ error: "Vlož odkaz na konkrétní kávu z Kofio.cz." });
    // Odstraníme tracking parametry; načítá se pouze tato jedna produktová URL.
    url.search = ""; url.hash = "";
    const response = await fetch(url.toString(), {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; CoffeeCompanion/1.1)", "Accept": "text/html" },
      redirect: "follow", signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) return res.status(502).json({ error: `Kofio vrátilo chybu ${response.status}. Údaje můžeš vložit ručně.` });
    if (!["kofio.cz", "www.kofio.cz"].includes(new URL(response.url).hostname)) return res.status(400).json({ error: "Odkaz přesměroval mimo Kofio.cz." });
    const html = await response.text();
    if (new TextEncoder().encode(html).length > 1_500_000) return res.status(502).json({ error: "Produktová stránka je neobvykle velká. Zkus údaje vložit ručně." });
    const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const name = titleMatch ? textOnly(titleMatch[1]).slice(0, 120) : "";
    const pageText = textOnly(html);
    const allLabels = FIELDS.flatMap(([, aliases]) => aliases);
    const extracted = {};
    for (const [field, aliases] of FIELDS) extracted[field] = findValue(pageText, aliases, allLabels.filter(x => !aliases.includes(x)));
    // Vracíme výhradně povolená kávová metadata. Žádný obecný popis stránky.
    const details = FIELDS.filter(([field]) => extracted[field]).map(([field]) => `${field}: ${extracted[field]}`).join("\n");
    if (!name && !details) return res.status(502).json({ error: "Na stránce se nepodařilo najít údaje o kávě. Zkus je vložit ručně." });
    const roast = extracted["Stupeň pražení"] || "";
    const use = (extracted["Doporučené metody"] || "").toLocaleLowerCase("cs-CZ");
    const method_hint = /espresso/.test(use) ? "Moka pot" : /filtr|filter/.test(use) ? "V60" : "";
    return res.status(200).json({ name, details, roast, method_hint, source: url.toString() });
  } catch (error) {
    return res.status(502).json({ error: "Kofio se nepodařilo načíst. Může dočasně blokovat automatické načítání; údaje můžeš vložit ručně." });
  }
}
