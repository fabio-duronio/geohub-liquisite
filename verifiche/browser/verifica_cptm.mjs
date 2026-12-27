// GeoHub-LiquiSite — controllo nel browser del flusso della CPT a punta meccanica (v1.1).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Importazione dal dialogo con tipo «CPT a punta meccanica», calcolo, tabelle (colonne della correzione
// e banda ±1σ), assenza del pannello PL, stampa (riga della banda al FS minimo), CSV, salvataggio in
// formato 3 e riapertura con gli stessi risultati. Specifica v1.1, punti A, B, P3–P7.
// File serviti da disco, rete esterna bloccata.
// Uso: node verifiche/browser/verifica_cptm.mjs
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const E = require('../../app/esempio.js');

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = 'http://liquisite.test/';
const TIPI = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const CHROME = ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const DICITURA = 'effetto di ±1σ della sola correzione CPTM; non è un intervallo di confidenza del FS';

let ok = 0, ko = 0;
const check = (nome, ottenuto, atteso) => {
  const a = JSON.stringify(ottenuto), b = JSON.stringify(atteso);
  if (a === b) ok++; else { ko++; console.log('  ERRORE ' + nome + ': ' + a + ' (atteso ' + b + ')'); }
};

let browser;
try { browser = await chromium.launch(); } catch (e) { if (!CHROME) throw e; browser = await chromium.launch({ executablePath: CHROME }); }
const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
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
await page.evaluate(() => { window.print = () => {}; window.confirm = () => true; });

// dati: profilo sintetico dell'esempio senza u2, più tre letture dense in fondo (FS +1σ e qc1Ncs oltre 211)
const es = E.progettoEsempio().prove[0];
const righe = es.dati.map(r => [r[0], r[1], r[2]]).filter(r => r[0] < 19.4).concat([[19.5, 32, 125], [19.6, 32.3, 126], [19.7, 40, 160]]);
const testo = 'z;qc;fs\n' + righe.map(r => r.map(v => String(v).replace('.', ',')).join(';')).join('\n');

console.log('1. Importazione con tipo CPTM');
{
  await page.click('#btnEsempio'); await page.waitForTimeout(300);
  await page.click('#btnNuovaProva').catch(async () => { await page.evaluate(() => document.getElementById('btnNuovaProva').click()); });
  await page.waitForTimeout(200);
  const opzione = await page.evaluate(() => [...document.querySelectorAll('#imTipo option')].map(o => [o.value, o.textContent]).find(o => o[0] === 'CPTM'));
  check('tipo CPTM tra le scelte', opzione, ['CPTM', 'CPT a punta meccanica (con correzione)']);
  await page.selectOption('#imTipo', 'CPTM'); await page.waitForTimeout(100);
  const guida = await page.evaluate(() => document.getElementById('guidaImporta').textContent);
  check('guida: CPTM sì con correzione, non più «non supportata»', /Sì, scegliendo il tipo/.test(guida) && !/non in questa versione/.test(guida), true);
  await page.fill('#imNome', 'CPTM verifica browser');
  await page.fill('#imTesto', testo); await page.waitForTimeout(200);
  await page.click('[data-import-step="3"]'); await page.waitForTimeout(200);
  await page.click('#imApplica'); await page.waitForTimeout(400);
  const pv = await page.evaluate(() => { const S = window.LiquiUI.stato.pr; const p = S.prove.find(x => x.id === S.provaAttiva); return [p.tipo, p.colonne, p.dati.length]; });
  check('prova salvata come CPTM con z, qc, fs', pv, ['CPTM', ['z', 'qc', 'fs'], righe.length]);
}

console.log('2. Scenario e calcolo');
{
  // dati di sito copiati dallo scenario CPTU dell'esempio (stessa funzione dell'interfaccia)
  await page.evaluate(() => {
    const S = window.LiquiUI.stato.pr, P = window.LiquiProgetto;
    const sc = S.scenari.find(x => x.id === S.scenarioAttivo), da = S.scenari[0];
    P.copiaDatiSito(da, sc, new Date());
    sc.amax = da.amax; sc.Mw = da.Mw; sc.magnitudo = { origine: 'manuale', motivazione: 'verifica automatica' };
    window.LiquiUI.renderTutto();
  });
  await page.click('#btnQuickCalcola'); await page.waitForTimeout(600);
  const r = await page.evaluate(() => { const S = window.LiquiUI.stato.pr; const r = S.risultati[S.scenarioAttivo]; return r ? { stato: r.stato, calcolati: r.righe.filter(x => x.stato === 'calcolato').length, oltre: r.righe.filter(x => x.valori && x.valori.FSpiu1sOltre).length, centrale: r.righe.filter(x => x.codice === 'OLTRE_CAMPO_ADDENSAMENTO').length } : null; });
  check('calcolo eseguito con punti calcolati', !!r && r.stato === 'calcolato' && r.calcolati > 50, true);
  check('almeno un FS +1σ «oltre il campo» e un punto oltre il campo', !!r && r.oltre > 0 && r.centrale > 0, true);
}

console.log('3. Tabelle e profili');
{
  await page.click('#tab-tabelle'); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('[data-sub="finali"]').click()); await page.waitForTimeout(200);
  const fin = await page.evaluate(() => ({ th: [...document.querySelectorAll('#pan-tabelle thead th, #tabelle thead th')].map(t => t.firstChild ? t.firstChild.textContent.trim() : ''), testo: document.body.innerText }));
  const iFS = fin.th.indexOf('FS');
  check('risultati: FS −1σ e FS +1σ subito dopo FS', [fin.th[iFS + 1], fin.th[iFS + 2]], ['FS −1σ', 'FS +1σ']);
  check('risultati: celle «oltre il campo»', /oltre il campo/.test(fin.testo), true);
  check('risultati: dicitura della banda nella nota', fin.testo.includes(DICITURA), true);
  check('risultati: nota PL della CPTM', /PL non calcolata per la CPT a punta meccanica/.test(fin.testo), true);
  await page.evaluate(() => document.querySelector('[data-sub="intermedi"]').click()); await page.waitForTimeout(200);
  const inter = await page.evaluate(() => [...document.querySelectorAll('thead th')].map(t => t.firstChild ? t.firstChild.textContent.trim() : ''));
  check('intermedi: qc1Ncs misurato e Ic corretto', inter.includes('qc1Ncs misurato') && inter.includes('Ic corretto'), true);
  await page.click('#tab-profili'); await page.waitForTimeout(300);
  const pannelli = await page.evaluate(() => [...document.querySelectorAll('[data-track]')].map(e => e.dataset.track));
  check('profili: nessun pannello PL e nessuna banda nei grafici (P7)', !pannelli.includes('PL') && !pannelli.some(p => /1s|banda/i.test(p)), true);
}

console.log('4. Stampa');
{
  dialoghi.length = 0;
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await page.waitForTimeout(300);
  const righeSt = await page.evaluate(() => [...document.querySelectorAll('#stampa .st-tab tr')].map(t => [...t.cells].map(c => c.innerText.trim())));
  const i = righeSt.findIndex(r => r[0] === 'Banda ±1σ al FS minimo (CPT a punta meccanica)');
  check('stampa: riga della banda subito dopo «FS minimo calcolato» (P6)', i > 0 && righeSt[i - 1][0] === 'FS minimo calcolato', true);
  check('stampa: valori e dicitura', i > 0 && /^FS −1σ \d+,\d\d; FS \+1σ (\d+,\d\d|oltre il campo) \(/.test(righeSt[i][1]) && righeSt[i][1].includes(DICITURA), true);
  const st = await page.evaluate(() => document.getElementById('stampa').innerText);
  check('stampa: parametri della prova con la correzione', /punta meccanica: qt = qc/.test(st) && /Facciorusso/.test(st), true);
  const avvCptm = await page.evaluate(() => [...document.querySelectorAll('#stampa .st-lista li')].map(li => li.textContent).filter(t => /^CPTM_/.test(t)));
  check('stampa: avvisi CPTM senza numeri oltre 3 decimali', [avvCptm.length > 0, avvCptm.filter(t => /\d,\d{4,}/.test(t))], [true, []]);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
}

console.log('5. CSV');
{
  const d = page.waitForEvent('download', { timeout: 3000 }).catch(() => null); await page.click('#btnCsv');
  const dl = await d;
  check('CSV scaricato', dl !== null, true);
  if (dl) {
    const l = fs.readFileSync(await dl.path(), 'utf8').split(/\r?\n/);
    const iT = l.findIndex(x => x.startsWith('z [m];'));
    const h = l[iT].split(';');
    check('CSV: schema_version 2', l[1], '# schema_version;2');
    check('CSV: riga CPTM ultima dell\'intestazione (P4)', l[iT - 2].startsWith('# CPT a punta meccanica;') && l[iT - 2].includes(DICITURA), true);
    check('CSV: colonne CPTM in coda (P4)', h.slice(-9, -5), ['qc1Ncs misurato', 'Ic corretto', 'FS −1σ', 'FS +1σ']);
    check('CSV: «oltre il campo» nella colonna FS +1σ', l.slice(iT + 1).some(x => x.split(';')[h.length - 6] === 'oltre il campo'), true);
  }
}

console.log('6. Salvataggio in formato 3 e riapertura');
{
  const prima = await page.evaluate(() => { const S = window.LiquiUI.stato.pr; return S.risultati[S.scenarioAttivo].righe.map(x => x.valori ? [x.z, x.valori.FS, x.valori.FSmeno1s, x.valori.FSpiu1s] : [x.z, x.codice]); });
  const d = page.waitForEvent('download', { timeout: 3000 }).catch(() => null); await page.click('#btnSalva');
  const dl = await d;
  check('progetto salvato', dl !== null, true);
  if (dl) {
    const buf = fs.readFileSync(await dl.path());
    const obj = JSON.parse(buf.toString('utf8'));
    check('file: formato 5 (dalla v1.3) con una prova CPTM', [obj.versioneFormato, obj.prove.some(p => p.tipo === 'CPTM')], [5, true]);
    await page.click('#btnEsempio'); await page.waitForTimeout(300);
    await page.setInputFiles('#fileApri', { name: 'progetto.json', mimeType: 'application/json', buffer: buf });
    await page.waitForTimeout(500);
    await page.evaluate(() => { const S = window.LiquiUI.stato.pr; const p = S.prove.find(x => x.tipo === 'CPTM'); S.provaAttiva = p.id; S.scenarioAttivo = S.scenari.find(s => s.provaId === p.id).id; window.LiquiUI.renderTutto(); });
    await page.click('#btnQuickCalcola'); await page.waitForTimeout(600);
    const dopo = await page.evaluate(() => { const S = window.LiquiUI.stato.pr; return S.risultati[S.scenarioAttivo].righe.map(x => x.valori ? [x.z, x.valori.FS, x.valori.FSmeno1s, x.valori.FSpiu1s] : [x.z, x.codice]); });
    check('riapertura: stessi risultati e stessa banda', dopo, prima);
  }
}

check('nessun errore JavaScript', erroriJS, []);
await browser.close();
console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
if (ko) process.exit(1);
