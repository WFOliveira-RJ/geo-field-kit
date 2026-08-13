# Roadmap — geo-field-kit

Portfólio de geolocalização offline-first. Referência ao projeto real sempre **anônima**
("sistema de coleta em campo para órgão federal"). Dados: públicos (IBGE/SFB/CNEFE).

## Sprint A — Identidade e dados reais (próxima)

- Rebrand da `web-demo/` para domínio neutro de campo ("pontos de interesse" /
  "ocorrências georreferenciadas") — hoje ela ainda carrega o tema nascentes (v0 herdada).
- Rodar no Windows: `node tools/fetch_malhas.mjs AC` e plugar a malha municipal real
  do Acre como camada vetorial na demo (toggle de camadas, filtro por viewport, zoom mínimo).
- `tools/simplify_precision.mjs`: reduzir casas decimais e medir efeito no tamanho
  (a tese do ADR-001).

**Pronto quando:** demo mostra camada IBGE real com toggle, offline, e o README tem o GIF novo.

## Sprint B — CEP com precisão rotulada (o coração do case)

- Baixar 1–2 municípios do CNEFE (AC) e rodar `analyze_cep_dispersion.mjs`.
- Busca por CEP na demo consumindo `ceps-dispersao.json`: CEP confiável → pin rotulado;
  CEP geral de município → aviso sem pin (ADR-002 em ação, visível).
- Atualizar CASE-STUDY.md com os números reproduzidos (substituir os "~aproximados").

**Pronto quando:** vídeo mostra os dois comportamentos (pin rotulado × aviso honesto).

## Sprint C — Glebas SFB/CNFP + busca

- Obter glebas públicas federais (SFB/CNFP, dados abertos) para a UF de amostra.
- Camada de glebas + busca por gleba com índice de centroides (UF → município → gleba).

## Sprint D — Publicação

- README bilíngue, GIF mobile, GitHub Pages (HTTPS habilita o PWA de verdade no celular).
- ADR-00X no repo `architecture-decisions` apontando para este kit.
- Post LinkedIn: a história do CEP que dispersa 181 km (gancho forte, zero confidencial).
- Revisão final de anonimato: nenhum nome de projeto/órgão/pessoa/URL interna.

## Relação com os outros repos

- `nascentes-geo` permanece como está (demo PWA completa; origem do motor de mapa).
- `geo-field-kit` é o flagship de geolocalização — é para ele que o LinkedIn aponta.
