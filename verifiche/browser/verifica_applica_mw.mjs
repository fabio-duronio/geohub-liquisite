// GeoHub-LiquiSite — controllo nel browser del pulsante «Applica Mw» nella scheda Magnitudo (v1.0.2).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Il pulsante applica allo scenario attivo la proposta ZS9 con la stessa funzione del pannello
// Scenario. Il controllo della motivazione sta solo in questo pulsante: «Usa la proposta» e i nuovi
// scenari restano come prima. File serviti da disco, rete esterna bloccata.
// Uso: node verifiche/browser/verifica_applica_mw.mjs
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



const chiudi = () => page.evaluate(() => { const b = document.getElementById('closeSettings'); if (b && b.offsetParent) b.click(); });
const apriScenario = async () => { await page.click('[data-open-section="secScenario"]'); await page.waitForTimeout(150); };
const coordinate = async (lat, lon) => {
  await page.click('#btnImpostazioni'); await page.waitForTimeout(100);
  await page.evaluate(() => { document.getElementById('secProgetto').open = true; });
  await page.fill('#prLat', lat); await page.fill('#prLon', lon); await page.waitForTimeout(250);
  await chiudi(); await page.waitForTimeout(100);
};
const motivazione = async (t) => { await apriScenario(); await page.fill('#scMwMot', t); await page.waitForTimeout(100); await chiudi(); await page.waitForTimeout(100); };
const schedaMw = async () => { await page.click('#tab-profili'); await page.click('#tab-magnitudo'); await page.waitForTimeout(200); };
// Lettura e clic tolleranti: senza il pulsante i controlli falliscono, il programma non si blocca.
const pulsante = () => page.evaluate(() => { const b = document.querySelector('#pan-magnitudo #mgApplica'); return b ? { testo: b.textContent, disattivato: b.disabled } : null; });
const premi = async () => { await page.evaluate(() => { const b = document.querySelector('#pan-magnitudo #mgApplica'); if (b) b.click(); }); await page.waitForTimeout(250); };
const messaggio = () => page.evaluate(() => { const m = document.querySelector('#pan-magnitudo #mgApplicaMsg'); return m ? m.textContent : ''; });
const scen = () => page.evaluate(() => { const S = window.LiquiUI.stato.pr; const s = S.scenari.find(x => x.id === S.scenarioAttivo); return { Mw: s.Mw, origine: s.magnitudo.origine, motivazione: s.magnitudo.motivazione }; });
const altri = () => page.evaluate(() => { const S = window.LiquiUI.stato.pr; return JSON.stringify(S.scenari.filter(x => x.id !== S.scenarioAttivo).map(s => [s.id, s.Mw, s.magnitudo])); });
const riga = () => page.evaluate(() => { const r = [...document.querySelectorAll('#pan-magnitudo tr')].find(t => /^Scenario «/.test(t.cells[0].textContent)); return r ? r.cells[1].textContent : ''; });

await page.click('#btnEsempio'); await page.waitForTimeout(400);

console.log('1. Senza proposta: pulsante disattivato');
{
  await schedaMw();
  check('senza coordinate: disattivato', await pulsante(), { testo: 'Applica Mw', disattivato: true });
  await coordinate('40,0', '8,5'); await schedaMw();
  check('disaggregazione richiesta: disattivato', await pulsante(), { testo: 'Applica Mw', disattivato: true });
}

console.log('2. Con proposta ma senza motivazione: non applica e lo dice');
await coordinate('42,3498', '13,3995');
for (const [nome, testo] of [['vuota', ''], ['di soli spazi', '   ']]) {
  await motivazione(testo); await schedaMw();
  const prima = await scen();
  check('motivazione ' + nome + ': pulsante attivo', await pulsante(), { testo: 'Applica Mw (7,06)', disattivato: false });
  await premi();
  check('motivazione ' + nome + ': scenario invariato', await scen(), prima);
  const m = await messaggio();
  check('motivazione ' + nome + ': messaggio', [/non è stata applicata/.test(m), /pannello «Scenario»/.test(m)], [true, true]);
}

console.log('3. Con motivazione: applica allo scenario attivo');
{
  await motivazione('Scelta di prova con fonte dichiarata');
  await chiudi(); await page.click('#btnQuickCalcola'); await page.waitForTimeout(400);
  await schedaMw();
  const primaAltri = await altri();
  check('prima: Mw manuale', (await scen()).origine, 'manuale');
  await premi();
  check('dopo: Mw e origine della proposta, motivazione conservata', await scen(), { Mw: 7.06, origine: 'zs9', motivazione: 'Scelta di prova con fonte dichiarata' });
  check('altri scenari invariati', await altri(), primaAltri);
  check('scheda aggiornata', /^Mw 7,06 – /.test(await riga()), true);
  check('conferma', /Mw 7,06 applicata/.test(await messaggio()), true);
  check('risultato non più aggiornato', await page.evaluate(() => [...document.querySelectorAll('[data-velo]')].some(v => !v.hidden)), true);
  await apriScenario();
  check('pannello Scenario allineato', await page.evaluate(() => [document.getElementById('scMw').value, document.querySelector('input[name="scMwOrig"]:checked').value]), ['7.06', 'zs9']);
  await chiudi();
  await page.click('#tab-profili'); await schedaMw();
  check('il messaggio non resta dopo il cambio di scheda', await messaggio(), '');
}

console.log('4. Gli altri comandi non richiedono la motivazione (invariati)');
{
  await apriScenario();
  await page.fill('#scMwMot', ''); await page.fill('#scMw', '6,5'); await page.waitForTimeout(150);
  const usa = await page.$('#scMwUsa');
  if (usa) await usa.click();
  await page.waitForTimeout(150);
  check('«Usa la proposta» applica anche senza motivazione', await scen(), { Mw: 7.06, origine: 'zs9', motivazione: '' });
  await page.click('#btnNuovoScenario'); await page.waitForTimeout(250);
  const n = await scen();
  check('nuovo scenario: proposta applicata senza motivazione', [n.Mw, n.origine], [7.06, 'zs9']);
}

console.log('5. Mw scritta a mano con origine ZS9: l\'origine passa a «Inserimento manuale»');
{
  await chiudi(); await page.waitForTimeout(100);
  await apriScenario();
  const usa = await page.$('#scMwUsa'); if (usa) { await usa.click(); await page.waitForTimeout(150); }
  check('partenza: origine ZS9', (await scen()).origine, 'zs9');
  await page.click('#scMw', { clickCount: 3 }); await page.keyboard.type('6,8'); await page.waitForTimeout(200);
  const s5 = await scen();
  check('Mw diversa scritta a mano: valore e origine', [s5.Mw, s5.origine], [6.8, 'manuale']);
  check('radio allineato senza ridisegno', await page.evaluate(() => document.querySelector('input[name="scMwOrig"]:checked').value), 'manuale');
  check('il cursore resta nel campo Mw', await page.evaluate(() => document.activeElement && document.activeElement.id), 'scMw');
  await page.click('#scMw', { clickCount: 3 }); await page.keyboard.type('7,06'); await page.waitForTimeout(200);
  check('tornando al valore proposto l\'origine resta manuale (scelta esplicita col radio)', (await scen()).origine, 'manuale');
  await chiudi();
}

check('nessun errore JavaScript', erroriJS, []);
await browser.close();
console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
if (ko) process.exit(1);
