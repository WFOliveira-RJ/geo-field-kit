// Vídeo da demo GeoCampo (formato app mobile): cadastro em etapas com mapa,
// área identificada por polígono, download offline e prova com rede desligada.
// Uso: node tools/record_app_demo.js  (web-demo em http://localhost:8124)
const { chromium, devices } = require('playwright');
const fs = require('fs');

(async () => {
  const dir = '/tmp/frames3';
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  let i = 0;
  const browser = await chromium.launch({ args: ['--force-device-scale-factor=1'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 780 }, hasTouch: true });
  const page = await ctx.newPage();
  const shot = async (n = 1) => { for (let k = 0; k < n; k++) await page.screenshot({ path: `${dir}/f${String(i++).padStart(4,'0')}.png` }); };

  await page.goto('http://localhost:8124/');
  await page.waitForFunction(() => document.querySelector('#mapSel svg') || document.querySelector('#et1'));
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).some(r => r.active));
  await shot(10);                                                 // etapa 1

  await page.fill('#fNome', 'Ponto d’água da trilha norte'); await shot(6);
  await page.click('#btnAvancar'); await page.waitForTimeout(300); await shot(8);   // etapa 2

  const bb = await page.locator('#mapSel').boundingBox();
  await page.mouse.click(bb.x + bb.width * 0.35, bb.y + bb.height * 0.35);          // tap no mapa
  await page.waitForTimeout(300); await shot(12);                 // pin + chip de área

  // digitando coordenada fora da reserva → alerta âmbar
  await page.fill('#fLat', '-15.80'); await page.fill('#fLng', '-47.90');
  await page.waitForTimeout(750); await shot(9);
  await page.mouse.click(bb.x + bb.width * 0.55, bb.y + bb.height * 0.60);
  await page.waitForTimeout(300); await shot(8);

  // download offline
  await page.click('details.offbox summary'); await shot(4);
  await page.click('#btnBaixar');
  for (let k = 0; k < 10; k++) { await page.waitForTimeout(120); await shot(1); }
  await page.waitForFunction(() => document.getElementById('offInfo').textContent.includes('íntegra'));
  await shot(9);

  await page.click('#btnAvancar'); await page.waitForTimeout(300); await shot(12);  // resumo
  await page.click('#btnAvancar'); await page.waitForTimeout(500); await shot(10);  // salvo → aba Mapa

  // prova offline
  await ctx.setOffline(true); await page.waitForTimeout(400); await shot(6);
  await page.reload().catch(() => {});
  await page.waitForFunction(() => document.querySelector('#et1'), { timeout: 15000 });
  await page.click('#tabMapa'); await page.waitForTimeout(500); await shot(14);     // mapa offline

  await browser.close();
  console.log('frames:', i);
})();
