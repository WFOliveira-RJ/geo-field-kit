#!/usr/bin/env node
/**
 * Análise de dispersão geográfica por CEP sobre o CNEFE/IBGE (Censo 2022).
 * A métrica que decide se um CEP pode virar pin no mapa (ver ADR-002).
 *
 * Entrada: arquivo GeoJSON do CNEFE (por UF ou por município), descompactado.
 *   Download manual (arquivos grandes; SP ~1,1 GB — prefira por município):
 *   https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/GeoJSON/
 *
 * Uso:
 *   node tools/analyze_cep_dispersion.mjs data/cnefe/qg_810_endereco_UF12.json
 *
 * Processa em STREAMING (linha a linha) — nunca carrega o arquivo inteiro.
 * Saída:
 *   - resumo no console (CEPs, distribuição de dispersão, mediana, top dispersos)
 *   - data/ceps/ceps-dispersao.json: 1 registro por CEP
 *     {cep, lat, lng, n, dispersao_km, nv_geo_min}
 */
import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';

const arq = process.argv[2];
if (!arq) { console.error('Informe o arquivo CNEFE GeoJSON.'); process.exit(1); }

const R = 6371.0088;
const rad = d => d * Math.PI / 180;
function haversineKm(la1, lo1, la2, lo2) {
  const a = Math.sin(rad(la2 - la1) / 2) ** 2 +
            Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Agregado por CEP: bbox incremental + contagem + melhor nível de geocodificação
const ceps = new Map();
let total = 0;

const rl = createInterface({ input: createReadStream(arq), crlfDelay: Infinity });
// O CNEFE GeoJSON traz 1 Feature por linha (FeatureCollection "linearizada") —
// extraímos por regex leve em vez de JSON.parse da linha inteira quando possível.
for await (const linha of rl) {
  const i = linha.indexOf('"coordinates":[');
  if (i < 0) continue;
  const coords = linha.slice(i + 15, linha.indexOf(']', i)).split(',');
  const lng = parseFloat(coords[0]), lat = parseFloat(coords[1]);
  const mCep = linha.match(/"CEP":"?(\d{8})/);
  if (!mCep || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  const mNv = linha.match(/"NV_GEO_COORD":"?(\d)/);
  const nv = mNv ? +mNv[1] : 9;

  const cep = mCep[1];
  let a = ceps.get(cep);
  if (!a) { a = { n: 0, minLat: lat, maxLat: lat, minLng: lng, maxLng: lng, nv: 9 }; ceps.set(cep, a); }
  a.n++;
  if (lat < a.minLat) a.minLat = lat; if (lat > a.maxLat) a.maxLat = lat;
  if (lng < a.minLng) a.minLng = lng; if (lng > a.maxLng) a.maxLng = lng;
  if (nv < a.nv) a.nv = nv;
  if (++total % 100000 === 0) process.stdout.write(`\r${total.toLocaleString('pt-BR')} endereços…`);
}

// Dispersão = diagonal do bbox; centroide = centro do bbox
const registros = [...ceps.entries()].map(([cep, a]) => ({
  cep,
  lat: +((a.minLat + a.maxLat) / 2).toFixed(6),
  lng: +((a.minLng + a.maxLng) / 2).toFixed(6),
  n: a.n,
  dispersao_km: +haversineKm(a.minLat, a.minLng, a.maxLat, a.maxLng).toFixed(2),
  nv_geo_min: a.nv,
}));

await mkdir('data/ceps', { recursive: true });
await writeFile('data/ceps/ceps-dispersao.json', JSON.stringify(registros));

// Resumo
const d = registros.map(r => r.dispersao_km).sort((x, y) => x - y);
const mediana = d[Math.floor(d.length / 2)];
const faixa = lim => d.filter(v => v < lim).length;
console.log(`\n\nEndereços: ${total.toLocaleString('pt-BR')}  |  CEPs distintos: ${registros.length.toLocaleString('pt-BR')}`);
console.log(`Dispersão mediana: ${mediana} km`);
console.log(`< 1 km: ${(100 * faixa(1) / d.length).toFixed(1)}%  |  1–5: ${(100 * (faixa(5) - faixa(1)) / d.length).toFixed(1)}%  |  5–20: ${(100 * (faixa(20) - faixa(5)) / d.length).toFixed(1)}%  |  20–50: ${(100 * (faixa(50) - faixa(20)) / d.length).toFixed(1)}%  |  > 50 km: ${(100 * (d.length - faixa(50)) / d.length).toFixed(1)}%`);
console.log('\nTop 5 CEPs mais dispersos (candidatos a "CEP geral de município" — NÃO viram pin):');
for (const r of [...registros].sort((a, b) => b.dispersao_km - a.dispersao_km).slice(0, 5))
  console.log(`  ${r.cep}  ${String(r.dispersao_km).padStart(7)} km  ${String(r.n).padStart(7)} endereços`);
console.log('\nAsset gerado: data/ceps/ceps-dispersao.json (usar com limiar de confiança — ver ADR-002)');
