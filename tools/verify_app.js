// E2E da demo GeoCampo (formato app de campo): fluxo de cadastro em etapas,
// tap no mapa → coordenadas + chips de área, validações, download offline com
// integridade e a PROVA: rede desligada + reload funcionando via IndexedDB.
// Uso: node tools/verify_app.js  (web-demo servida em http://localhost:8124)
const { chromium, devices } = require('playwright');

const URL = 'http://localhost:8124/';
const OUT = process.env.OUT_DIR || '/tmp/evid_app';

(async () => {
  const fs = require('fs'); fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  let falhas = 0;
  const ok = (c, m) => { console.log((c ? 'PASS' : 'FAIL') + ' — ' + m); if (!c) falhas++; };

  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();

  // Tiles ArcGIS mockados: PNG 1x1 servido localmente (o sandbox não alcança arcgisonline)
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  let tilesServidos = 0;
  await ctx.route('**/World_Imagery/**', route => { tilesServidos++;
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }); });
  // API de Malhas IBGE mockada: 2 "municípios" MultiPolygon cobrindo a reserva fictícia
  await ctx.route('**/servicodados.ibge.gov.br/api/v3/malhas/**', route => route.fulfill({
    status: 200, contentType: 'application/vnd.geo+json',
    body: JSON.stringify({ type: 'FeatureCollection', features: [
      { type: 'Feature', properties: { codarea: '3302254' }, geometry: { type: 'MultiPolygon',
        coordinates: [[[[-45.0, -22.6], [-44.8, -22.6], [-44.8, -22.2], [-45.0, -22.2], [-45.0, -22.6]]]] } },
      { type: 'Feature', properties: { codarea: '3304557' }, geometry: { type: 'Polygon',
        coordinates: [[[-44.8, -22.6], [-44.5, -22.6], [-44.5, -22.2], [-44.8, -22.2], [-44.8, -22.6]]] } },
    ] }),
  }));
  await ctx.route('**/servicodados.ibge.gov.br/api/v1/localidades/**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify([{ id: 3302254, nome: 'Itatiaia Fictícia' }, { id: 3304557, nome: 'Resende Fictícia' }]),
  }));
  // BrasilAPI mockada para o teste da cascata online (agora com street → geocodificação OSM)
  await ctx.route('**/brasilapi.com.br/api/cep/v2/20260142', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ cep: '20260142', state: 'RJ', city: 'Rio de Janeiro',
      neighborhood: 'Tijuca', street: 'Rua Conde de Bonfim',
      location: { type: 'Point', coordinates: { longitude: '-43.2311', latitude: '-22.9187' } } }),
  }));
  // Nominatim mockado: devolve o ponto do logradouro (precisão de rua)
  await ctx.route('**/nominatim.openstreetmap.org/search**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify([{ lat: '-22.9249', lon: '-43.2278' }]),
  }));
  // Demais CEPs: serviços online indisponíveis (aborta rápido) → exercita o fallback offline
  await ctx.route('**/brasilapi.com.br/api/cep/v2/27540001', route => route.abort());
  await ctx.route('**/brasilapi.com.br/api/cep/v2/27540000', route => route.abort());
  await ctx.route('**/viacep.com.br/**', route => route.abort());

  await page.goto(URL);
  await page.waitForFunction(() => window.mapSel === undefined || document.querySelector('#mapSel svg'));
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).some(r => r.active));

  // Etapa 1: validação de obrigatório
  await page.click('#btnAvancar');
  ok(await page.isVisible('#eNome'), 'etapa 1 bloqueia avanço sem nome (mensagem de erro)');
  await page.fill('#fNome', 'Ponto d’água da trilha norte');
  await page.selectOption('#fTipo', { index: 0 });
  await page.click('#btnAvancar');
  ok(await page.isVisible('#mapSel'), 'etapa 2 exibe o mapa embutido no formulário');

  // Tap no mapa → coordenadas preenchidas + chips de área
  const bb = await page.locator('#mapSel').boundingBox();
  await page.mouse.click(bb.x + bb.width * 0.5, bb.y + bb.height * 0.45);
  await page.waitForTimeout(200);
  const lat = await page.inputValue('#fLat'), lng = await page.inputValue('#fLng');
  ok(lat !== '' && lng !== '', `tap no mapa preencheu coordenadas (${lat}, ${lng})`);
  await page.screenshot({ path: OUT + '/1-etapa2-mapa.png' });

  // Coordenada digitada fora do Brasil → erro
  await page.fill('#fLat', '48.85'); await page.fill('#fLng', '2.35');
  await page.waitForTimeout(700);
  ok(await page.isVisible('#mForaBrasil'), 'coordenada fora do Brasil gera ERRO (vermelho)');
  // Dentro do Brasil, fora da reserva → alerta âmbar
  await page.fill('#fLat', '-15.80'); await page.fill('#fLng', '-47.90');
  await page.waitForTimeout(700);
  ok(await page.isVisible('#mForaArea'), 'fora da área da reserva gera ALERTA (âmbar), não erro');
  // Volta para ponto válido via tap
  await page.mouse.click(bb.x + bb.width * 0.5, bb.y + bb.height * 0.45);
  await page.waitForTimeout(200);

  // Basemap satélite: tiles renderizados (mockados) + atribuição
  await page.waitForTimeout(600);
  const nImgs = await page.evaluate(() => document.querySelectorAll('#mapSel .tiles img').length);
  ok(nImgs > 0 && tilesServidos > 0, `basemap satélite renderiza tiles Mercator (${nImgs} tiles no viewport)`);
  ok(await page.isVisible('#mapSel .attrib'), 'atribuição Esri visível com satélite ligado');

  // Módulo de download de tiles: recentra na reserva e baixa (estimativa → progresso → IndexedDB)
  await page.fill('#fLat', '-22.392152'); await page.fill('#fLng', '-44.829687');
  await page.waitForTimeout(800);
  await page.click('#btnTiles');
  await page.waitForFunction(() => /✓|Falha/.test(document.getElementById('offInfo').textContent), { timeout: 20000 });
  const infoTiles = await page.textContent('#offInfo');
  ok(/✓/.test(infoTiles), 'download de tiles concluído e salvo em IndexedDB: ' + infoTiles.trim());
  const nIDB = await page.evaluate(() => new Promise(res => {
    const rq = indexedDB.open('geocampo', 2);
    rq.onsuccess = () => { const tx = rq.result.transaction('tiles', 'readonly');
      const c = tx.objectStore('tiles').count(); c.onsuccess = () => res(c.result); };
  }));
  ok(nIDB > 0, `IndexedDB contém ${nIDB} tiles persistidos`);

  // CEP real via cascata online (BrasilAPI mockada) → origem rotulada
  await page.fill('#cepIn', '20260-142');
  await page.click('#cepBtn');
  await page.waitForFunction(() => /origem/.test(document.getElementById('cepMsg').textContent), { timeout: 5000 });
  const online = await page.textContent('#cepMsg');
  ok(/CEP \+ OSM/.test(online) && /logradouro/.test(online) && /Conde de Bonfim/.test(online),
    'CEP online geocodifica o LOGRADOURO (OSM) com origem rotulada: ' + online.trim());
  ok((await page.inputValue('#fLat')).startsWith('-22.924'), 'coordenada de RUA aplicada (não o centroide do provedor)');
  // volta para a reserva digitando coordenadas (debounce recentraliza o mapa)
  await page.fill('#fLat', '-22.392152'); await page.fill('#fLng', '-44.829687');
  await page.waitForTimeout(800);

  // Escala KM (estilo CNUC): razão 1:N + barra + rótulos em m/km
  const esc = await page.textContent('#mapSel .escala');
  ok(/1:[\d.]+/.test(esc) && /(km|m)/.test(esc), 'escala KM presente no mapa: ' + esc.replace(/\s+/g, ' ').trim());

  // Busca por CEP confiável → pin rotulado com precisão
  await page.fill('#cepIn', '27540-001');
  await page.click('#cepBtn');
  await page.waitForFunction(() => /precisão|✕/.test(document.getElementById('cepMsg').textContent), { timeout: 5000 });
  const okMsg = await page.textContent('#cepMsg');
  ok(/precisão ±/.test(okMsg), 'CEP confiável marca ponto com precisão rotulada: ' + okMsg.trim());
  const latCep = await page.inputValue('#fLat');
  ok(latCep !== '', 'coordenadas preenchidas pela busca de CEP');

  // CEP geral de município (dispersão 182 km) → aviso, SEM pin (ADR-002)
  await page.fill('#cepIn', '27540-000');
  await page.click('#cepBtn');
  await page.waitForFunction(() => /geral|✕/.test(document.getElementById('cepMsg').textContent), { timeout: 5000 });
  const geral = await page.textContent('#cepMsg');
  ok(/geral do município/.test(geral) && /NÃO marcado/.test(geral), 'CEP geral vira aviso e não crava pin (ADR-002)');
  ok(await page.inputValue('#fLat') === latCep, 'coordenada anterior preservada após CEP geral');

  // Municípios IBGE ao vivo: toggle carrega a malha (mock) e o pin ganha chip de município
  await page.click('#mapSel .mtoggle.mun');
  await page.waitForFunction(() => document.querySelector('#mapSel .mtoggle.mun').classList.contains('on'), { timeout: 8000 });
  const pathsMun = await page.evaluate(() => document.querySelectorAll('#mapSel svg path[stroke-dasharray="3 3"]').length);
  ok(pathsMun > 0, `camada de municípios IBGE renderizada (${pathsMun} contornos no viewport)`);
  const bbMun = await page.locator('#mapSel').boundingBox();
  await page.mouse.click(bbMun.x + bbMun.width * 0.4, bbMun.y + bbMun.height * 0.5);
  await page.waitForTimeout(300);
  const chipsMun = await page.textContent('#areasChips');
  ok(/IBGE/.test(chipsMun), 'pin identifica o município IBGE por point-in-polygon: ' + chipsMun.trim());

  // Busca por área → centraliza no centroide
  await page.click('#tabArea');
  await page.selectOption('#areaSel', { index: 1 });
  await page.waitForTimeout(200);
  ok(/centralizado/i.test(await page.textContent('#cepMsg')), 'busca por área centraliza o mapa');

  // Glebas federais CNFP/SFB (dados REAIS do asset): UF → gleba → centroide + camada + chip
  await page.selectOption('#glebaUf', 'AC');
  await page.waitForTimeout(200);
  ok(/glebas federais em AC/.test(await page.textContent('#cepMsg')), 'índice de glebas por UF: ' + (await page.textContent('#cepMsg')).trim());
  await page.selectOption('#glebaSel', { index: 1 });
  await page.waitForTimeout(400);
  const msgGleba = await page.textContent('#cepMsg');
  ok(/CNFP\/SFB 2024/.test(msgGleba) && /ha/.test(msgGleba), 'salto para a gleba com fonte citada: ' + msgGleba.trim());

  // Seleção MÚLTIPLA com chips coloridos (anatomia do formulário real)
  ok(/1 GLEBA SELECIONADA/.test(await page.textContent('#glebasT')), 'primeira gleba vira chip de seleção');
  await page.selectOption('#glebaSel', { index: 2 });
  await page.waitForTimeout(400);
  ok(/2 GLEBAS SELECIONADAS/.test(await page.textContent('#glebasT')), 'segunda gleba: seleção múltipla ativa');
  const corSel = await page.evaluate(() =>
    document.querySelectorAll('#mapSel svg path[stroke="#ffd166"], #mapSel svg path[stroke="#06d6a0"]').length);
  ok(corSel > 0, `glebas selecionadas destacadas no mapa com a cor do chip (${corSel} anéis coloridos)`);
  // chip → centraliza + aplica coordenada do centroide
  await page.click('#glebasChips .chip');
  await page.waitForTimeout(400);
  ok(/centroide aplicado/.test(await page.textContent('#cepMsg')), 'clique no chip aplica o centroide às coordenadas');
  ok((await page.inputValue('#fLat')) !== '', 'coordenadas preenchidas pelo chip da gleba');
  // × remove da seleção
  await page.click('#glebasChips .chip b');
  await page.waitForTimeout(300);
  ok(/1 GLEBA SELECIONADA/.test(await page.textContent('#glebasT')), 'botão × remove a gleba da seleção');
  const pathsGleba = await page.evaluate(() => document.querySelectorAll('#mapSel svg path[stroke="#e05252"]').length);
  ok(pathsGleba > 0, `polígonos de glebas renderizados no Acre (${pathsGleba} anéis no viewport)`);
  const chipGleba = await page.evaluate(() => {
    const g = glebasPoly.find(p => p.aneis[0].length > 10);
    const a = g.aneis[0];
    const cx = a.reduce((s, p) => s + p[0], 0) / a.length, cy = a.reduce((s, p) => s + p[1], 0) / a.length;
    aplicaCoord([cx, cy], 'tap');
    return document.getElementById('areasChips').textContent;
  });
  ok(/CNFP\/SFB/.test(chipGleba), 'pin dentro de gleba ganha chip: ' + chipGleba.trim().slice(0, 60));

  // UF sem polígono no pacote inicial (TO): a camada é carregada SOB DEMANDA
  await page.selectOption('#glebaUf', 'TO');
  await page.waitForTimeout(300);
  await page.selectOption('#glebaSel', { index: 1 });
  await page.waitForFunction(() => typeof glebasPoly !== 'undefined' &&
    glebasPoly.some(g => g.uf === 'TO'), { timeout: 10000 });
  await page.waitForTimeout(300);
  const corTO = await page.evaluate(() => {
    const sel = glebasSel[glebasSel.length - 1];
    return document.querySelectorAll(`#mapSel svg path[stroke="${sel.cor}"]`).length;
  });
  ok(corTO > 0, `gleba de TO destacada com a cor do chip após carga sob demanda (${corTO} anéis)`);
  await page.evaluate(() => { while (glebasSel.length > 1) glebasSel.pop(); renderGlebasSel(); ENGINES.forEach(m => m.render()); });
  // volta para a reserva para o restante do fluxo
  await page.click('#tabCep'); await page.fill('#cepIn', '');
  await page.fill('#fLat', '-22.392152'); await page.fill('#fLng', '-44.829687');
  await page.waitForTimeout(800);

  // Download offline com integridade (o details já abre expandido)
  await page.click('#btnBaixar');
  await page.waitForFunction(() => document.getElementById('offInfo').textContent.includes('íntegra'));
  ok(true, 'região baixada com integridade verificada');

  // Resumo e conclusão
  await page.click('#btnAvancar');
  const resumo = await page.textContent('#rArea');
  ok(await page.isVisible('#rNome'), 'etapa 3 mostra o resumo (área: ' + resumo.trim() + ')');
  await page.screenshot({ path: OUT + '/2-resumo.png' });
  await page.click('#btnAvancar'); // Concluir → vai para a aba Mapa
  await page.waitForTimeout(400);
  const emMapa = await page.isVisible('#mapFull');
  ok(emMapa, 'concluir salva o registro e abre a aba Mapa');
  const antes = await page.evaluate(() => document.querySelectorAll('#mapFull .mk,#mapFull .cluster').length);
  ok(antes > 0, `aba Mapa renderiza os registros (${antes} marcadores/clusters)`);
  await page.screenshot({ path: OUT + '/3-mapa.png' });

  // A PROVA OFFLINE (agora incluindo tiles vindos do IndexedDB)
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#mapFull .mk,#mapFull .cluster,#mapSel svg path').length > 0, { timeout: 15000 }).catch(() => {});
  await page.click('#tabMapa');
  await page.waitForTimeout(400);
  const depois = await page.evaluate(() => document.querySelectorAll('#mapFull .mk,#mapFull .cluster').length);
  ok(depois > 0, `OFFLINE + reload: mapa renderizou via IndexedDB (${depois} marcadores/clusters)`);
  const modo = await page.textContent('#fModo');
  ok(/OFFLINE/.test(modo), 'app sinaliza "DADOS DA REGIÃO OFFLINE"');
  const badge = (await page.textContent('#conStat')).trim();
  ok(badge === 'offline', 'badge de conexão mostra "offline"');
  // aproxima um nível para cair na faixa de zoom baixada (zi−1..zi+1 do formulário)
  await page.click('#mapFull .mctl button[data-a="in"]');
  await page.waitForFunction(() => [...document.querySelectorAll('#mapFull .tiles img')]
    .some(i => i.src.startsWith('blob:')), { timeout: 10000 }).catch(() => {});
  const tilesOff = await page.evaluate(() => [...document.querySelectorAll('#mapFull .tiles img')]
    .filter(i => i.src.startsWith('blob:')).length);
  ok(tilesOff > 0, `OFFLINE: ${tilesOff} tiles servidos do IndexedDB (blob:) sem rede`);
  await page.screenshot({ path: OUT + '/4-offline.png' });

  await browser.close();
  console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
  process.exit(falhas ? 1 : 0);
})();
