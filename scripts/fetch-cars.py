#!/usr/bin/env python3
"""
Baixa fotos reais de veículos de frente do Wikimedia Commons (só licenças livres: CC0, CC BY, CC BY-SA, domínio público)
para public/cars/<tipo>-NN.jpg, usadas em Placas ao vivo e nos alertas de placa. Roda no build do GitHub Pages,
como o fetch-faces.sh. Os créditos de cada foto (autor, licença, página) ficam em public/cars/creditos.json.
Se a rede falhar, o protótipo volta para as ilustrações; o build não quebra.
"""
import json, os, re, sys, urllib.parse, urllib.request

OUT = 'public/cars'
UA = {'User-Agent': 'nyvex-prototipo/1.0 (https://github.com/allanpilla/nyvex)'}
# Por tipo: quantas fotos e os modelos buscados (comuns no Brasil). Só arquivos com "front" no nome.
PLAN = {
    'carro': (40, ['Volkswagen Gol', 'Volkswagen Polo', 'Fiat Argo', 'Fiat Mobi', 'Chevrolet Onix', 'Hyundai HB20', 'Toyota Corolla',
                   'Honda Civic', 'Honda City', 'Renault Kwid', 'Nissan Versa', 'Volkswagen Virtus', 'Fiat Cronos', 'Peugeot 208', 'Toyota Yaris']),
    'suv': (30, ['Jeep Compass', 'Jeep Renegade', 'Hyundai Creta', 'Volkswagen T-Cross', 'Chevrolet Tracker', 'Nissan Kicks', 'Fiat Strada',
                 'Volkswagen Saveiro', 'Toyota Hilux', 'Fiat Toro', 'Honda HR-V', 'Renault Duster', 'Volkswagen Nivus']),
    'moto': (15, ['Honda CG 160', 'Honda CG 150', 'Honda Biz', 'Yamaha Fazer', 'Yamaha Factor', 'Honda XRE 300', 'Honda Pop 110', 'Honda Titan', 'Honda CB 300', 'Honda PCX', 'Honda Bros', 'Yamaha YBR', 'Yamaha Crosser', 'Yamaha NMAX', 'Honda CB 500']),
    'caminhao': (8, ['Mercedes-Benz Accelo', 'Volkswagen Delivery', 'Volkswagen Constellation', 'Mercedes-Benz Atego', 'Ford Cargo', 'Iveco Daily']),
}
BAD = re.compile(r'interior|engine|motor|badge|logo|emblem|wheel|rim|dash|cockpit|seat|light|lamp|grill|detail|badging|crash|wreck|toy|model car|scale|lego|drawing|ad\b|brochure', re.I)
LIC = re.compile(r'^(CC0|CC BY(-SA)? [0-9.]+|CC BY(-SA)?|Public domain|PD)', re.I)


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read()


def search(q, limit=10):
    p = {'action': 'query', 'format': 'json', 'generator': 'search', 'gsrnamespace': '6', 'gsrlimit': str(limit),
         'gsrsearch': f'intitle:front {q} filetype:bitmap', 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size|mime', 'iiurlwidth': '640'}
    d = json.loads(get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(p)))
    return sorted(d.get('query', {}).get('pages', {}).values(), key=lambda x: x.get('index', 0))


def main():
    os.makedirs(OUT, exist_ok=True)
    credits, seen = [], set()
    for kind, (want, models) in PLAN.items():
        got, rnd = 0, 0
        while got < want and rnd < 3:
            for m in models:
                if got >= want:
                    break
                try:
                    pages = search(m, 6 + rnd * 6)
                except Exception as e:  # rede fora: segue com o que tiver
                    print('busca falhou', m, e)
                    continue
                for pg in pages:
                    title = pg['title']
                    ii = (pg.get('imageinfo') or [{}])[0]
                    meta = ii.get('extmetadata', {})
                    lic = meta.get('LicenseShortName', {}).get('value', '')
                    w, h = ii.get('width', 0), ii.get('height', 1)
                    if title in seen or BAD.search(title) or not LIC.match(lic) or ii.get('mime') not in ('image/jpeg', 'image/png') \
                            or not ii.get('thumburl') or w < 800 or not ((0.95 if kind == 'moto' else 1.15) < w / h < 2.2) or m.split()[-1].lower() not in title.lower():
                        continue
                    seen.add(title)
                    f = f'{OUT}/{kind}-{got:02d}.jpg'
                    try:
                        data = get(ii['thumburl'])
                    except Exception as e:
                        print('download falhou', title, e)
                        continue
                    if data[:3] != b'\xff\xd8\xff' and data[:4] != b'\x89PNG':
                        continue
                    open(f, 'wb').write(data)
                    credits.append({'arquivo': os.path.basename(f), 'tipo': kind, 'modelo': m, 'titulo': title.removeprefix('File:'), 'pagina': ii.get('descriptionurl'),
                                    'autor': re.sub(r'<[^>]+>', '', meta.get('Artist', {}).get('value', '')).strip(),
                                    'licenca': lic, 'licenca_url': meta.get('LicenseUrl', {}).get('value', '')})
                    got += 1
                    break  # uma foto por modelo a cada rodada, para variar
            rnd += 1
        print(f'{kind}: {got} de {want}')
    json.dump({'fonte': 'Wikimedia Commons', 'fotos': credits}, open(f'{OUT}/creditos.json', 'w'), ensure_ascii=False, indent=1)
    # Lista das fotos que saíram, com tipo e modelo: o protótipo só usa as que existem e prefere o mesmo modelo.
    json.dump([{'f': c['arquivo'], 'k': c['tipo'], 'm': c['modelo']} for c in credits], open(f'{OUT}/index.json', 'w'), ensure_ascii=False)
    print('total', len(credits))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('fetch-cars: erro', e)
    sys.exit(0)
