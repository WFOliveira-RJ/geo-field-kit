#!/usr/bin/env node
/**
 * Baixa a malha municipal do IBGE (API de Malhas v3) em GeoJSON.
 * Rodar na SUA máquina (Node 22+): o ambiente de build pode não ter acesso externo.
 *
 * Uso:
 *   node tools/fetch_malhas.mjs AC          # uma UF
 *   node tools/fetch_malhas.mjs AC RO AM    # várias UFs
 *
 * Saída: data/malhas/municipios-<UF>.geojson (com propriedade codarea = código IBGE)
 * Fonte: https://servicodados.ibge.gov.br/api/docs/malhas?versao=3
 */
import { mkdir, writeFile } from 'node:fs/promises';

const UFS = process.argv.slice(2).map(s => s.toUpperCase());
if (UFS.length === 0) {
  console.error('Informe ao menos uma UF. Ex.: node tools/fetch_malhas.mjs AC');
  process.exit(1);
}

const BASE = 'https://servicodados.ibge.gov.br/api/v3/malhas/estados';
const QS = 'formato=application/vnd.geo+json&intrarregiao=municipio&qualidade=intermediaria';

await mkdir('data/malhas', { recursive: true });

for (const uf of UFS) {
  const url = `${BASE}/${uf}?${QS}`;
  process.stdout.write(`IBGE malhas ${uf} … `);
  const r = await fetch(url, { headers: { accept: 'application/vnd.geo+json' } });
  if (!r.ok) { console.error(`HTTP ${r.status}`); process.exitCode = 1; continue; }
  const gj = await r.json();
  const out = `data/malhas/municipios-${uf}.geojson`;
  await writeFile(out, JSON.stringify(gj));
  console.log(`${gj.features?.length ?? '?'} municípios → ${out}`);
}

console.log('\nPróximo passo: node tools/simplify_precision.mjs (reduz casas decimais)');
