// GeoHub-LiquiSite — controllo nel browser della copia di stratigrafia, falda ed esclusioni tra scenari (v1.0.2).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// «Copia dati di sito da…» nel pannello Scenario: conferma se la destinazione ha già strati, nessuna
// modifica se si annulla, risultato «non aggiornato» dopo la copia anche con dati identici, nessun
// calcolo automatico. File serviti da disco, rete esterna bloccata.
// Uso: node verifiche/browser/verifica_copia_scenari.mjs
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

const chiudi = () => page.evaluate(() => { const b = document.getElementById('closeSettings'); if (b && b.offsetParent) b.click(); });
const apriScenario = async () => { await chiudi(); await page.waitForTimeout(100); await page.click('[data-open-section="secScenario"]'); await page.waitForTimeout(150); };
const calcola = async () => { await chiudi(); await page.click('#btnQuickCalcola'); await page.waitForTimeout(500); };
const velo = () => page.evaluate(() => [...document.querySelectorAll('[data-velo]')].some(v => !v.hidden));
const attivo = () => page.evaluate(() => { const S = window.LiquiUI.stato.pr; const s = S.scenari.find(x => x.id === S.scenarioAttivo);
  return { id: s.id, zFalda: s.zFalda, strati: s.strati.length, ids: s.strati.map(x => x.id), note: s.note, Mw: s.Mw, metodo: s.metodo, risultato: !!S.risultati[s.id] }; });
const scenari = () => page.evaluate(() => window.LiquiUI.stato.pr.scenari.map(s => ({ id: s.id, nome: s.nome })));
const opzioni = () => page.evaluate(() => { const s = document.querySelector('#scenarioCampi #scCopiaDa');
  return s ? [...s.options].map(o => [o.value, o.textContent]) : null; });
// Scelta e clic tolleranti: senza i comandi i controlli falliscono, il programma non si blocca.
const scegli = (id) => page.evaluate((v) => { const s = document.querySelector('#scenarioCampi #scCopiaDa'); if (s) { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } }, id);
const pulsante = () => page.evaluate(() => { const b = document.querySelector('#scenarioCampi #scCopiaBtn'); return b ? { testo: b.textContent, disattivato: b.disabled } : null; });
const premi = async () => { await page.evaluate(() => { const b = document.querySelector('#scenarioCampi #scCopiaBtn'); if (b) b.click(); }); await page.waitForTimeout(300); };

await page.click('#btnEsempio'); await page.waitForTimeout(400);
const [sc0, sc1, sc2] = await scenari();

console.log('1. Comando nel pannello Scenario');
{
  await calcola();
  check('scenario attivo calcolato e aggiornato', [(await attivo()).risultato, await velo()], [true, false]);
  await apriScenario();
  const op = await opzioni();
  check('elenco: segnaposto e gli altri due scenari, con la prova', op && op.map(o => o[0]), ['', sc1.id, sc2.id]);
  check('elenco: nome della prova accanto allo scenario', op && /S1 SPT/.test(op[1][1]) && /CPTU 1/.test(op[2][1]), true);
  check('scenario attivo non in elenco', op && op.some(o => o[0] === sc0.id), false);
  check('pulsante disattivato senza scelta', await pulsante(), { testo: 'Copia', disattivato: true });
}

console.log('2. Annullando la conferma non cambia nulla');
{
  const prima = await attivo();
  await scegli(sc2.id);
  check('pulsante attivo dopo la scelta', await pulsante(), { testo: 'Copia', disattivato: false });
  accetta = false; dialoghi.length = 0;
  await premi();
  check('conferma con il numero di strati sostituiti', dialoghi.length === 1 && /7 strati/.test(dialoghi[0]), true);
  check('scenario invariato', await attivo(), prima);
  check('risultato ancora aggiornato', await velo(), false);
}

console.log('3. Copia con dati identici: risultato «non aggiornato», nessun calcolo');
{
  const prima = await attivo();
  await apriScenario();
  await scegli(sc1.id);
  accetta = true; dialoghi.length = 0;
  await premi();
  const dopo = await attivo();
  check('conferma mostrata', dialoghi.length, 1);
  check('strati sostituiti con id nuovi', [dopo.strati, dopo.ids.some(i => prima.ids.includes(i))], [7, false]);
  check('falda, Mw e metodo invariati (dati uguali o non copiati)', [dopo.zFalda, dopo.Mw, dopo.metodo], [prima.zFalda, prima.Mw, prima.metodo]);
  check('nota di copia', /copiate dallo scenario «S1 SPT – falda 1,8 m» il \d\d\/\d\d\/\d{4}\.$/.test(dopo.note), true);
  check('risultato non aggiornato (velo)', await velo(), true);
  check('nessun calcolo automatico: pulsante «Ricalcola scenario»', await page.evaluate(() => document.getElementById('btnQuickCalcola').textContent), 'Ricalcola scenario');
}

console.log('4. Copia con falda diversa');
{
  await calcola();
  check('ricalcolato', await velo(), false);
  await apriScenario();
  await scegli(sc2.id);
  dialoghi.length = 0;
  await premi();
  check('falda copiata', (await attivo()).zFalda, 1);
  check('campo falda della stratigrafia aggiornato', await page.evaluate(() => document.getElementById('scFalda').value), '1');
  check('risultato non aggiornato', await velo(), true);
}

console.log('5. Destinazione senza strati: nessuna conferma');
{
  await chiudi();
  await page.evaluate(() => { const S = window.LiquiUI.stato.pr; const s = S.scenari.find(x => x.id === S.scenarioAttivo); s.strati = []; });
  await apriScenario();
  await scegli(sc1.id);
  dialoghi.length = 0;
  await premi();
  check('nessuna conferma', dialoghi, []);
  check('strati copiati', (await attivo()).strati, 7);
}

check('nessun errore JavaScript', erroriJS, []);
await browser.close();
console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
