# Teste local — passo a passo (Windows)

## 1. Subir a demo

**Duplo clique em `testar.cmd`** na raiz do projeto (usa Node, que já está instalado —
a máquina não tem Python). Ele sobe `http://localhost:8124` e abre o navegador.

Ou manualmente:

```cmd
cd /d D:\Desenvolvimento\Projetos\GItHub\geo-field-kit
node tools\serve.js web-demo 8124
```

IMPORTANTE: abrir o `index.html` direto com dois cliques (file://) NÃO funciona —
o navegador bloqueia o fetch dos dados e o service worker exige http/localhost ou HTTPS.

## 2. Testar o fluxo online

1. Pan (arrastar), zoom (roda do mouse — ancorado no cursor), clicar num cluster e num pin.
2. Filtros por status na lateral.
3. "+ Cadastrar" → clicar no mapa → nomear → Salvar.

## 3. Testar o modo mobile/touch (sem celular)

F12 → ícone de celular (Ctrl+Shift+M) → escolher "Pixel 7" → recarregar.
Painel de controles desce para baixo do mapa; arrastar com o "dedo" pana;
pinch: segurar Shift e arrastar (emulação de dois ponteiros do DevTools).

## 4. A prova offline (o teste que importa)

1. Clicar **"Baixar região p/ offline"** → aguardar "íntegra ✓" (7 chunks, ~28 KB).
2. F12 → aba **Network** → dropdown "No throttling" → **Offline**
   (ou desligue o Wi-Fi de verdade — mais honesto ainda).
3. **Recarregar a página (F5).**
4. Verificar: badge do topo fica **offline** (vermelho); mapa renderiza; rodapé mostra
   **"DADOS DA REGIÃO OFFLINE"**; cadastro continua funcionando.
5. Voltar para "No throttling" e recarregar: badge volta a "online".

Para limpar o estado salvo: F12 → Application → Storage → **Clear site data**.

## 5. Instalar como PWA (opcional)

Com a página aberta em localhost: ícone de instalação na barra de endereço
(ou menu ⋮ → "Instalar app"). Abre em janela própria, sem navegador.

## 6. Teste automatizado (o mesmo que roda na nuvem)

Requer Node 22 + Playwright instalado (`npm i -g playwright && npx playwright install chromium`):

```cmd
cd /d D:\Desenvolvimento\Projetos\GItHub\nascentes-geo
python -m http.server 8123   ^& :: (na pasta web, em outro terminal)
node tools\verify_offline.js
```

8 verificações: download com integridade, offline+reload, badge, cadastro offline,
layout mobile, pan por toque, pinch-zoom. Saída esperada: `TODOS OS TESTES PASSARAM`.

## 7. Pipeline de dados públicos (lição de casa da Sprint A/B)

```cmd
cd /d D:\Desenvolvimento\Projetos\GItHub\geo-field-kit
node tools\fetch_malhas.mjs AC
```

CNEFE (1 município para começar; link no cabeçalho do script):

```cmd
node tools\analyze_cep_dispersion.mjs data\cnefe\<arquivo-baixado>.json
```

Guarde a saída do console — os números entram no CASE-STUDY.md no lugar dos "~aproximados".
