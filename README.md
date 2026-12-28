# Coffee Companion 0.5 — Pastel Rainbow Edition

## Nasazení na Vercel
1. Nahraď obsah GitHub repozitáře soubory z tohoto ZIPu. Zachovej strukturu složek.
2. Vercel automaticky vytvoří nový Production Deployment.
3. V Project Settings → Environment Variables ponech `OPENAI_API_KEY`.
4. Model je výchozí `gpt-6.1-terra`; pokud máš nastavené `OPENAI_MODEL`, musí mít stejnou hodnotu.

## Vzhled a funkce
- Bílé pozadí, geometrická bezpatková typografie.
- Pastelová duha: modrá, růžová, neutrální, žlutá a zelená; doplňková levandulová.
- Duhový pruh jako identita aplikace, pastelové karty pro parametry.
- Příprava, výbava, deník, detail uloženého receptu, opakování a mazání záznamů.
- Zachován klíč lokální historie `cc-journal`, takže existující recepty zůstávají v prohlížeči.
- PWA cache byla verzována nově, aby se po aktualizaci načetly nové styly.

## Ukládání
Deník je nadále uložen lokálně v Safari na konkrétním zařízení. Nejde o cloudovou synchronizaci.


## Import kávy z Kofio.cz (0.6)
- Ve formuláři vlož URL konkrétní kávy z Kofio.cz a klepni na „Načíst údaje z Kofio“.
- Serverová funkce `api/kofio.js` načte produktovou stránku, vytáhne dostupné parametry (původ, region, odrůdu, zpracování, chuťový profil, pražení, datum pražení a metody) a předvyplní formulář.
- Zkontroluj načtené údaje; potom standardně vytvoř recept přes GPT-6.1 Terra.
- Podporovány jsou pouze HTTPS produktové adresy `www.kofio.cz/kava/...`. Pokud Kofio automatické načítání zablokuje nebo změní strukturu webu, lze údaje stále vložit ručně.
- API klíč OpenAI zůstává pouze ve Vercel Environment Variables.
