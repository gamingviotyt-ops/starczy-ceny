// Nocne sprawdzanie cen. Działa sam na GitHubie, bez kluczy i bez AI.
// Czyta oficjalne strony Kauflandu i Dino, poprawia ceny.json. Apka pobiera ten plik przy otwarciu.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const dzien = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(d);
export const gr = (t) => { const m = /(\d{1,4})[,.](\d{2})/.exec(String(t ?? '').replace(/\s/g, '')); return m ? Number(m[1]) * 100 + Number(m[2]) : 0; };

// id z katalogu, wzór nazwy, wzór opakowania. Bierzemy tylko pewne trafienia.
const KG = /^1 kg$|(^|\s)kg$/;
const SZT = /^sztuka$|1 szt/;
const REGULY = [
  ['jajka', /^(?!.*eko).*jaj[a]? z chowu/i, /10 szt/], ['filet-kurczak', /^(k-stoisko mięsne )?filet z piersi( polskiego)? kurczaka/i, KG],
  ['udka', /^(podudzie lub )?udo z kurczaka/i, KG], ['skrzydelka', /^skrzydła z kurczaka/i, KG], ['margaryna-rama', /^rama /i, /400 g/],
  ['pieguski', /pieguski/i, /135 g/], ['markizy', /^hit markizy/i, /220 g/], ['papier-toaletowy', /papier toaletowy/i, /^8 szt/],
  ['woda', /^(cisowianka|woda niegaz\. mineral\.)/i, /1,5 ?l/], ['mandarynki', /^mandarynk[ai]( luzem| kg)?$/i, KG], ['pomarancze', /^pomarańcz[ae]( luzem| kg)?$/i, KG],
  ['banany', /^banany?( luzem| kg)?$/i, KG], ['jablka', /^jabłk[ao]( luzem| kg)?$/i, KG], ['cytryny', /^cytryn[ay]/i, /500 ?g/], ['awokado', /^awokado/i, SZT], ['mango', /^mango/i, SZT],
  ['grejpfrut', /^(grejpfruty|grapefruit)/i, KG], ['ziemniaki', /^ziemniaki?( luzem| kg)?$/i, KG], ['cebula', /^cebula( żółta)?( luzem| kg)?$/i, KG], ['marchew', /^marchew( luzem| kg)?$/i, KG],
  ['pomidory', /^pomidory? malinow/i, KG], ['papryka', /^papryka czerwona/i, KG], ['buraki', /^burac?z?ki( kg)?$/i, KG], ['por', /^por$/i, SZT],
  ['majonez-winiary', /winiary majonez/i, /400 ml/], ['ketchup-kotlin', /kotlin ketchup/i, /450/], ['sok-jablkowy', /sok 100% jabłkowy/i, /^1 l/], ['sok-pomaranczowy', /sok 100% pomarańczowy/i, /^1 l/],
  ['kawa-rozpuszczalna', /^(nescaf|kawa rozpuszczalna)/i, /200 ?g/], ['maslo', /^masło ekstra 82%/i, /200 ?g/], ['szynka-wieprzowa', /^szynka wieprzowa bez kości/i, KG], ['schab', /^schab wieprzowy bez kości/i, KG],
  ['twarog-sernikowy', /^twaróg sernikowy/i, /1 ?kg/], ['tymbark', /tymbark aseptic/i, /2 ?l/], ['kapusta-wloska', /^kapusta włoska/i, KG], ['cukier', /^cukier biały/i, /1 ?kg/],
  ['camembert', /ser camembert/i, /120 g/], ['poledwiczka', /^polędwiczka wieprzowa/i, KG], ['pasztet', /^pasztet drobiowy firmowy/i, /131 ?g/], ['metka', /^metka cebulowa/i, /200 ?g/], ['pierogi-500', /^pierogi ruskie/i, /500 ?g/], ['lody', /^lody .*śmietankowe/i, /1 ?l$/],
  ['ciasto-francuskie', /ciasto francuskie/i, /375 g/], ['tortilla', /tortilla/i, /250 g/], ['oreo', /^oreo ciastka/i, /157/], ['ciastka', /^krakuski/i, /201|200/], ['baton', /^(3bit|baton snickers)/i, /46 g|37 - 51 g/], ['chipsy', /^doritos/i, /180 g/], ['prazynki', /peppies/i, /100 ?g/],
  ['pepsi', /^pepsi.*napój gazowany/i, /^2 l/], ['woda-gazowana', /^woda gaz\. mineral/i, /1,5 ?l/], ['inka', /^inka/i, /150 g/], ['szampon', /szampon do włosów/i, /400 ml/], ['mydlo-kostka', /mydło w kostce/i, /90 g/], ['pasta-blendamed', /blend-a-med/i, /75 ml/], ['karma-kot', /^whiskas/i, /12 x 85/], ['karma-pies', /^pedigree karma/i, /12 x 100/],
];
export const dopasuj = (nazwa, opak) => REGULY.find(([, n, o]) => n.test(nazwa) && o.test(opak))?.[0] ?? null;

/** Wycina obiekty JSON zaczynające się od podanego początku, z uwzględnieniem napisów i zagnieżdżeń. */
export function obiekty(html, poczatek) {
  const wynik = [];
  for (let s = html.indexOf(poczatek); s >= 0; s = html.indexOf(poczatek, s + 1)) {
    let g = 0, nap = false, i = s;
    for (; i < html.length; i++) {
      const c = html[i];
      if (nap) { if (c === '\\') i++; else if (c === '"') nap = false; } else if (c === '"') nap = true; else if (c === '{') g++; else if (c === '}' && --g === 0) break;
    }
    try { wynik.push(JSON.parse(html.slice(s, i + 1))); } catch { /* ucięty kawałek */ }
  }
  return wynik;
}

export function kaufland(html, dzis) {
  const ceny = [], promocje = [];
  const oferty = new Map(obiekty(html, '{"offerId":"').map((o) => [o.offerId, o]));
  for (const o of oferty.values()) {
    const nazwa = `${o.title ?? ''} ${o.subtitle ?? ''}`.replace(/\s+/g, ' ').trim();
    const id = dopasuj(nazwa, (o.unit ?? '').trim());
    if (!id || !o.price || o.loyaltyDiscount || !/^\d{4}-\d\d-\d\d$/.test(o.dateTo ?? '') || o.dateTo < dzis) continue;
    const d = (x) => `${Number(x.slice(8))}.${x.slice(5, 7)}`;
    promocje.push({ siec: 'kaufland', produktId: id, gr: Math.round(o.price * 100), warunek: '', zrodlo: `Kaufland, oferta ${d(o.dateFrom)} do ${d(o.dateTo)}`, od: o.dateFrom, do: o.dateTo });
    const stara = gr(o.formattedOldPrice);
    if (stara > o.price * 100) ceny.push({ siec: 'kaufland', produktId: id, gr: stara, zrodlo: 'Kaufland, strona sklepu', data: dzis });
  }
  return { ofert: oferty.size, ceny, promocje };
}

/** Dino nie podaje przy produkcie, do kiedy trwa oferta, więc bierzemy tylko zwykłe ceny. */
export function dino(html, dzis) {
  const t = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '\n').replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&');
  const ceny = [];
  let ofert = 0;
  for (const k of t.split(/Dodaj do listy zakupów/)) {
    const c = /(?:Cena przed obniżką|Cena przy zakupie 1 szt\.)\s*:?\s*(\d+[,.]\d\d)/.exec(k.replace(/\s+/g, ' '));
    if (!c) continue;
    ofert++;
    const w = k.split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const ko = w.findIndex((x) => /^(\(|Cena p)/.test(x));
    const kand = w.slice(Math.max(0, ko - 3), ko).filter((x) => /\p{L}{3}/u.test(x) && !/^(PRZY ZAKUPIE|SZTUK|ZA SZT|GRATIS|CENA)/i.test(x));
    for (const [n, o] of [[kand.at(-1), kand.at(-1)], [kand.at(-2), kand.at(-1)], [kand.at(-1), w[ko - 1]]]) {
      if (!n) continue;
      const id = dopasuj(n.replace(/\s(szt|kg)$/, (x) => x), o ?? '') ?? (/schłodzon/.test(n) ? dopasuj(n, '1 kg') : null);
      if (id) { ceny.push({ siec: 'dino', produktId: id, gr: gr(c[1]), zrodlo: 'Dino, strona sklepu', data: dzis }); break; }
    }
  }
  return { ofert, ceny, promocje: [] };
}

const klucz = (x) => `${x.siec}|${x.produktId}`;
/** Łączy nowe dane ze starymi. Podejrzane skoki odkłada na jedną noc: muszą powtórzyć się jutro. */
export function polacz(stare, nowe, dzis) {
  const ceny = new Map(stare.ceny.map((c) => [klucz(c), c]));
  const podejrzane = {};
  let zmian = 0;
  for (const c of nowe.ceny) {
    if (c.gr < 20 || c.gr > 20_000) continue;
    const byla = ceny.get(klucz(c));
    const skok = byla && Math.abs(c.gr - byla.gr) > byla.gr * 0.4;
    if (skok && stare.podejrzane?.[klucz(c)] !== c.gr) { podejrzane[klucz(c)] = c.gr; continue; }
    if (!byla || byla.gr !== c.gr) zmian++;
    ceny.set(klucz(c), c);
  }
  const kp = (p) => `${klucz(p)}|${p.warunek}|${p.od}|${p.do}`;
  const promocje = new Map([...stare.promocje, ...nowe.promocje].filter((p) => p.do >= dzis && p.gr >= 20).map((p) => [kp(p), p]));
  return { wynik: { wersja: 1, sprawdzone: dzis, ceny: [...ceny.values()], promocje: [...promocje.values()], podejrzane }, zmian };
}

const SKLEPY = [['Kaufland', 'https://sklep.kaufland.pl/oferta/przeglad.html', kaufland], ['Dino', 'https://marketdino.pl/kategoria/teraz-taniej', dino]];

async function noc() {
  const plik = new URL('./ceny.json', import.meta.url);
  const stare = JSON.parse(await readFile(plik, 'utf8'));
  const dzis = dzien();
  const nowe = { ceny: [], promocje: [] };
  let udane = 0;
  for (const [nazwa, url, czytaj] of SKLEPY) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Starczy/1.0 (nocne sprawdzanie cen, raz na dobe)', 'accept-language': 'pl' }, signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const w = czytaj(await r.text(), dzis);
      if (w.ofert < 20) throw new Error(`tylko ${w.ofert} ofert, strona pewnie zmieniła wygląd`);
      nowe.ceny.push(...w.ceny); nowe.promocje.push(...w.promocje); udane++;
      console.log(`${nazwa}: ${w.ofert} ofert, trafionych cen ${w.ceny.length}, promocji ${w.promocje.length}`);
    } catch (e) { console.log(`::warning::${nazwa}: nie udało się (${e.message}). Zostają poprzednie ceny.`); }
  }
  const { wynik, zmian } = polacz(stare, nowe, dzis);
  if (!udane) { wynik.sprawdzone = stare.sprawdzone; process.exitCode = 1; }
  await writeFile(plik, JSON.stringify(wynik, null, 1) + '\n');
  console.log(`Zmienionych cen: ${zmian}, razem ${wynik.ceny.length}, promocji ${wynik.promocje.length}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await noc();
