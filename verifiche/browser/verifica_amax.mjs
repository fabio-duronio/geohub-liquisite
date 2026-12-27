// GeoHub-LiquiSite — controllo nel browser dei metadati di a_max (v1.0.2, punto 2 della specifica).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Campi per origine nel pannello Scenario, stato della provenienza, stampa accanto ad a_max,
// testo dell'utente sempre con escape. File serviti da disco, rete esterna bloccata.
// Uso: node verifiche/browser/verifica_amax.mjs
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
page.on('pageerror', e => erroriJS.push(e.message));
page.on('dialog', d => { dialoghi.push(d.message()); d.accept(); });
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

const stampa = () => page.evaluate(() => document.getElementById('stampa').innerText);
// Interazioni da script: se un campo manca il controllo risulta non superato, senza attese né arresti.
const imposta = (id, valore) => page.evaluate(([id, v]) => {
  const el = document.getElementById(id); if (!el) return false;
  el.value = v; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); return true;
}, [id, valore]);
const campi = () => page.evaluate(() => ['scAmaxSL', 'scAmaxTR', 'scAmaxAg', 'scAmaxSS', 'scAmaxST', 'scAmaxMetodo', 'scAmaxRif', 'scAmaxApp', 'scAmaxAppVer', 'scAmaxNota'].filter(i => document.getElementById(i)));
const stato = () => page.evaluate(() => (document.getElementById('scAmaxProv') || {}).textContent || '');
const prepara = async () => {
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await page.waitForTimeout(300);
  const t = await stampa();
  const riga = await page.evaluate(() => { const th = [...document.querySelectorAll('#stampa th')].find(x => x.textContent === 'amax/g in superficie'); return th ? th.nextElementSibling.textContent : ''; });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  return { t, riga };
};

await page.evaluate(() => { window.print = () => {}; });
await page.click('#btnEsempio'); await page.click('#btnQuickCalcola'); await page.waitForTimeout(400);
await page.evaluate(() => document.querySelector('[data-open-section=secScenario]').click());

check('selettore dell\'origine: opzioni', await page.evaluate(() => [...document.querySelectorAll('#scAmaxOrigine option')].map(o => o.value)), ['', 'utente', 'base', 'rsl', 'altro']);
check('origine non indicata: nessun campo', [await page.evaluate(() => !!document.getElementById('scAmaxOrigine')), await campi()], [true, []]);
check('origine non indicata in stampa', /origine non indicata/.test((await prepara()).riga), true);

await imposta('scAmaxOrigine', 'rsl');
check('campi della RSL', await campi(), ['scAmaxSL', 'scAmaxTR', 'scAmaxAg', 'scAmaxMetodo', 'scAmaxRif', 'scAmaxApp', 'scAmaxAppVer', 'scAmaxNota']);
await imposta('scAmaxOrigine', 'altro');
check('campi di «altro»: solo la nota', await campi(), ['scAmaxNota']);
await imposta('scAmaxOrigine', 'base');
check('campi della pericolosità di base', await campi(), ['scAmaxSL', 'scAmaxTR', 'scAmaxAg', 'scAmaxSS', 'scAmaxST', 'scAmaxApp', 'scAmaxAppVer', 'scAmaxNota']);
check('incompleta: lo stato elenca i campi mancanti', /provenienza non documentata.*mancano.*stato limite.*nota/is.test(await stato()), true);
check('nota limitata a 300 caratteri', await page.evaluate(() => (document.getElementById('scAmaxNota') || {}).maxLength), 300);

await imposta('scAmaxSL', 'SLV'); await imposta('scAmaxTR', '475'); await imposta('scAmaxAg', '0,18');
await imposta('scAmaxSS', '1,4'); await imposta('scAmaxST', '1');
await imposta('scAmaxNota', '<img src=x onerror="window.__xss=1">');
check('completa: lo stato lo dice', /Provenienza documentata/.test(await stato()), true);
check('i metadati non rendono il risultato «non aggiornato»', await page.evaluate(() => !!document.querySelector('#statoCalcolo .badge-ok')), true);
const c = await prepara();
check('stampa: provenienza accanto ad a_max', /0,260 – .*pericolosità sismica di base.*TR 475 anni.*ag 0,180 g/s.test(c.riga), true);
check('stampa: il codice nella nota è mostrato come testo', c.riga.includes('<img src=x onerror="window.__xss=1">'), true);
check('nessun elemento creato dalla nota', await page.evaluate(() => [!!window.__xss, document.querySelectorAll('img[src="x"]').length]), [false, 0]);

await imposta('scAmaxTR', '');
check('stampa non bloccata e «provenienza non documentata»', /provenienza non documentata/.test((await prepara()).riga), true);
check('errori JavaScript', erroriJS, []);

await browser.close();
console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
