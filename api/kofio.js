// Coffee Companion – cílený import metadat z jediné produktové stránky Kofio.
// Důležité: nikdy nehledáme hodnoty v celém textu stránky. Nejprve izolujeme
// produktový blok metadat mezi „Datum pražení“ a popisem / doporučenými produkty.

function decodeEntities(s) {
  return s
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  ).replace(/[\u00a0\s]+/g, " ").trim();
}

const META_FIELDS = [
  { key: "Datum pražení", label: "Datum pražení", aliases: ["Datum pražení"] },
  { key: "Pražírna", label: "Pražírna", aliases: ["Pražírna"] },
  { key: "Země původu", label: "Země původu", aliases: ["Země původu"] },
  { key: "Region", label: "Region", aliases: ["Region"] },
  { key: "Odrůda", label: "Odrůda", aliases: ["Odrůda", "Varieta"] },
  { key: "Použití", label: "Použití", aliases: ["Použití"] },
  { key: "Zpracování", label: "Zpracování", aliases: ["Způsob zpracování", "Zpracování"] },
  { key: "Přidané přísady", label: "Přidané přísady", aliases: ["Přidané přísady"] },
  { key: "Chuťové tóny", label: "Chuťový profil", aliases: ["Chuťový profil", "Chuťové tóny"] },
  { key: "Stupeň pražení", label: "Stupeň pražení", aliases: ["Stupeň pražení"] },
  { key: "Doporučené metody", label: "Metoda přípravy", aliases: ["Metoda přípravy"] }
];

const INVALID_VALUES = new Set([
  "datum", "pražírna", "země", "region", "odrůda", "varieta", "zpracování",
  "chuťový profil", "stupeň pražení", "metoda přípravy", "použití",
  "podle pražírny", "podle přípravy", "podle původu", "podle zpracování"
]);

function cleanValue(value) {
  return value
    .replace(/\s+/g, " ")
    .replace(/^[\s:：|,;–-]+|[\s:：|,;–-]+$/g, "")
    .trim();
}

function findProductMetaBlock(pageText) {
  // Tento štítek je v produktových detailech Kofio umístěn bezprostředně
  // před sadou metadat. Navigační menu jej neobsahuje.
  const start = pageText.indexOf("Datum pražení");
  if (start < 0) return "";

  const endMarkers = [
    "Tenhle blend od ",
    "Tahle káva od ",
    "Tato káva od ",
    "Další kávy od ",
    "Další produkty"
  ];
  let end = -1;
  for (const marker of endMarkers) {
    const pos = pageText.indexOf(marker, start + 20);
    if (pos >= 0 && (end < 0 || pos < end)) end = pos;
  }
  // Metadata bývají krátký kompaktní blok. Limit chrání před zachycením
  // navazujícího dlouhého popisu, pokud se text stránky změní.
  if (end < 0 || end - start > 2400) end = Math.min(pageText.length, start + 1800);
  return pageText.slice(start, end);
}

function extractFields(metaText) {
  const found = [];
  for (const field of META_FIELDS) {
    let position = -1;
    let matchedAlias = "";
    for (const alias of field.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`, "i");
      const match = re.exec(metaText);
      if (match && (position < 0 || match.index < position)) {
        position = match.index + (match[0].startsWith(" ") ? 1 : 0);
        matchedAlias = alias;
      }
    }
    if (position >= 0) found.push({ ...field, position, matchedAlias });
  }

  found.sort((a, b) => a.position - b.position);
  const result = {};
  for (let i = 0; i < found.length; i++) {
    const item = found[i];
    const valueStart = item.position + item.matchedAlias.length;
    const valueEnd = i + 1 < found.length ? found[i + 1].position : metaText.length;
    const value = cleanValue(metaText.slice(valueStart, valueEnd));
    const normalized = value.toLocaleLowerCase("cs-CZ");
    if (!value || INVALID_VALUES.has(normalized)) continue;
    // Hodnoty mají být krátké metadata, nikoli odstavce nebo navigační menu.
    if (value.length > 220 || /nejprodávanější|do košíku|skladem|hodnocení/i.test(value)) continue;
    result[item.key] = value;
  }
  return result;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const raw = String(req.body?.url || "").trim();
    let url;
    try { url = new URL(raw); }
    catch { return res.status(400).json({ error: "Zkontroluj adresu Kofio.cz." }); }

    if (url.protocol !== "https:" || !["kofio.cz", "www.kofio.cz"].includes(url.hostname)) {
      return res.status(400).json({ error: "Podporuji pouze produktové odkazy z kofio.cz." });
    }
    if (!/^\/kava\/[^/]+\/\d+\/?$/.test(url.pathname)) {
      return res.status(400).json({ error: "Vlož odkaz na konkrétní kávu z Kofio.cz." });
    }

    // Načte se výhradně zadaná produktová URL. Žádné další odkazy ani zdroje.
    url.search = "";
    url.hash = "";
    const response = await fetch(url.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; CoffeeCompanion/1.2)",
        "Accept": "text/html"
      },
      redirect: "follow",
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) return res.status(502).json({ error: `Kofio vrátilo chybu ${response.status}. Údaje můžeš vložit ručně.` });
    if (!["kofio.cz", "www.kofio.cz"].includes(new URL(response.url).hostname)) {
      return res.status(400).json({ error: "Odkaz přesměroval mimo Kofio.cz." });
    }

    const html = await response.text();
    if (new TextEncoder().encode(html).length > 1_500_000) {
      return res.status(502).json({ error: "Produktová stránka je neobvykle velká. Zkus údaje vložit ručně." });
    }

    const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    const name = h1 ? htmlToText(h1[1]).slice(0, 120) : "";
    const pageText = htmlToText(html);
    const metaBlock = findProductMetaBlock(pageText);
    if (!metaBlock) {
      return res.status(502).json({ error: "Na stránce se nepodařilo bezpečně najít blok údajů o kávě. Doplň je prosím ručně." });
    }

    const extracted = extractFields(metaBlock);
    // Pražírna je v hlavičce produktu uvedena i jako autor/brand; metadata
    // mají přednost, název stránky je pouze záložní zdroj.
    if (!extracted["Pražírna"]) {
      const roaster = pageText.match(/od\s+([^|]{2,80}?)\s+(?:4\.\d|\d+\s*hodnocení)/i);
      if (roaster) extracted["Pražírna"] = cleanValue(roaster[1]);
    }

    const details = META_FIELDS
      .filter(field => extracted[field.key])
      .map(field => `${field.label}: ${extracted[field.key]}`)
      .join("\n");

    if (!name && !details) {
      return res.status(502).json({ error: "V produktovém bloku se nenašly použitelné údaje o kávě. Doplň je prosím ručně." });
    }

    const use = (extracted["Použití"] || extracted["Doporučené metody"] || "").toLocaleLowerCase("cs-CZ");
    const method_hint = /filtr|filter/.test(use) ? "V60" : /espresso/.test(use) ? "Moka pot" : "";
    return res.status(200).json({
      name,
      details,
      roast: extracted["Stupeň pražení"] || "",
      method_hint,
      source: url.toString()
    });
  } catch (error) {
    return res.status(502).json({ error: "Kofio se nepodařilo načíst. Může dočasně blokovat automatické načítání; údaje můžeš vložit ručně." });
  }
}
