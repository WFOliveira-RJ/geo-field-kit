# ADR-003 — Offline com prova: app shell no service worker, dados em chunks verificados

**Status:** Aceito
**Contexto:** PWA de campo precisa abrir e operar com rede desligada. "Funciona offline"
costuma ser afirmação sem prova — cache HTTP do navegador mascara o caminho real.

## Decisão

1. **Separação de responsabilidades:** o service worker cacheia apenas o app shell
   (HTML, manifest, ícones). Dados vetoriais NÃO passam pelo SW.
2. **Dados por download explícito:** o usuário baixa a região; o app mostra estimativa
   de tamanho antes, progresso durante, e verifica **SHA-256 por chunk** contra um
   manifest gerado no build. Chunks válidos vão para IndexedDB.
3. **Carga com fallback honesto:** rede primeiro com `cache: no-store` (para que, sem
   rede, o fetch falhe de verdade e o fallback IndexedDB seja exercitado — não o cache
   HTTP); a UI sinaliza quando está operando com dados offline.
4. **Prova automatizada:** teste E2E desliga a rede (`setOffline`), recarrega e exige
   mapa renderizado, dados presentes e cadastro funcionando. Sem esse teste verde,
   o offline não é considerado entregue.

## Consequências

- (+) Integridade verificável; usuário controla o que ocupa o disco; shell atualizável
  independente dos dados.
- (+) O bug clássico "parecia offline mas era cache HTTP" é detectado pelo próprio teste
  (aconteceu durante o desenvolvimento deste kit e o teste pegou).
- (−) Mais partes móveis que um SW "cache tudo"; o manifest de chunks precisa ser
  regenerado a cada mudança de dados.
