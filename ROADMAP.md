# Roadmap — geo-field-kit

Portfólio de geolocalização offline-first. Referência ao projeto real sempre **anônima**.
Meta declarada pelo William: "exibir o mapa, pesquisar no mapa e CEP, com GeoJSON de
glebas e municípios via APIs públicas — um diferencial para qualquer recrutador."

## Estado atual (v2, publicada)

App GeoCampo: cadastro em etapas com mapa embutido, chips de área por polígono, pin,
busca CEP offline com precisão rotulada (ADR-002), busca por área, escala KM (estilo CNUC),
download de região com SHA-256 + IndexedDB, prova offline E2E (18 testes), fallback de
dados embutidos (nunca abre vazia), `testar.cmd` para teste local sem servidor manual.

## Sprint MAPA REAL — ENTREGUE (exceto glebas SFB)

Feito e coberto por 27 testes E2E: projeção Web Mercator no motor; basemap ArcGIS World
Imagery ({z}/{y}/{x}) com atribuição e toggle satélite/vetor; módulo de download de tiles
da região (estimativa → progresso → concorrência 3 → retomada → IndexedDB) com exibição
offline provada (tiles servidos como blob: sem rede); cascata de CEP online
BrasilAPI → ViaCEP+Nominatim com origem/precisão rotuladas; municípios ao vivo pela API
de Malhas IBGE v3 (cache IndexedDB, UF pelo centro do mapa, filtro por viewport) e chip
do município do pin por point-in-polygon. PENDENTE: glebas SFB/CNFP (depende do download
do dado na máquina do William) e vídeo definitivo com imagem real.

## Sprint MAPA REAL (plano original, para referência)

1. **Projeção Web Mercator + camada de tiles raster** no motor próprio (~100 linhas, zero deps):
   basemap **Esri World Imagery** com atribuição quando online; fallback automático para a
   base vetorial offline. Alternância satélite/vetor.
2. **Municípios ao vivo — API de Malhas IBGE v3** (`servicodados.ibge.gov.br/api/v3/malhas`),
   GeoJSON direto no browser: camada de limites municipais com toggle, filtro por viewport,
   zoom mínimo e cache em IndexedDB (o padrão do ADR-001, agora com dado real).
3. **Glebas públicas federais (SFB/CNFP)**: script para baixar/simplificar na máquina do
   William → asset versionado → camada verde/contorno + busca UF → município → gleba por
   centroide (mesma anatomia do trabalho real).
4. **CEP online em cascata com rótulo de origem**: BrasilAPI v2 (coordenadas) → ViaCEP +
   Nominatim; offline permanece a base com dispersão (CNEFE). A UI sempre mostra DE ONDE
   veio a coordenada e com QUE precisão.
5. **"Mobile" = PWA no celular via GitHub Pages** (HTTPS): instalar, baixar região, desligar
   a rede na trilha — o vídeo definitivo do LinkedIn é esse.

**Pronto quando:** URL pública do Pages abre com satélite + municípios IBGE reais + busca
CEP/gleba funcionando, e o mesmo app instalado num celular opera offline com vídeo gravado.

## Sprint CASE (na sequência)

- Rodar `analyze_cep_dispersion.mjs` sobre CNEFE real (1 município AC) e substituir os
  números "~aproximados" do CASE-STUDY.md pelos medidos.
- README bilíngue com GIF novo; ADR-00X no repo architecture-decisions; post LinkedIn
  ("o CEP que dispersa 181 km").

## Pendências operacionais

- [ ] Correção do git: apagar `.git` da pasta-mãe; `--force` do nascentes-geo da pasta certa;
      amend do geo-field-kit removendo PUBLICAR_PORTFOLIO.md (3 blocos já enviados).
- [ ] Ativar GitHub Pages nos dois repos (Settings → Pages → main → root).
- [ ] Fixar os 4 repos no perfil do GitHub.

## Relação com os outros repos

`nascentes-geo` fica como está (origem do motor). `geo-field-kit` é o flagship —
CV e LinkedIn apontam para ele.
