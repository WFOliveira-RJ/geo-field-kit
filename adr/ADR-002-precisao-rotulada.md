# ADR-002 — Nunca fabricar coordenada: precisão medida e rotulada

**Status:** Aceito
**Contexto:** Busca por CEP precisa funcionar offline. Um fallback ingênuo (CEP → ponto
fixo aproximado, ex.: capital do estado) "funciona" tecnicamente, mas crava no mapa um
pin indistinguível de um endereço real — uma mentira silenciosa para quem decide em campo.

## Decisão

1. Nenhum resultado de geocodificação é exibido sem **rótulo de origem e precisão**.
2. A base offline de CEPs é derivada do CNEFE/IBGE (público, Censo 2022, SIRGAS 2000),
   agregando endereços por CEP com: centroide, contagem e **dispersão** (diagonal do
   bounding box, via Haversine).
3. A dispersão é gravada no asset e **governa o comportamento da UI**:
   - dispersão ≤ limiar (sugestão inicial: 2 km) → pin com rótulo "CEP offline";
   - dispersão alta (CEP geral de município) → **não crava pin**; exibe aviso e mantém
     a referência anterior (ex.: sede do município), que é mais honesta.
4. Online, a cascata de geocodificação de rua continua preferencial; o caminho offline
   só entra quando a rede falha.

## Evidência que motivou a decisão (dados públicos, UF de amostra)

~410 mil endereços → ~3 mil CEPs. Mediana de dispersão: 0,28 km (80% < 1 km). Porém a
cauda: CEPs gerais de município com dispersão de 181–321 km, concentrando exatamente os
endereços rurais do caso de uso. Centroide de um CEP desses não é um lugar; é um sorteio.

## Consequências

- (+) O usuário sabe o que está vendo; erro de decisão por falsa precisão eliminado.
- (+) A métrica é reproduzível por script; o limiar é um parâmetro de produto, não mágica.
- (−) Cobertura offline menor que a do fallback ingênuo (isso é uma feature, não um bug).
- (−) Base do Censo envelhece; exige cadência de atualização (registrada como pendência).
