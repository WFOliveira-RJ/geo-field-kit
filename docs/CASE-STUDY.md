# Case study — Geolocalização offline-first para coleta em campo

*Rascunho v1. Contexto: competências exercidas em produção num sistema de coleta em campo
de um órgão federal (sob confidencialidade). Tudo aqui é reconstruído em clean-room com
dados públicos; números citados são medidos sobre bases abertas pelos scripts de `tools/`.*

## 1. O cenário

Coleta georreferenciada em áreas rurais remotas do Brasil. Restrições que moldaram tudo:

- Conectividade zero durante a coleta — o preparo acontece antes, na cidade.
- Aparelhos Android modestos, armazenamento limitado.
- O dado geográfico é insumo de decisão pública: errar coordenada tem custo real.
- Dois clientes (app de campo e portal web de gestão) que precisam mostrar
  exatamente a mesma verdade geográfica.

## 2. Arquitetura em uma frase

Basemap raster sob demanda (tiles baixados por região antes do campo), camadas vetoriais
como assets estáticos curados (mesma fonte para mobile e web), geocodificação em cascata
com degradação honesta quando offline, e sincronização posterior ao retorno da rede.

```mermaid
flowchart LR
  subgraph Preparo["Preparo (online)"]
    T[Download de tiles por região<br/>estimativa + integridade + retomada]
    V[Assets vetoriais curados<br/>limites municipais, glebas]
    C[Asset de CEPs com dispersão<br/>derivado do CNEFE]
  end
  subgraph Campo["Campo (offline)"]
    M[Mapa: tiles em cache + vetores locais]
    G[Busca CEP offline com precisão rotulada]
    F[Fila local de cadastros]
  end
  subgraph Retorno["Retorno (online)"]
    S[Sincronização com API]
    W[Portal web: mesmos assets vetoriais]
  end
  Preparo --> Campo --> Retorno
```

## 3. Os problemas difíceis e como foram resolvidos

### 3.1 Download de mapas por região

Tiles raster de satélite são o item mais pesado do preparo. O serviço de download
precisou de: estimativa de tamanho antes de baixar (o usuário decide se cabe),
limite de tiles por pedido, concorrência controlada, verificação de tiles corrompidos,
retomada de download interrompido, limpeza de cache antigo e indicador de espaço em disco.
A verificação de cobertura ("a região que você vai visitar está baixada?") usa
Haversine + bounding box com margem regional.

### 3.2 Camadas vetoriais que funcionam offline

Limites municipais (IBGE, 5.573 polígonos), sedes municipais e glebas públicas federais
(SFB/CNFP) precisavam aparecer sobre o mapa — offline. Decisões:

- Shapefiles → GeoJSON simplificado (Douglas-Peucker), reduzindo dezenas de MB para
  um pacote embarcável; a precisão de coordenada domina o tamanho final, mais que a
  simplificação de vértices.
- Parse fora da thread de UI (isolate), cache por camada, filtro por viewport e
  zoom mínimo por camada — sem isso, 5 mil polígonos travam qualquer render.
- Recorte de dados orientado pelo domínio, não por região administrativa "óbvia":
  o recorte correto era "municípios com gleba" (577 em 18 UFs), não "Amazônia Legal" —
  que deixaria 136 glebas de fora sem explicação.

### 3.3 CEP offline sem mentir (a decisão de que mais me orgulho)

Havia um fallback que, offline, resolvia qualquer CEP para a capital do estado — pin
cravado no mapa como se fosse o endereço. Tecnicamente "funcionava"; era uma mentira
silenciosa. Foi removido, e a reconstrução partiu de medição:

- Fonte: CNEFE/IBGE (Censo 2022), público, já em GeoJSON, mesmo CRS do projeto
  (SIRGAS 2000 / EPSG:4674).
- Na UF de amostra: ~410 mil endereços → ~3 mil CEPs; 95% geocodificados no melhor nível.
- Métrica decisiva: **dispersão por CEP** (diagonal do bbox dos endereços daquele CEP).
  Mediana 0,28 km — 80% dos CEPs são confiáveis. Mas ~1,4% dispersam de 20 a 320 km:
  são os CEPs "gerais de município", que concentram justamente os endereços rurais.
- Conclusão de arquitetura: o centroide de um CEP com 181 km de dispersão não significa
  nada. A dispersão vai para dentro do asset e governa o comportamento: CEP confiável
  vira pin rotulado; CEP geral vira aviso, nunca pin.

Regra que ficou: **precisão não se assume, se mede; e o que se mostra ao usuário
carrega o rótulo da própria incerteza.**

### 3.4 Paridade web × mobile

O portal web (Angular + Leaflet) e o app (Flutter + flutter_map) renderizam as mesmas
camadas a partir dos mesmos assets — um ADR formalizou que a fonte única de verdade é o
GeoJSON curado, e que APIs vivas de terceiros ficam restritas a camadas de contexto e
basemap. Divergência entre o que o gestor vê na web e o que o campo viu no celular
seria um defeito de produto, não um detalhe técnico.

### 3.5 UX geográfica: alerta ≠ erro

Coordenada fora do estado esperado é **alerta** (âmbar): o mundo real tem casos
legítimos na fronteira. Coordenada fora do Brasil é **erro** (vermelho). Formulários
com mapa embutido, sincronização bidirecional campo↔mapa e debounce na validação de
digitação. Detalhes pequenos; são eles que fazem agente de campo confiar no app.

## 4. Números do kit (reproduzíveis pelos scripts)

| Métrica | Valor | Script |
|---------|-------|--------|
| Municípios brasileiros (malha IBGE) | 5.573 | fetch_malhas.mjs |
| Endereços CNEFE na UF de amostra (AC) | ~410 mil | analyze_cep_dispersion.mjs |
| CEPs distintos (AC) | ~3.000 | analyze_cep_dispersion.mjs |
| Dispersão mediana por CEP | ~0,28 km | analyze_cep_dispersion.mjs |
| CEPs com dispersão > 50 km | ~1,4% | analyze_cep_dispersion.mjs |
| Pacote offline da demo web | 28,4 KB / 7 chunks | make_chunks.py (web-demo) |

## 5. O que eu faria diferente

- Começar pela métrica de dispersão antes de qualquer código de geocodificação.
- Ter formalizado os ADRs desde a primeira sprint — as decisões existiam, o registro veio depois.
- Orçamento de performance explícito por camada vetorial desde o dia 1.
