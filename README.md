# Coffee Companion — Pantone edition + AI

## Deploy na Vercel
1. Nahraj celý obsah této složky do GitHub repozitáře (kořen obsahuje `index.html`, `api/`, `public/`).
2. Ve Vercelu importuj repozitář. Framework Preset: Other. Build command nech prázdný; Output Directory nech prázdný nebo `.`.
3. V Project Settings → Environment Variables přidej `OPENAI_API_KEY` s vlastním API klíčem. Volitelně `OPENAI_MODEL` (výchozí `gpt-6.3-astra`).
4. Redeploy projektu. API klíč patří pouze do Vercel Environment Variables, nikdy do HTML ani veřejného GitHubu.
5. Otevři Vercel URL v Safari → Sdílet → Přidat na plochu.

## Co je v této verzi
- Nový světlý, vzdušný design v paletě paper / sage / clay / butter.
- Formulář sbírá informace o konkrétním zrnu včetně volného popisu z obalu.
- `/api/brew` volá OpenAI Responses API a žádá strukturovaný recept podle JSON Schema.
- AI zohledňuje vybavení, objem, pražení, chuťový cíl a C3S Max.
- Když API klíč není nastavený nebo AI volání selže, zobrazí se orientační fallback recept.
- Lokální kávový deník s hodnocením.
- PWA manifest a offline shell.

## Bezpečnost a náklady
API klíč je pouze na serveru. Každé vygenerování receptu vyvolá API požadavek a může být zpoplatněno podle modelu a tokenů. Doporučujeme nastavit limit rozpočtu / usage alerts v OpenAI Platform.
Recepty a kliky mlýnku jsou doporučení k ověření ochutnáním; AI nemůže znát konkrétní kalibraci tvého mlýnku.


## Verze 0.3 – detail kávového deníku
- Klepnutím na libovolný záznam v Deníku se otevře kompletní detail receptu.
- Záznam ukazuje dávku, vodu, poměr, kliky mlýnku, teplotu, čas, postup, AI zdůvodnění, chuť a uložené poznámky.
- Při ukládání se nově ukládají také vstupní informace o kávě, pražení, chuťovém cíli, zvolené metodě, vodě a objemu.
- Tlačítko „Zopakovat recept“ načte původní parametry do formuláře nové přípravy.
- Uložený záznam lze odstranit. Starší záznamy z verze 0.2 zůstávají čitelné; pole, která tehdy nebyla ukládána, se zobrazí jako neuvedená.
- Historie zůstává v localStorage konkrétního prohlížeče/zařízení. Před vymazáním dat Safari nebo přeinstalací doporučujeme export/synchronizaci doplnit v budoucí verzi.
