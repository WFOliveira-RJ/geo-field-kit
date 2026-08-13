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

  // Escala KM (estilo CNUC): razão 1:N + barra + rótulos em m/km
  const esc = await page.textContent('#mapSel .escala');
  ok(/1:[\d.]+/.test(esc) && /(km|m)/.test(esc), 'escala KM presente no mapa: ' + esc.replace(/\s+/g, ' ').trim());

  // Busca por CEP confiável → pin rotulado com precisão
  await page.fill('#cepIn', '27540-001');
  await page.click('#cepBtn');
  await page.waitForTimeout(200);
  const okMsg = await page.textContent('#cepMsg');
  ok(/precisão ±/.test(okMsg), 'CEP confiável marca ponto com precisão rotulada: ' + okMsg.trim());
  const latCep = await page.inputValue('#fLat');
  ok(latCep !== '', 'coordenadas preenchidas pela busca de CEP');

  // CEP geral de município (dispersão 182 km) → aviso, SEM pin (ADR-002)
  await page.fill('#cepIn', '27540-000');
  await page.click('#cepBtn');
  await page.waitForTimeout(200);
  const geral = await page.textContent('#cepMsg');
  ok(/geral do município/.test(geral) && /NÃO marcado/.test(geral), 'CEP geral vira aviso e não crava pin (ADR-002)');
  ok(await page.inputValue('#fLat') === latCep, 'coordenada anterior preservada após CEP geral');

  // Busca por área → centraliza no centroide
  await page.click('#tabArea');
  await page.selectOption('#areaSel', { index: 1 });
  await page.waitForTimeout(200);
  ok(/centralizado/i.test(await page.textContent('#cepMsg')), 'busca por área centraliza o mapa');
  await page.click('#tabCep');

  // Download offline com integridade
  await page.click('details.offbox summary');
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

  // A PROVA OFFLINE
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
  await page.screenshot({ path: OUT + '/4-offline.png' });

  await browser.close();
  console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`);
  process.exit(falhas ? 1 : 0);
})();
