# ADR-001 — Camadas vetoriais como GeoJSON estático curado, não API viva

**Status:** Aceito
**Contexto:** Sistema de coleta em campo (offline-first) + portal web de gestão precisam
exibir as mesmas camadas vetoriais (limites municipais, glebas públicas federais).

## Decisão

A fonte única de verdade das camadas vetoriais é um conjunto de arquivos GeoJSON
**curados e versionados no repositório**, gerados por pipeline a partir de fontes
públicas (IBGE, SFB/CNFP) com simplificação controlada. Web e mobile embarcam/consomem
os mesmos arquivos. APIs geográficas vivas (WMS/REST de terceiros) ficam restritas a
basemap raster e a futuras camadas de contexto, nunca à camada de negócio.

## Alternativas consideradas

1. **API viva do provedor (ArcGIS/WFS) para tudo** — rejeitada: exige rede (quebra o
   offline), e o conteúdo pode mudar sob os pés do usuário; web e mobile poderiam
   divergir entre si e do que foi validado.
2. **Banco espacial (PostGIS) servindo vetores** — rejeitada para o cliente de campo:
   adiciona infraestrutura e não resolve o offline do aparelho.
3. **GeoJSON estático curado** — aceita.

## Consequências

- (+) Funciona offline; paridade exata web × mobile; dado auditável e versionado.
- (+) Atualização é um PR: diff revisável do que mudou na cartografia.
- (−) Refresh não é automático; exige pipeline e cadência de atualização definida.
- (−) Tamanho embarcado precisa de orçamento (simplificação + precisão de coordenada).

## Notas de implementação

- Precisão de coordenada domina o tamanho do arquivo mais do que a simplificação de
  vértices — reduzir casas decimais antes de agredir a geometria.
- Filtro por viewport + zoom mínimo por camada no cliente; parse fora da thread de UI.
