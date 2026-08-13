// Grava o vídeo de demonstração da web-demo, incluindo a PROVA OFFLINE:
// baixar região → desligar a rede → recarregar → app continua funcionando.
// Frames PNG em /tmp/frames2 → montar com ffmpeg (mp4 + gif).
// Uso: node tools/record_offline_demo.js   (web-demo servida em http://localhost:8124)
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const dir = '/tmp/frames2';
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  let i = 0;
  const browser = await chromium.launch({ args: ['--force-device-scale-factor=1'] });
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 660 } });
  const page = await ctx.newPage();

  const shot = async (n = 1) => { for (let k = 0; k < n; k++) await page.screenshot({ path: `${dir}/f${String(i++).padStart(4, '0')}.png` }); };
  const mapa = () => page.locator('#mapwrap');

  await page.goto('http://localhost:8124/index.html');
  await page.waitForFunction(() => document.querySelectorAll('.mk,.cluster').length > 0);
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).some(r => r.active));
  await shot(12);                                     // 1. visão geral

  // 2. zoom + cluster + popup
  for (let z = 0; z < 2; z++) { await page.click('#zin'); await page.waitForTimeout(250); await shot(5); }
  const cl = page.locator('.cluster').first();
  if (await cl.count()) { await cl.click(); await page.waitForTimeout(300); await shot(7); }
  const mk = page.locator('.mk').first();
  if (await mk.count()) { await mk.click(); await page.waitForTimeout(300); await shot(10); }
  await page.locator('#popup .x').click().catch(() => {});
  await page.click('#btnFit'); await page.waitForTimeout(300); await shot(6);

  // 3. filtros
  const boxes = page.locator('#filtros .filtro input');
  await boxes.nth(2).click(); await shot(5);
  await boxes.nth(3).click(); await shot(7);
  await boxes.nth(2).click(); await boxes.nth(3).click(); await shot(4);

  // 4. baixar região p/ offline (progresso + integridade)
  await page.click('#btnBaixar');
  for (let k = 0; k < 14; k++) { await page.waitForTimeout(120); await shot(1); }
  await page.waitForFunction(() => document.getElementById('offInfo').textContent.includes('íntegra'));
  await shot(12);

  // 5. A PROVA: rede desligada + reload
  await ctx.setOffline(true);
  await page.waitForTimeout(400); await shot(8);      // badge fica "offline"
  await page.reload().catch(() => {});
  await page.waitForFunction(() => document.querySelectorAll('.mk,.cluster').length > 0, { timeout: 15000 });
  await shot(14);                                     // mapa de volta, dados do IndexedDB

  // 6. cadastro funcionando sem rede
  await page.click('#btnNova'); await shot(4);
  const bb = await mapa().boundingBox();
  await page.mouse.click(bb.x + bb.width * 0.62, bb.y + bb.height * 0.38);
  await page.waitForTimeout(250); await shot(4);
  await page.fill('#fNome', 'Registro offline 01'); await shot(5);
  await page.click('#fOk'); await page.waitForTimeout(300); await shot(12);

  await browser.close();
  console.log('frames:', i);
})();
