// GeoHub-LiquiSite — controllo nel browser dei punti CPT con fs = 0 kPa (D6, v1.0.2).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// L'avviso compare nel riepilogo sotto il FS minimo e la riga nel rapporto di stampa, con intervalli
// separati se i punti non sono contigui. File serviti da disco, rete esterna bloccata.
// Uso: node verifiche/browser/verifica_fs_zero.mjs
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = 'http://liquisite.test/';
const TIPI = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const CHROME = ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));

let ok = 0, ko = 0;
const check = (nome, ottenuto, atteso) => {
  const a = JSON.stringify(ottenuto), b = JSON.stringify(atteso);
  if (a === b) ok++; else { ko++; console.log('  ERRORE ' + nome + ': ' + a + ' (atteso ' + b + ')'); }
};

let browser;
try { browser = await chromium.launch(); } catch (e) { if (!CHROME) throw e; browser = await chromium.launch({ executablePath: CHROME }); }
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const erroriJS = [], dialoghi = [];
let accetta = true;
page.on('pageerror', e => erroriJS.push(e.message));
page.on('dialog', d => { dialoghi.push(d.message()); accetta ? d.accept() : d.dismiss(); });
await page.route('**/*', async (route) => {
  const url = new URL(route.request().url());
  if (url.origin + '/' !== BASE) return route.abort();
  const file = path.join(RADICE, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(RADICE) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ path: file, contentType: TIPI[path.extname(file)] || 'application/octet-stream' });
});
await page.goto(BASE);
await page.waitForFunction(() => window.LiquiUI && window.Chart);
await page.evaluate(() => { window.print = () => {}; });


const avviso = () => page.evaluate(() => { const a = document.querySelector('#riepilogo .alert-fs0'); return a ? a.innerText.replace(/\s+/g, ' ').trim() : null; });
// righe della tabella di riepilogo del rapporto di stampa: [etichetta, valore]
const stampa = () => page.evaluate(() => [...document.querySelectorAll('#stampa .st-tab tr')].map(t => [...t.cells].map(c => c.innerText.trim())));
const ETICHETTA = 'Punti con fs = 0 kPa non calcolati (sotto falda, esclusi dal FS minimo)';
const rigaFs0 = (righe) => { const i = righe.findIndex(r => r[0] === ETICHETTA); return i < 0 ? null : { valore: righe[i][1], precedente: righe[i - 1] && righe[i - 1][0] }; };
const fsZero = (zeta) => page.evaluate((zs) => {
  const pv = window.LiquiUI.stato.pr.prove[0], jz = pv.colonne.indexOf('z'), jf = pv.colonne.indexOf('fs');
  for (const z of zs) { const d = pv.dati.find(x => Math.abs(x[jz] - z) < 1e-9); if (d) d[jf] = 0; }
}, zeta);

await page.click('#btnEsempio'); await page.click('#btnQuickCalcola'); await page.waitForTimeout(400);

console.log('1. Esempio senza fs = 0: nessun avviso, in stampa «nessuno»');
{
  check('nessun avviso nel riepilogo', await avviso(), null);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await page.waitForTimeout(200);
  check('riga di stampa con «nessuno», dopo il FS minimo', rigaFs0(await stampa()), { valore: 'nessuno', precedente: 'FS minimo calcolato' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
}

console.log('2. Punti con fs = 0 contigui e isolati');
{
  await fsZero([5.00, 5.02, 5.04, 9.00, 1.00]);
  await page.click('#btnQuickCalcola'); await page.waitForTimeout(400);
  const a = await avviso();
  check('avviso nel riepilogo', a && a.includes('4 punti sotto falda in 2 intervalli non contigui: 5,00–5,04 m (3 punti); z = 9,00 m (1 punto)') && /il FS minimo non li comprende/.test(a), true);
  check('avviso subito dopo i riquadri del FS minimo', await page.evaluate(() => { const a = document.querySelector('#riepilogo .alert-fs0'); return !!(a && a.previousElementSibling && a.previousElementSibling.classList.contains('kpi-row')); }), true);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await page.waitForTimeout(200);
  check('riga di stampa dopo il FS minimo, intervalli separati', rigaFs0(await stampa()),
    { valore: '4 punti sotto falda in 2 intervalli non contigui: 5,00–5,04 m (3 punti); z = 9,00 m (1 punto)', precedente: 'FS minimo calcolato' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
}

console.log('3. Prova SPT: nessuna riga');
{
  await page.evaluate(() => { const s = document.getElementById('selProva'); s.value = window.LiquiUI.stato.pr.prove[1].id; s.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(200);
  check('scenario attivo SPT', await page.evaluate(() => { const S = window.LiquiUI.stato.pr; return S.scenari.find(x => x.id === S.scenarioAttivo).metodo; }), 'bi2014Spt');
  await page.click('#btnQuickCalcola'); await page.waitForTimeout(400);
  check('nessun avviso', await avviso(), null);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await page.waitForTimeout(200);
  check('nessuna riga in stampa', rigaFs0(await stampa()), null);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
}

check('nessun errore JavaScript', erroriJS, []);
await browser.close();
console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
