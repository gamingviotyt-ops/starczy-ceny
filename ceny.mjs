// Nocne sprawdzanie cen. Działa sam na GitHubie, bez kluczy i bez AI.
// Czyta oficjalne strony Kauflandu, Dino, Żabki i Lidla oraz to, co biedronka.py wyczytał z gazetki, i poprawia ceny.json. Apka pobiera ten plik przy otwarciu.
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
  ['majonez-winiary', /winiary majonez/i, /400 ml/], ['ketchup-kotlin', /kotlin ketchup/i, /450/], ['sok-jablkowy', /(sok 100% jabłkowy|^sok jabłkowy)/i, /(^|\s)1 ?l/], ['sok-pomaranczowy', /sok 100% pomarańczowy/i, /^1 l/],
  ['kawa-rozpuszczalna', /^(nescaf|kawa rozpuszczalna)/i, /200 ?g/], ['maslo', /^masło ekstra 82%/i, /200 ?g/], ['szynka-wieprzowa', /^szynka wieprzowa bez kości/i, KG], ['schab', /^schab wieprzowy bez kości/i, KG],
  ['twarog-sernikowy', /^twaróg sernikowy/i, /1 ?kg/], ['tymbark', /tymbark aseptic/i, /2 ?l/], ['kapusta-wloska', /^kapusta włoska/i, KG], ['cukier', /^cukier biały/i, /1 ?kg/],
  ['camembert', /ser camembert/i, /120 g/], ['poledwiczka', /^polędwiczka wieprzowa/i, KG], ['pasztet', /^pasztet drobiowy firmowy/i, /131 ?g/], ['metka', /^metka cebulowa/i, /200 ?g/], ['pierogi-500', /^pierogi ruskie/i, /500 ?g/], ['lody', /^lody .*śmietankowe/i, /1 ?l$/],
  ['ciasto-francuskie', /ciasto francuskie/i, /375 g/], ['tortilla', /tortilla/i, /250 g/], ['oreo', /^oreo ciastka/i, /157/], ['ciastka', /^krakuski/i, /201|200/], ['baton', /^(3bit|baton snickers)/i, /46 g|37 - 51 g/], ['chipsy', /^doritos/i, /180 g/], ['prazynki', /peppies/i, /100 ?g/],
  ['hot-dog', /^hot dog$/i, /95 g/], ['zapiekanka', /zapiekanka extra long/i, /260 g/], ['bagietka', /^k-classic bagietka/i, /175 g/], ['mini-pizza', /mini pizza/i, /220 g/], ['kebab', /^nazar kebab/i, /200 g/], ['sajgonki', /sajgonki/i, /250 g/], ['ramen', /ramen/i, /400 g/], ['paczek', /^pączek z nadz/i, /70 ?g/], ['danie-chinskie', /po chińsku goong/i, /400 ?g/],
  ['chleb', /^chleb typu włoskiego/i, /500 g/], ['mleko', /^(piątnica mleko pełne|mleko uht 3,2%)/i, /1 ?l/], ['salata', /^sałata lodowa/i, /szt/], ['napoj-migdalowy', /^napój migdałowy/i, /1 ?l/], ['czekolada', /^wawel czekolada/i, /100/], ['jogurt-naturalny', /jogurt naturalny/i, /(370|400) g/], ['tunczyk', /^graal tuńczyk/i, /170 g/],
  ['pepsi', /^pepsi.*napój gazowany/i, /^2 l/], ['woda-gazowana', /^woda gaz\. mineral/i, /1,5 ?l/], ['inka', /^inka/i, /150 g/], ['szampon', /szampon do włosów/i, /400 ml/], ['mydlo-kostka', /mydło w kostce/i, /90 g/], ['pasta-blendamed', /blend-a-med/i, /75 ml/], ['karma-kot', /^whiskas/i, /12 x 85/], ['karma-pies', /^pedigree karma/i, /12 x 100/],
  ['kapsulki-zmywarka', /^somat kapsułki do zmywarki/i, /54 szt/], ['recznik-papierowy', /^karolka ręcznik papierowy/i, /^1 rolka/], ['miod', /miód wielokwiatowy/i, /1300 g/], ['szynka-plastry', /^krakus szynka od szwagra/i, /150 g/],
  ['ice-tea', /(^nestea ice tea|herbaciany .*nestea)/i, /1,5 ?l/], ['herbata', /^herbata czarna ekspresowa .* 100x/i, /100x/], ['oshee', /^woda .*oshee/i, /0,555 ?l/],
];
export const dopasuj = (nazwa, opak) => REGULY.find(([, n, o]) => n.test(nazwa) && o.test(opak))?.[0] ?? null;

const pusty = () => ({ ofert: 0, ceny: [], promocje: [] });
/** Dokłada wynik jednej gazetki do zbiorczego. */
const dolicz = (suma, x) => { suma.ofert += x.ofert; suma.ceny.push(...x.ceny); suma.promocje.push(...x.promocje); };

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

/** Nazwa z gazetki do pokazania w apce: bez rozmiaru opakowania i krótka. */
export const ladna = (n) => {
  const x = n.replace(/\s+/g, ' ').replace(/[,\s]*\b\d+([.,]\d+)?\s?(kg|g|ml|l|szt\.?)$/i, '').trim();
  const bez = x.replace(/ (kg|szt|luzem)$/i, '');
  const y = bez.length <= 48 ? bez : x.slice(0, 48).replace(/\s\S*$/, '');
  return y.replace(/^\p{Lu}{4,}/u, (w) => w[0] + w.slice(1).toLowerCase());
};
export function kaufland(html, dzis) {
  const ceny = [], promocje = [];
  const oferty = new Map(obiekty(html, '{"offerId":"').map((o) => [o.offerId, o]));
  for (const o of oferty.values()) {
    const nazwa = `${o.title ?? ''} ${o.subtitle ?? ''}`.replace(/\s+/g, ' ').trim();
    const id = dopasuj(nazwa, (o.unit ?? '').trim());
    if (!id || !o.price || o.loyaltyDiscount || !/^\d{4}-\d\d-\d\d$/.test(o.dateTo ?? '') || o.dateTo < dzis) continue;
    const d = (x) => `${Number(x.slice(8))}.${x.slice(5, 7)}`;
    promocje.push({ siec: 'kaufland', produktId: id, gr: Math.round(o.price * 100), warunek: '', co: ladna(nazwa), zrodlo: `Kaufland, oferta ${d(o.dateFrom)} do ${d(o.dateTo)}`, od: o.dateFrom, do: o.dateTo });
    const stara = gr(o.formattedOldPrice);
    if (stara > o.price * 100) ceny.push({ siec: 'kaufland', produktId: id, gr: stara, co: ladna(nazwa), zrodlo: 'Kaufland, strona sklepu', data: dzis });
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
      const id = dopasuj(n, o ?? '') ?? (/schłodzon/.test(n) ? dopasuj(n, '1 kg') : null);
      if (id) { ceny.push({ siec: 'dino', produktId: id, gr: gr(c[1]), co: ladna(n), zrodlo: 'Dino, strona sklepu', data: dzis }); break; }
    }
  }
  return { ofert, ceny, promocje: [] };
}

// Lidl: gazetka "stałe ceny" ma w środku tekst, ale bez układu strony. Cena musi się zgodzić z ceną za kilogram
// i wielkością opakowania, więc przypadkowa liczba nie przejdzie. id, słowa na stronie, kg albo litry w opakowaniu.
const LIDL = [
  ['gouda-500', /pilos.*gouda.*xxl/i, 0.5], ['gouda-300', /pilos.*gouda/i, 0.3], ['edam-150', /pilos.*edam/i, 0.15], ['pizza', /pizza pieca kamiennego/i, 0.4], ['pierogi', /pierogi ruskie/i, 0.4], ['zapiekanka', /zapiekanka.*pieczarkami/i, 0.235],
  ['hot-dog', /hot dog/i, 0.1], ['croissant', /croissant maślany/i, 0.06], ['pain-au-chocolat', /pain.*chocolat/i, 0.07], ['ketchup', /kania ketchup/i, 0.56], ['ketchup-kotlin', /kotlin/i, 0.45], ['ketchup-pudliszki', /pudliszki/i, 0.48], ['majonez-winiary', /winiary/i, 0.4],
  ['oliwa', /oliwa/i, 0.5], ['margaryna-kasia', /kasia/i, 0.25], ['margaryna-delma', /delma/i, 0.5], ['margaryna-rama', /rama/i, 0.4], ['spaghetti', /combino.*spaghetti/i, 0.5], ['penne', /combino.*penne/i, 0.5], ['fusilli', /combino.*fusilli/i, 0.5], ['lasagne-makaron', /combino.*lasagne/i, 0.5], ['ryz', /ryż biały/i, 0.6],
  ['danie-gotowe', /kotlet mielony pur/i, 0.4], ['lipton', /lipton ice tea/i, 1.5], ['ice-tea', /freeway ice tea/i, 1.5], ['oshee', /oshee/i, 0.555], ['platki-kukurydziane', /płatki.*kukurydziane/i, 0.5], ['platki-nestle', /nesquik/i, 0.6], ['pieguski', /pieguski/i, 0.135], ['delicje', /delicje/i, 0.147], ['markizy', /hit/i, 0.22], ['napoj-bialkowy', /napój wysokobiałkowy/i, 0.33],
  // bez ceny jednostkowej: tylko potwierdzamy, że znana cena nadal jest na stronie z tym produktem
  ['maka-tortowa', /tortowa/i, 0], ['maka-luksusowa', /luksusowa/i, 0], ['skrobia', /skrobia/i, 0], ['sok-pomaranczowy', /solevita sok 100%/i, 0], ['sok-jablkowy', /solevita sok 100%/i, 0], ['tymbark', /tymbark/i, 0], ['swiderki', /świderki/i, 0], ['papier-toaletowy', /papier toaletowy rumiankowy/i, 0], ['recznik-papierowy', /ręcznik papierowy.*big size/i, 0], ['kapsulki-vizir', /vizir/i, 0], ['plyn-lenor', /lenor/i, 0], ['platki-czekoladowe', /crownfield/i, 0], ['napoj-owsiany', /owsiany/i, 0], ['napoj-migdalowy', /migdałowy/i, 0], ['napoj-sojowy', /sojowy/i, 0],
];
// Marki tam, gdzie wzór nazwy i tak ich wymaga. Reszty nie zgadujemy.
const MARKA = {
  lidl: { 'gouda-500': 'Pilos', 'gouda-300': 'Pilos', 'edam-150': 'Pilos', ketchup: 'Kania', spaghetti: 'Combino', penne: 'Combino', fusilli: 'Combino', 'lasagne-makaron': 'Combino', 'ice-tea': 'Freeway', 'sok-pomaranczowy': 'Solevita', 'sok-jablkowy': 'Solevita', 'platki-czekoladowe': 'Crownfield' },
  biedronka: { maslo: 'Mleczna Dolina', 'olej-1l': 'Kujawski', 'kawa-ziarnista': "Café d'Or", 'kawa-rozpuszczalna': 'Nescafé', 'salatka-gotowa': 'Lisner', 'papier-toaletowy': 'Queen', chleb: 'Chleb Rodzinny' },
};
export const zMarka = (c) => { const co = c.co ?? MARKA[c.siec]?.[c.produktId]; return co && /^Gazetka (Lidla|Biedronki)/.test(c.zrodlo) ? { ...c, co } : c; };
export function lidl(gazetka, dzis, znane = new Map()) {
  const ceny = [];
  if (!(gazetka.offerStartDate <= dzis && dzis <= gazetka.offerEndDate)) return pusty();
  const strony = (gazetka.pages ?? []).map((x) => ({ t: x.keyWords ?? '', l: [...new Set(((x.keyWords ?? '').match(/(?<![\d,.%-])\d{2,5}(?=\*|\s|$)/g) ?? []).map(Number))], stare: new Set(((x.keyWords ?? '').match(/\d{2,5}(?=\*)/g) ?? []).map(Number)) })); // gwiazdka = dawna cena
  for (const [id, slowa, kg] of LIDL) {
    const byla = znane.get(`lidl|${id}`);
    const kand = new Set(); let jest = false;
    for (const { t, l, stare } of strony) {
      if (!slowa.test(t)) continue;
      if (l.includes(byla) && !stare.has(byla)) jest = true;
      if (!kg) continue;
      // Sery i batoniki mają czasem cenę za 100 g zamiast za kilogram.
      for (const c of l) if (!stare.has(c) && c >= 99 && c <= 6000 && c % 10 === 9 && l.some((u) => u !== c && (Math.abs(u - c / kg) <= 1 || (c / kg > 2000 && Math.abs(u - c / kg / 10) <= 0.6)))) kand.add(c);
    }
    // Kilka pasujących cen: zostaje znana, jeśli jest wśród nich. Inaczej wolimy nic nie zmieniać.
    const nowa = kand.size === 1 ? [...kand][0] : jest && (!kg || kand.has(byla)) ? byla : 0;
    if (nowa) ceny.push({ siec: 'lidl', produktId: id, gr: nowa, zrodlo: 'Gazetka Lidla, stałe ceny', data: dzis });
  }
  return { ofert: strony.filter((x) => x.l.length).length, ceny, promocje: [] };
}
// Żabka: gazetka ma zwykły tekst, a w nim "cenę standardową" albo "cenę poza zestawem". Cen promocyjnych nie bierzemy jako zwykłych.
// id, początek nazwy, sposób: s = cena standardowa, r = cena poza zestawem lub przed obniżką, j = z ceny za kilogram (gdy nie ma promocji)
const ZABKA = [
  ['hot-dog', 'Hot Dog(?: \\(| ?[-–] ?)r[oó][zż]ne', 's'], ['hot-dog-max', 'Hot Dog Max(?: \\(| ?[-–] ?)r[oó][zż]ne', 's'], ['burger', 'Burger \\(', 's'], ['frytki-porcja', 'Frytki 150 g', 's'], ['zapiekanka', 'Zapiekanka(?: [-–] różne rodzaje)? \\d', 's'], ['panini', 'Panini', 's'], ['tost', 'Tosty?', 's'],
  ['kawa-na-wynos', 'Kawa 200 ml', 's'], ['cynamonka', 'Cynamonka', 's'], ['cola-05', 'Napój Coca-Cola (?:\\([^)]*\\) )?0,5 l', 's'], ['cola-033', 'Napój Coca-Cola (?:\\([^)]*\\) )?330 ml', 's'], ['pepsi-05', 'Napój Pepsi 0,5 l', 's'], ['lipton-05', 'Lipton Ice Tea 0,5 l', 's'],
  ['prince-polo', 'Prince Polo XXL \\(', 's'], ['rogal-7days', 'Rogal 7Days', 's'], ['baton', 'Baton (?:Mars|Snickers)', 's'],
  ['pizza-ciepla', 'Pizza Fat', 'r'], ['bagietka-kanapka', 'Bagietki Tomcio Paluch', 'r'], ['kanapka', 'Kanapki trójkąt', 'r'], ['bajgiel', 'Bajgle \\(', 'r'], ['donut', 'Donut', 'r'], ['bulka', 'Kajzerka premium', 'r'], ['banany', 'Banany 1 kg', 'r'], ['parowki', 'Parówki Berlinki Classic', 'r'],
  ['markizy', 'Ciastka markizy Hit [^;]{0,40}220 g;', 'r'], ['tymbark', 'Napój Tymbark [^;]{0,60}2 l;', 'r'], ['cola', 'Napój Coca-Cola [^;]{0,80}1,5 l;', 'r'], ['lipton', 'Napój Lipton Ice Tea [^;]{0,60}1,5 l;', 'r'],
  ['chleb', 'Chleb Baltonowski', 'j'], ['croissant', 'Croissant', 'j'],
];
export function zabka(tekst, dzis) {
  const t = tekst.replace(/\s+/g, ' ');
  const o = /od (\d\d)\.(\d\d)(?:\.(\d{4}))?\s?(?:r\. ?)?(?:do|-|–) ?(\d\d)\.(\d\d)\.(\d{4})/.exec(t);
  if (!o) return pusty();
  const doD = `${o[6]}-${o[5]}-${o[4]}`;
  let od = `${o[3] ?? o[6]}-${o[2]}-${o[1]}`; if (od > doD) od = `${o[6] - 1}-${o[2]}-${o[1]}`;
  if (!(od <= dzis && dzis <= doD)) return pusty();
  const zrodlo = `Gazetka Żabki od ${Number(o[1])}.${o[2]}`;
  const ceny = [];
  for (const [id, n, jak] of ZABKA) {
    let w = 0;
    if (jak === 's') w = gr(new RegExp(`${n}(?:(?!cena standardowa|Cena|[.] [A-ZŻŚĆŁ]).){0,110}?cena standardowa:? ?(\\d+,\\d\\d)`).exec(t)?.[1]);
    if (jak === 'r') w = gr(new RegExp(`${n}(?:(?!poza zestawem:|przed obniżką:|Napój|Pizza p).){0,170}?(?:cena poza zestawem:|Cena przed obniżką:|\\(cena regularna\\):) ?(\\d+,\\d\\d)`).exec(t)?.[1]);
    if (jak === 'j') { const m = new RegExp(`${n}(?:(?!zł).){0,40}? (\\d{2,4}) g; (\\d+,\\d\\d) zł/kg(?! cena poza)`).exec(t); if (m) w = Math.round((gr(m[2]) * Number(m[1])) / 1000); }
    if (w) ceny.push({ siec: 'zabka', produktId: id, gr: w, zrodlo, data: dzis });
  }
  const promocje = [];
  if (/od poniedziałku do piątku w godzinach 6:00-10:00/.test(t)) for (const [id, n] of [['panini', 'Panini, różne rodzaje'], ['tost', 'Tosty, różne rodzaje']]) {
    const w = gr(new RegExp(`${n}[^z]{0,40}cena promocyjna 1 szt\\.: (\\d+,\\d\\d)`).exec(t)?.[1]);
    if (w) promocje.push({ siec: 'zabka', produktId: id, gr: w, warunek: 'pn-pt od 6 do 10', zrodlo, od, do: doD });
  }
  return { ofert: (t.match(/zł\/kg/g) ?? []).length, ceny, promocje };
}
async function pobierzZabke(pobierz, dzis) {
  const nazwy = new Set();
  for (const s of ['promocyjna', 'spozywcza']) for (const m of (await pobierz(`https://www.zabka.pl/gazetka-${s}/`)).matchAll(/gazetka\.zabka\.pl\/([\w-]+)/g)) nazwy.add(m[1]);
  const w = pusty();
  for (const n of [...nazwy].slice(0, 8)) {
    const t = await pobierz(`https://gazetka.zabka.pl/${n}/spreads.json`).catch(() => null); // stare gazetki dają 404
    if (!t) continue;
    const x = zabka(JSON.parse(t).flatMap((s) => s.pages).map((p) => p.text ?? '').join(' ## '), dzis);
    dolicz(w, x);
  }
  return w;
}
async function pobierzLidla(pobierz, dzis, znane) {
  const spis = await pobierz('https://www.lidl.pl/c/nasze-gazetki/s10008614');
  const nazwy = [...new Set([...spis.matchAll(/\/l\/pl\/gazetki\/([\w-]+)/g)].map((m) => m[1]))].filter((n) => /rewolucja|niskie-ceny/.test(n));
  if (!nazwy.length) throw new Error('nie ma teraz gazetki ze stałymi cenami');
  const w = pusty();
  for (const n of nazwy.slice(0, 4)) {
    const j = JSON.parse(await pobierz(`https://endpoints.leaflets.schwarz/v4/flyer?flyer_identifier=${n}&region_id=0&region_code=0`));
    const x = lidl(j.flyer ?? j, dzis, znane);
    dolicz(w, x);
  }
  return w;
}

const klucz = (x) => `${x.siec}|${x.produktId}`;
/** Łączy nowe dane ze starymi. Podejrzane skoki odkłada na jedną noc: muszą powtórzyć się jutro. */
export function polacz(stare, nowe, dzis) {
  const ceny = new Map(stare.ceny.map((c) => [klucz(c), c]));
  const podejrzane = {};
  let zmian = 0;
  for (const c of nowe.ceny.map(zMarka)) {
    if (c.gr < 20 || c.gr > 20_000) continue;
    const byla = ceny.get(klucz(c));
    if (byla && c.data < byla.data) continue; // starsza gazetka nie nadpisuje nowszej ceny
    const skok = byla && Math.abs(c.gr - byla.gr) > byla.gr * 0.4;
    if (skok && stare.podejrzane?.[klucz(c)] !== c.gr) { podejrzane[klucz(c)] = c.gr; continue; }
    if (!byla || byla.gr !== c.gr) zmian++;
    ceny.set(klucz(c), c);
  }
  const kp = (p) => `${klucz(p)}|${p.warunek}|${p.od}|${p.do}`;
  const promocje = new Map([...stare.promocje, ...nowe.promocje].filter((p) => p.do >= dzis && p.gr >= 20).map((p) => [kp(p), p]));
  return { wynik: { wersja: 1, sprawdzone: dzis, ...(stare.kursy ? { kursy: stare.kursy } : {}), ceny: [...ceny.values()].filter((c) => (Date.parse(dzis) - Date.parse(c.data)) / 864e5 <= 120), promocje: [...promocje.values()], podejrzane }, zmian };
}

async function pobierz(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Starczy/1.0 (nocne sprawdzanie cen, raz na dobe)', 'accept-language': 'pl' }, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}
/** Kursy walut i cena złota z NBP. Darmowe i bez klucza. */
export function kursyNBP(tabela, zloto) {
  const t = tabela?.[0], z = zloto?.[0];
  const w = Object.fromEntries((t?.rates ?? []).filter((r) => ['EUR', 'USD', 'CHF', 'GBP'].includes(r.code)).map((r) => [r.code, r.mid]));
  if (Object.keys(w).length !== 4 || !(z?.cena > 50)) throw new Error('NBP oddał niepełne dane');
  return { dzien: t.effectiveDate, ...w, zloto: z.cena };
}
const SKLEPY = [
  ['Kaufland', 20, async (dzis) => kaufland(await pobierz('https://sklep.kaufland.pl/oferta/przeglad.html'), dzis)],
  ['Dino', 20, async (dzis) => dino(await pobierz('https://marketdino.pl/kategoria/teraz-taniej'), dzis)],
  ['Żabka', 20, (dzis) => pobierzZabke(pobierz, dzis)],
  ['Lidl', 5, (dzis, znane) => pobierzLidla(pobierz, dzis, znane)],
];

async function noc() {
  const plik = new URL('./ceny.json', import.meta.url);
  const stare = JSON.parse(await readFile(plik, 'utf8'));
  const dzis = dzien();
  const znane = new Map(stare.ceny.map((c) => [klucz(c), c.gr]));
  const nowe = { ceny: [], promocje: [] };
  let udane = 0;
  for (const [nazwa, minimum, czytaj] of SKLEPY) {
    try {
      const w = await czytaj(dzis, znane);
      if (w.ofert < minimum) throw new Error(`tylko ${w.ofert} ofert, strona pewnie zmieniła wygląd`);
      nowe.ceny.push(...w.ceny); nowe.promocje.push(...w.promocje); udane++;
      console.log(`${nazwa}: ${w.ofert} ofert, trafionych cen ${w.ceny.length}, promocji ${w.promocje.length}`);
      for (const c of w.ceny) if (znane.get(klucz(c)) !== c.gr) console.log(`  zmiana ${c.produktId}: ${znane.get(klucz(c)) ?? 'brak'} -> ${c.gr}`);
    } catch (e) { console.log(`::warning::${nazwa}: nie udało się (${e.message}${e.cause ? `, ${e.cause.code ?? e.cause.message}` : ''}). Zostają poprzednie ceny.`); }
  }
  try {
    const b = JSON.parse(await readFile(new URL('./biedronka.json', import.meta.url), 'utf8'));
    nowe.ceny.push(...b.ceny); console.log(`Biedronka: cen z gazetek ${b.ceny.length}`);
  } catch (e) { console.log(`::warning::Biedronka: ${e.message}`); }
  try { stare.kursy = kursyNBP(JSON.parse(await pobierz('https://api.nbp.pl/api/exchangerates/tables/A?format=json')), JSON.parse(await pobierz('https://api.nbp.pl/api/cenyzlota?format=json'))); console.log('Kursy NBP z', stare.kursy.dzien); }
  catch (e) { console.log(`::warning::NBP: ${e.message}. Zostają poprzednie kursy.`); }
  const { wynik, zmian } = polacz(stare, nowe, dzis);
  if (!udane) { wynik.sprawdzone = stare.sprawdzone; process.exitCode = 1; }
  await writeFile(plik, JSON.stringify(wynik, null, 1) + '\n');
  console.log(`Zmienionych cen: ${zmian}, razem ${wynik.ceny.length}, promocji ${wynik.promocje.length}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await noc();
