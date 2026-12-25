"""Czyta gazetkę spożywczą Biedronki (obrazki) darmowym programem OCR, bez AI w chmurze i bez kluczy.
Bierze tylko ceny regularne ("poza promocją", "przed obniżką") i tylko wtedy, gdy zgadzają się z ceną za kg, litr albo sztukę.
Wynik trafia do biedronka.json, a ceny.mjs dołącza go do ceny.json."""
import datetime as D
import io, json, os, re, sys, unicodedata, urllib.request
from zoneinfo import ZoneInfo

UA = {'user-agent': 'Starczy/1.0 (nocne sprawdzanie cen, raz na dobe)'}
PLIK = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'biedronka.json')

def prosty(t):
    t = t.lower().replace('ł', 'l')
    t = unicodedata.normalize('NFKD', t)
    # OCR myli ł z t, a l z i oraz 1, więc wszystkie te znaki traktujemy tak samo.
    return re.sub(r'[ltij1|]', 'i', re.sub(r'[^a-z0-9|]', '', t))

# id z katalogu, słowa w nazwie (wystarczy jeden zapis), wielkość opakowania w kg, litrach albo sztukach, słowa wykluczające
R = [
 ('maslo', ['masłoekstramlecznadolina'], .2, []), ('mleko', ['mlekouht', 'mlekowypasione'], 1, ['czekolad']), ('jajka', ['jajazchowu', 'jajkazchowu'], 10, ['ekologiczn']),
 ('parowki', ['parówkizszynki'], .25, []), ('camembert', ['camembert'], .12, []), ('feta', ['serfeta', 'feta'], .2, []), ('mozzarella', ['mozzarella'], .125, ['tarta', 'mini']), ('mascarpone', ['mascarpone'], .25, []),
 ('ser-morski', ['sermorski'], .15, []), ('gouda-300', ['gouda'], .3, []), ('gouda-150', ['gouda'], .15, []), ('gouda-500', ['gouda'], .5, []), ('edam-150', ['edam'], .15, []),
 ('serek-wiejski', ['serekwiejski'], .2, []), ('jogurt-naturalny', ['jogurtnaturalny'], .4, []), ('jogurt-grecki', ['jogurttypugreckiego', 'jogurtgrecki'], .4, []), ('kefir', ['kefir'], .4, []), ('maslanka', ['maślanka'], 1, []), ('smietana', ['śmietana18'], .4, []),
 ('pomidory', ['pomidormalinowy', 'pomidorymalinowe'], 'kg', []), ('ziemniaki', ['ziemniakijadalne', 'ziemniaki'], 'kg', ['młode']), ('papryka', ['paprykaczerwona'], 'kg', []), ('cukinia', ['cukinia'], 'kg', []), ('cebula', ['cebula'], 'kg', ['czerwona', 'dymka', 'prażona']), ('marchew', ['marchew'], 'kg', []),
 ('ogorek', ['ogórekszklarniowy', 'ogórekzielony', 'ogórekdługi'], 'kg', []), ('pomarancze', ['pomarańcze'], 'kg', []), ('mandarynki', ['mandarynki'], 'kg', []), ('banany', ['banany'], 'kg', []), ('jablka', ['jabłka'], 'kg', []), ('gruszki', ['gruszki'], 'kg', []), ('cytryny', ['cytryny'], .5, []), ('winogrona', ['winogronojasne'], .5, []), ('borowki', ['borówkaamery'], .3, []), ('grejpfrut', ['grejpfrut'], 'kg', []),
 ('kiwi', ['kiwizielone'], 'szt', []), ('awokado', ['awokado'], 'szt', []),
 ('filet-kurczak', ['filetzpiersikurczaka'], 'kg', []), ('udka', ['udkozkurczaka', 'udozkurczaka'], 'kg', []), ('skrzydelka', ['skrzydłazkurczaka'], 'kg', []), ('schab', ['schabbezkości', 'schabwieprzowybezkości'], 'kg', []), ('poledwiczka', ['polędwiczkawieprzowa'], 'kg', []), ('szynka-wieprzowa', ['szynkawieprzowabezkości'], 'kg', []),
 ('mielone', ['mięsomielonezszynki', 'mięsomielonewieprzowe'], .5, []), ('mielone-wolowe', ['mięsomielonewołowe'], .5, []), ('losos', ['filetzłososia'], .2, ['wędzon']), ('szynka-plastry', ['szynkagotowana'], .25, []), ('metka', ['metkacebulowa'], .2, []),
 ('ryz', ['ryżbiały', 'ryżdługoziarnisty'], .4, ['parboiled']), ('ryz-1kg', ['ryżbiały', 'ryżdługoziarnisty'], 1, []), ('fasola', ['fasolapięknyjaś'], .5, []), ('groch', ['grochłuskany'], .5, []), ('cukier', ['cukierbiały', 'cukierkrólewski'], 1, []), ('cukier-puder', ['cukierpuder'], .5, []), ('olej', ['olejrzepakowy'], 1, []), ('olej-1l', ['olejrzepakowykujawski'], 1, []), ('oliwa', ['oliwazoliwek'], .5, []),
 ('spaghetti', ['spaghetti'], .5, ['sos']), ('penne', ['penne'], .5, []), ('fusilli', ['fusilli'], .5, []), ('maka-tortowa', ['mąkatortowa'], 1, []), ('platki-owsiane', ['płatkiowsiane'], .5, []), ('passata', ['passata'], .5, []), ('majonez', ['majonezdekoracyjny'], .7, []), ('majonez-winiary', ['winiary'], .4, []), ('ketchup', ['ketchuppremium'], .465, []), ('musztarda', ['musztarda'], .2, []),
 ('ogorki-konserwowe', ['ogórkikonserwowe'], .45, []), ('kukurydza', ['kukurydzasłodka'], .285, []), ('brzoskwinie', ['brzoskwiniapołówki'], .48, []), ('chrzan', ['chrzantradycyjnytarty'], .16, []), ('sushi', ['sushimarinero'], .23, []), ('salatka-gotowa', ['satatkalisner', 'sałatkalisner'], .5, []), ('chleb', ['chlebrodzinny'], .41, []), ('soda', ['sodaoczyszczona'], .1, []), ('zelatyna', ['żelatynaspożywcza'], .05, []), ('tunczyk', ['tuńczyk'], .12, ['sałat', 'pasta']),
 ('kawa-jacobs', ['kawamielonajacobs'], .5, []), ('kawa-ziarnista', ['kawaziarnistacafedorbilanciato', 'kawaziarnistacafedor'], 1, []), ('kawa-rozpuszczalna', ['kawarozpuszczalnanescaf'], .2, []), ('kakao', ['kakaodecomorreno'], .15, []),
 ('cola', ['napójgazowanycocacola'], 1.5, []), ('cola-2l', ['napójgazowany2icocacoia', 'napójgazowany2l:cocacola'], 2, ['fizz']), ('pepsi', ['napójgazowany2l:pepsi'], 2, []), ('woda', ['wodaniegazowana'], 1.5, []), ('woda-gazowana', ['wodagazowana'], 1.5, []), ('sok-jablkowy', ['sok100jabłko'], 1, []), ('sok-pomaranczowy', ['sok100pomarańcz'], 1, []), ('tymbark', ['napójniegazowanytymbark'], 2, []), ('lipton', ['iceteaiipton', 'niegazowanyicetea'], 1.5, []), ('oshee', ['osheevitamin'], .555, []), ('redbull', ['redbull'], .25, []),
 ('warzywa-patelnia', ['warzywanapatelnię'], .75, []), ('pierogi', ['pierogiruskie'], .4, []), ('paluszki-dorsz', ['paluszkizdorsza', 'paluszkirybne'], .3, []), ('frytki', ['frytki'], .75, []), ('pizza', ['pizza'], .4, ['mini', 'pinsa']), ('ciasto-francuskie', ['ciastofrancuskie'], .375, []),
 ('papier-toaletowy', ['papiertoaletowyqueen'], 8, []), ('karma-pies', ['karmadlapsawsaszetkachpedigree'], .6, []), ('oreo', ['oreo'], .157, []), ('pieguski', ['pieguski'], .135, []), ('delicje', ['delicje'], .147, []),
]
REGULY = [(i, [prosty(n) for n in ns], ile, [prosty(b) for b in bez]) for i, ns, ile, bez in R]

grosze = lambda t: int(re.sub(r'\D', '', t))

def ze_strony(napisy):
    """napisy: lista [x1, y1, x2, y2, tekst, pewność] ze strony o szerokości 1146 px"""
    wynik = []
    ety = [n for n in napisy if re.match(r'^cena(iz|z)a', prosty(n[4]).replace('ii', 'i')) or prosty(n[4]).startswith('cenaza')]
    for e in ety:
        obok = [n for n in napisy if 0 < n[0] - e[0] < 190 and abs(n[1] - e[1]) < 34]
        ceny = [n for n in obok if re.fullmatch(r'\d{1,3}[,.]\d\d', n[4].strip()) and n[5] >= .6]
        if len(ceny) != 1: continue
        c = ceny[0]
        jedn = [n for n in obok + [n for n in napisy if abs(n[0] - c[0]) < 40 and 0 < n[1] - c[1] < 34] if n is not c and re.match(r'^\d{1,4}[,.]\d\d', n[4]) and re.search(r'(/|k9|kg|100|szt|\d[1lI]$)', n[4])]
        # Nazwa stoi nad ramką, w tej samej kolumnie. Kończy się, gdy zaczyna się cena wyższego produktu.
        lewa = [n for n in napisy if prosty(n[4]).startswith(prosty('najnizsza')) and 60 < e[0] - n[0] < 230 and abs(n[1] - e[1]) < 40]
        if lewa: e = lewa[0]  # druga ramka stoi obok, a nazwa nad pierwszą
        nad = sorted((n for n in napisy if abs(n[0] - e[0]) < 34 and 0 < e[1] - n[1] < 210 and re.search(r'[A-Za-z]{3}', n[4])), key=lambda n: -n[1])
        nazwa = []
        for n in nad:
            p = prosty(n[4])
            if re.match(r'^(cenaz|poza|obni|przed|naini|z30|iimi|kazd|zakup|gratis|naikart)', p): 
                if nazwa: break
                continue
            nazwa.insert(0, n[4])
        wynik.append((' '.join(nazwa), grosze(c[4]), [grosze(re.match(r'^\d{1,4}[,.]\d\d', j[4]).group()) for j in jedn]))
    return wynik

def zgadza(gr, ile, jednostkowe):
    if ile == 'szt': return not jednostkowe  # przy sztukach nie ma ceny jednostkowej, skoków pilnuje ceny.mjs
    if ile == 'kg': return any(abs(j * 10 - gr) <= 6 for j in jednostkowe)
    return any(abs(j - gr / ile) <= max(1.1, .6 / ile) for j in jednostkowe) or any(abs(j * 10 - gr / ile) <= 10 for j in jednostkowe if ile < 1)

def dopasuj(nazwa, gr, jedn):
    n = prosty(nazwa)
    for i, ns, ile, bez in REGULY:
        if any(x in n for x in ns) and not any(b in n for b in bez) and zgadza(gr, ile, jedn): return i
    return None

def ceny(strony, data, opis):
    kand = {}
    for s in strony:
        for nazwa, gr, jedn in ze_strony(s):
            i = dopasuj(nazwa, gr, jedn)
            if i: kand.setdefault(i, set()).add(gr)
    # Dwie różne ceny tego samego produktu to dwie marki. Zostawiamy tańszą, bo o takiej myśli ktoś, kto pisze samo "masło".
    return [dict(siec='biedronka', produktId=i, gr=min(g), zrodlo=opis, data=data) for i, g in sorted(kand.items())]

def pobierz(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()

def obrazki(j):
    # Jedna strona gazetki to jeden wpis. Gdy ma kilka obrazków, czytamy wszystkie.
    return list(dict.fromkeys(u for p in j.get('images_desktop', []) for u in p.get('images', []) if u.startswith('https://')))

def main():
    dzis = D.datetime.now(ZoneInfo('Europe/Warsaw')).date()
    try: stan = json.load(open(PLIK))
    except FileNotFoundError: stan = {'przeczytane': [], 'ceny': []}
    spis = pobierz('https://www.biedronka.pl/pl/gazetki').decode('utf8', 'ignore')
    nowe = {}
    for u, sl, d, m in re.findall(r'(/pl/press,id,\w+,title,([\w-]*niskie-ceny[\w-]*?od-(\d{1,2})-(\d{1,2})))', spis):
        od = min((D.date(r, int(m), int(d)) for r in (dzis.year - 1, dzis.year, dzis.year + 1)), key=lambda x: abs((x - dzis).days))
        if od <= dzis and (dzis - od).days <= 10 and u not in stan['przeczytane']: nowe[u] = od
    print(f'Biedronka: nowych gazetek {len(nowe)}')
    if not nowe: return
    import numpy as np
    from PIL import Image
    from rapidocr_onnxruntime import RapidOCR
    ocr = RapidOCR()
    for u, od in sorted(nowe.items(), key=lambda x: x[1])[-2:]:
        try:
            s = pobierz('https://www.biedronka.pl' + u).decode('utf8', 'ignore')
            m = re.search(r'galleryLeaflet\.init\(\s*["\']([\w-]+)', s)
            if not m: print(f'  {u}: brak gazetki na stronie', re.findall(r'.{0,60}[lL]eaflet.{0,60}', s)[:3]); continue
            j = json.loads(pobierz(f'https://leaflet-api.prod.biedronka.cloud/api/leaflets/{m.group(1)}?ctx=web'))
        except Exception as e:
            print(f'  {u}: nie udało się pobrać ({e})'); continue
        strony = []
        for o in obrazki(j)[:150]:
            try: i = Image.open(io.BytesIO(pobierz(o))).convert('RGB')
            except Exception as e: print('pominięta strona', e); continue
            k = 1146 / i.width
            i = i.resize((1146, round(i.height * k))) if abs(k - 1) > .01 else i
            w, _ = ocr(np.array(i)[:, :, ::-1])
            strony.append([[a[0][0], a[0][1], a[2][0], a[2][1], t, float(p)] for a, t, p in w or []])
        c = ceny(strony, od.isoformat(), f'Gazetka Biedronki od {od.day}.{od.month:02d}')
        print(f'  {u}: stron {len(strony)}, pewnych cen {len(c)}')
        if len(strony) < 5: continue
        stan['ceny'] = [x for x in stan['ceny'] if x['produktId'] not in {y['produktId'] for y in c}] + c
        stan['przeczytane'] = (stan['przeczytane'] + [u])[-20:]
    json.dump(stan, open(PLIK, 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__': main()
