# geo-field-kit

**Geolocalização offline-first para trabalho de campo — um kit de engenharia, demonstrado
com dados públicos brasileiros (IBGE, SFB/CNFP, CNEFE).**

> Este repositório destila, em formato clean-room e com dados 100% públicos, as competências
> de geolocalização que exerci como arquiteto em um sistema real de coleta em campo para um
> órgão federal (projeto sob confidencialidade — nenhum código, tela ou dado do sistema
> original está aqui). O problema é real: **equipes de campo operam onde não existe rede.**

## O problema

Um agente precisa cadastrar ocorrências georreferenciadas em áreas rurais remotas:
sem 4G, sem Wi-Fi, às vezes por dias. O app precisa de mapa, endereçamento e validação
geográfica **antes** de sair para campo — e precisa ser honesto sobre a precisão do que
mostra quando está offline.

## O que o kit demonstra

| Módulo | Competência | Estado |
|--------|-------------|--------|
| `web-demo/` | Motor de mapa vetorial autocontido (zero dependências), PWA instalável, download de região com estimativa de tamanho, progresso, verificação SHA-256 e IndexedDB | Funcional |
| `tools/fetch_malhas.mjs` | Pipeline de dados públicos: malha municipal IBGE via API v3, streaming | Pronto |
| `tools/analyze_cep_dispersion.mjs` | Análise de dispersão geográfica por CEP sobre o CNEFE/IBGE (Censo 2022) — a métrica que decide se um CEP pode ou não virar um pin no mapa | Pronto |
| `adr/` | Decisões de arquitetura documentadas (fonte de dados, precisão rotulada, offline com integridade) | Publicado |
| `docs/CASE-STUDY.md` | O estudo de caso completo, com números | Rascunho |

## As três decisões que resumem o kit

**1. Fonte única de verdade geográfica é um GeoJSON curado, não uma API viva.**
Camadas vetoriais (limites municipais, glebas públicas federais) embarcadas como assets
simplificados garantem que web e mobile mostrem exatamente os mesmos polígonos — online
ou offline. APIs vivas ficam para camadas de contexto. [ADR-001](adr/ADR-001-fonte-geojson-estatica.md)

**2. Nunca fabricar coordenada: precisão se mede e se rotula.**
Análise real sobre o CNEFE (UF de amostra: Acre): ~410 mil endereços → ~3 mil CEPs distintos,
dispersão mediana de 0,28 km — mas CEPs rurais "gerais de município" dispersam **181 a 321 km**.
Cravar o centroide de um CEP desses seria mentir para o usuário. O kit calcula a dispersão,
grava no asset e a UI decide (e mostra) o nível de confiança. [ADR-002](adr/ADR-002-precisao-rotulada.md)

**3. Offline de verdade se prova com a rede desligada.**
App shell em service worker; dados em chunks com hash SHA-256 verificado no download e
armazenados em IndexedDB; teste automatizado (Playwright) que desliga a rede, recarrega
e exige o mapa funcionando. [ADR-003](adr/ADR-003-offline-chunks-integridade.md)

## Rodando a demo

```bash
cd web-demo
python -m http.server 8123
# http://localhost:8123 → "Baixar região p/ offline" → desligue a rede → recarregue
```

## Série de portfólio

1. [licensehub-api](../licensehub-api) — API Spring Boot com máquina de estados de domínio
2. [architecture-decisions](../architecture-decisions) — ADRs + C4
3. [nascentes-geo](../nascentes-geo) — demo PWA offline-first (origem do motor de mapa deste kit)
4. **geo-field-kit** — este repositório

---
*Todos os dados deste repositório são públicos (IBGE, SFB/CNFP, CNEFE) ou gerados por script.
Nenhuma informação de sistemas em que trabalhei está presente.*
