#!/usr/bin/env python3
"""Extrai as GLEBAS PÚBLICAS FEDERAIS do CNFP/SFB (shapefile) para os assets da demo.

Parser de shapefile em Python puro (DBF + SHX + SHP) — sem dependências.
Fonte: CNFP Atualização 2024 (retificado), dados abertos do Serviço Florestal
Brasileiro: gov.br/florestal → Cadastro Nacional de Florestas Públicas.

Uso:  python3 tools/build_glebas.py <pasta-com-o-shapefile-extraido>

Saídas em web-demo/:
  glebas-index.json   TODAS as glebas federais: nome, UF, município, centroide (bbox),
                      área (ha) — alimenta a busca UF → gleba (salto para o centroide)
  glebas-poly.json    polígonos SIMPLIFICADOS das UFs de exibição (decimação de
                      vértices + 4 casas decimais) — camada visual + point-in-polygon
"""
import json
import struct
import sys
from pathlib import Path

UF_PACOTE_INICIAL = 'AC'            # UF embutida no pacote inicial (glebas-poly.json)
MAX_PTS_ANEL = 80                   # decimação: máx. vértices por anel na exibição

WEB = Path(__file__).resolve().parent.parent / "web-demo"


def le_dbf(caminho):
    with open(caminho, 'rb') as f:
        hdr = f.read(32)
        nrec, hsize, rsize = struct.unpack('<IHH', hdr[4:12])
        campos = []
        while True:
            b = f.read(32)
            if b[0:1] == b'\r' or len(b) < 32:
                break
            campos.append((b[:11].split(b'\x00')[0].decode('latin1'), b[16]))
        f.seek(hsize)
        for _ in range(nrec):
            r = f.read(rsize)
            pos, rec = 1, {}
            for nome, tam in campos:
                rec[nome] = r[pos:pos + tam].decode('utf-8', 'replace').strip()
                pos += tam
            yield rec


def le_shx(caminho):
    dados = Path(caminho).read_bytes()[100:]
    return [struct.unpack('>i', dados[i:i + 4])[0] * 2 for i in range(0, len(dados), 8)]


def le_poligono(shp, offset):
    shp.seek(offset + 8)                       # pula o cabeçalho do registro
    tipo = struct.unpack('<i', shp.read(4))[0]
    if tipo not in (5, 15, 25):                # Polygon / PolygonZ / PolygonM
        return None, None
    bbox = struct.unpack('<4d', shp.read(32))
    nparts, npts = struct.unpack('<2i', shp.read(8))
    partes = struct.unpack(f'<{nparts}i', shp.read(4 * nparts))
    pts = struct.unpack(f'<{npts * 2}d', shp.read(16 * npts))
    aneis = []
    for i, ini in enumerate(partes):
        fim = partes[i + 1] if i + 1 < nparts else npts
        aneis.append([(pts[j * 2], pts[j * 2 + 1]) for j in range(ini, fim)])
    return bbox, aneis


def decima(anel, max_pts):
    if len(anel) <= max_pts:
        passo = 1
    else:
        passo = len(anel) // max_pts + 1
    pontos = anel[::passo]
    if pontos[-1] != anel[-1]:
        pontos.append(anel[-1])
    return [[round(x, 4), round(y, 4)] for x, y in pontos]


def main():
    pasta = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
    shp_path = next(pasta.glob('*.shp'))
    base = shp_path.with_suffix('')
    print(f'Lendo {base.name} …')

    offsets = le_shx(base.with_suffix('.shx'))
    indice, poligonos = [], []
    with open(shp_path, 'rb') as shp:
        for i, rec in enumerate(le_dbf(base.with_suffix('.dbf'))):
            if rec.get('classe') != 'GLEBAFED':
                continue
            bbox, aneis = le_poligono(shp, offsets[i])
            if not bbox:
                continue
            cx, cy = (bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2
            indice.append({
                'n': rec['nome'], 'uf': rec['uf'], 'm': rec['municipio'].title(),
                'cx': round(cx, 5), 'cy': round(cy, 5),
                'ha': round(float(rec['area_ha'] or 0)),
            })
            # TODAS as UFs ganham polígono de exibição (arquivos por UF, carga sob demanda):
            # descarta anéis-fiapo (diagonal < ~500 m) e mantém os 6 maiores por gleba
            uteis = []
            for a in aneis:
                xs = [p[0] for p in a]; ys = [p[1] for p in a]
                diag = max(xs) - min(xs) + max(ys) - min(ys)
                if diag >= 0.005:
                    uteis.append((diag, a))
            uteis.sort(reverse=True, key=lambda t: t[0])
            if not uteis:
                continue
            poligonos.append({
                'n': rec['nome'], 'uf': rec['uf'], 'm': rec['municipio'].title(),
                'bbox': [round(v, 4) for v in bbox],
                'aneis': [decima(a, MAX_PTS_ANEL) for _, a in uteis[:6]],
            })

    indice.sort(key=lambda g: (g['uf'], g['m'], g['n']))
    (WEB / 'glebas-index.json').write_text(
        json.dumps(indice, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    kb = lambda p: (WEB / p).stat().st_size / 1024
    ufs = sorted({g['uf'] for g in indice})
    dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
    # um arquivo por UF (carga sob demanda) + o pacote inicial com a UF de exemplo
    for uf in ufs:
        do_uf = [p for p in poligonos if p['uf'] == uf]
        (WEB / f'glebas-poly-{uf}.json').write_text(dump(do_uf), encoding='utf-8')
    inicial = [p for p in poligonos if p['uf'] == UF_PACOTE_INICIAL]
    (WEB / 'glebas-poly.json').write_text(dump(inicial), encoding='utf-8')

    print(f'{len(indice)} glebas federais em {len(ufs)} UFs: {" ".join(ufs)}')
    print(f'glebas-index.json: {kb("glebas-index.json"):.0f} KB')
    print(f'glebas-poly.json (pacote inicial {UF_PACOTE_INICIAL}): {len(inicial)} polígonos, {kb("glebas-poly.json"):.0f} KB')
    for uf in ufs:
        print(f'  glebas-poly-{uf}.json: {kb(f"glebas-poly-{uf}.json"):.0f} KB')


if __name__ == '__main__':
    main()
