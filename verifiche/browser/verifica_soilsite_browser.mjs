// GeoHub-LiquiSite — controllo nel browser dell'importazione di una prova DP da SoilSite (v1.2, scheda S2–S10).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Dialogo «Importa da SoilSite (DP)»: file errato rifiutato, file valido con anteprima, dichiarazione e letture escluse;
// prova DPEQ nel pannello con provenienza; DPEQ assente dall'importazione CSV; calcolo con B&I 2014; avviso nei risultati;
// criterio 3 non applicabile; stampa con provenienza e «bozza»; CSV; salvataggio in formato 4, riapertura e stessi
// risultati; reimportazione dalla prova. File serviti da disco, rete esterna bloccata.
// Uso: node verifiche/browser/verifica_soilsite_browser.mjs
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
const FILE = fs.readFileSync(path.join(RADICE, 'verifiche/dati/soilsite-dp-esempio.soilsite.json'));

let ok = 0, ko = 0;
const check = (nome, ottenuto, atteso) => {
  const a = JSON.stringify(ottenuto), b = JSON.stringify(atteso);
  if (a === b) ok++; else { ko++; console.log('  ERRORE ' + nome + ': ' + a + ' (atteso ' + b + ')'); }
};

let browser;
try { browser = await chromium.launch(); } catch (e) { if (!CHROME) throw e; browser = await chromium.launch({ executablePath: CHROME }); }
const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
const erroriJS = [];
page.on('pageerror', e => erroriJS.push(e.message));
page.on('console', m => { if (m.type() === 'error') erroriJS.push('console: ' + m.text()); });
page.on('dialog', d => d.accept());
await page.route('**/*', async (route) => {
  const url = new URL(route.request().url());
  if (url.origin + '/' !== BASE) return route.abort();
  const file = path.join(RADICE, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(RADICE) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ path: file, contentType: TIPI[path.extname(file)] || 'application/octet-stream' });
});
await page.goto(BASE);
await page.waitForFunction(() => window.LiquiUI && window.Chart && window.LiquiSoilSiteCalcolo);
await page.evaluate(() => { window.print = () => {}; window.confirm = () => true; });

console.log('1. Moduli e importazione CSV');
check('moduli SoilSite 1.0.0 caricati', await page.evaluate(() => window.LiquiSoilSiteCalcolo.versione), '1.0.0');
await page.evaluate(() => document.getElementById('btnNuovaProva').click()); await page.waitForTimeout(200);
check('DPEQ assente dai tipi dell\'importazione CSV', await page.evaluate(() => [...document.querySelectorAll('#imTipo option')].some(o => o.value === 'DPEQ')), false);
await page.selectOption('#imTipo', 'SPT'); await page.waitForTimeout(250);
const guida = await page.evaluate(() => ({ spt: !!document.getElementById('guidaQuotaSpt') && /z = 6,45 m/.test(document.getElementById('guidaQuotaSpt').innerText), dp: /Importa da SoilSite \(DP\)/.test(document.getElementById('guidaImporta').textContent), vecchio: /non sono supportati in questa versione/.test(document.getElementById('guidaImporta').textContent) }));
check('guida SPT: quota di fine prova con esempio; guida DP aggiornata (audit finale, voci 2 e 3)', guida, { spt: true, dp: true, vecchio: false });
await page.evaluate(() => document.getElementById('dlgImporta').close());

console.log('2. Dialogo: file errato e file valido');
await page.evaluate(() => document.getElementById('btnSoilSite').click()); await page.waitForTimeout(150);
check('dialogo aperto, conferma disattivata', await page.evaluate(() => [document.getElementById('dlgSoilSite').open, document.getElementById('ssApplica').disabled]), [true, true]);
const sbagliato = JSON.parse(FILE.toString('utf8')); sbagliato.strumento.E_R_percento = null;
await page.setInputFiles('#ssFile', { name: 'senza-er.soilsite.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sbagliato)) });
await page.waitForSelector('#ssErrori');
check('E_R mancante: errore e conferma disattivata', await page.evaluate(() => [/E_R del penetrometro DP mancante/.test(document.getElementById('ssErrori').innerText), document.getElementById('ssApplica').disabled]), [true, true]);
await page.setInputFiles('#ssFile', { name: 'cptm.soilsite.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ versione_schema: 2, tipo_prova: 'CPTM' })) });
await page.waitForFunction(() => /CPT a punta meccanica/.test(document.getElementById('ssEsito').innerText));
check('CPTM rifiutata', await page.evaluate(() => document.getElementById('ssApplica').disabled), true);
await page.setInputFiles('#ssFile', { name: 'soilsite-dp-esempio.soilsite.json', mimeType: 'application/json', buffer: FILE });
await page.waitForSelector('#ssDichiarazione');
const ante = await page.evaluate(() => ({ righe: document.querySelectorAll('#ssAnteprima tbody tr').length, prima: [...document.querySelectorAll('#ssAnteprima tbody tr')][0].innerText.replace(/\s+/g, ' ').trim(),
  escluse: document.querySelector('#ssEscluse summary').textContent, rie: document.getElementById('ssRiepilogo').textContent, nome: document.getElementById('ssNome').value,
  dich: document.getElementById('ssDichiarazione').innerText, abil: !document.getElementById('ssApplica').disabled, testo: document.getElementById('ssEsito').innerText }));
check('anteprima: 15 righe, prima 0,80 m → 3,8', [ante.righe, ante.prima], [15, '0,80 3,8']);
check('letture escluse: 4', ante.escluse, 'Letture senza N60,E (4)');
check('riepilogo e nome proposto', [ante.rie, ante.nome], ['36 letture con N60,E, 4 escluse', 'DP1']);
check('dichiarazione e conferma attiva', [/non una SPT misurata/.test(ante.dich), ante.abil], [true, true]);
check('anteprima: E_R e strati di SoilSite come informazione', [/75 % · dichiarato/.test(ante.testo), /sabbia limosa/.test(ante.testo), /β \(SoilSite\)\s*1,512/.test(ante.testo)], [true, true, true]);
await page.click('#ssApplica'); await page.waitForTimeout(300);
const pv = await page.evaluate(() => { const S = window.LiquiUI.stato.pr; const p = S.prove.find(x => x.id === S.provaAttiva); return [p.tipo, p.colonne, p.dati.length, p.soilsite.ER, p.soilsite.convenzione, S.scenari.find(s => s.provaId === p.id).metodo]; });
check('prova DPEQ salvata con scenario B&I SPT', pv, ['DPEQ', ['z', 'N'], 36, 75, 'C1', 'bi2014Spt']);
const pann = await page.evaluate(() => ({ dich: !!document.getElementById('pvDichiarazioneDpeq'), prov: document.getElementById('pvProvenienzaDpeq').innerText, chip: document.getElementById('provaCampi').innerText }));
check('pannello: dichiarazione e provenienza', [pann.dich, /SoilSite 1\.0\.0 · convenzione C1/.test(pann.prov), /36 su 40 · 4 senza N60,E/.test(pann.prov)], [true, true, true]);
check('pannello: colonna N60,E', /N60,E \(da SoilSite, bozza\)/.test(pann.chip), true);
check('metodi ammessi nello scenario: solo B&I SPT', await page.evaluate(() => { const s = document.getElementById('scMetodo'); return s ? [...s.options].map(o => o.value) : null; }), ['bi2014Spt']);

console.log('3. Scenario, calcolo e risultati');
await page.evaluate(() => {
  const S = window.LiquiUI.stato.pr, sc = S.scenari.find(x => x.id === S.scenarioAttivo);
  Object.assign(sc, { Mw: 6.2, amax: 0.25, zFalda: 2.0, magnitudo: { origine: 'manuale', motivazione: 'verifica automatica' },
    strati: [{ id: 's1', da: 0, a: 1.2, gamma: 18, gammaSat: 19, FC: 20, descrizione: 'riporto' },
      { id: 's2', da: 1.2, a: 6, gamma: 18.5, gammaSat: 19.5, FC: 25, descrizione: 'sabbia limosa' },
      { id: 's3', da: 6, a: 8, gamma: 19, gammaSat: 20, FC: 5, descrizione: 'sabbia' }] });
  window.LiquiUI.renderTutto();
});
await page.click('#btnQuickCalcola'); await page.waitForTimeout(600);
const r = await page.evaluate(() => { const S = window.LiquiUI.stato.pr; const r = S.risultati[S.scenarioAttivo]; return r ? { stato: r.stato, calc: r.righe.filter(x => x.stato === 'calcolato').length, cr: r.righe.filter(x => x.stato === 'calcolato').every(x => x.valori.CR === null && x.valori.N60 === x.ingresso.N), il: r.indiceIL && r.indiceIL.stato } : null; });
check('calcolo: 23 punti, N60 = N60,E, CR non applicato, IL calcolato', r, { stato: 'calcolato', calc: 23, cr: true, il: 'calcolato' });
check('riepilogo: FS e IL in bozza', await page.evaluate(() => !!document.getElementById('kpiDpeq') && /FS e IL in bozza/.test(document.getElementById('kpiDpeq').innerText)), true);
await page.click('#tab-esclusione'); await page.waitForTimeout(200);
check('criterio 3 non applicabile', await page.evaluate(() => /criterio 3 non applicabile alla prova DP convertita/.test(document.getElementById('pan-esclusione').innerText)), true);
await page.click('#tab-tabelle'); await page.waitForTimeout(200);
await page.evaluate(() => document.querySelector('[data-sub="finali"]').click()); await page.waitForTimeout(200);
check('tabelle: dichiarazione completa e motivo dei punti oltre il campo', await page.evaluate(() => !!document.getElementById('tabelleDpeq') && /oltre il campo \(DP convertita\): non valutato/.test(document.getElementById('pan-tabelle').innerText)), true);
await page.evaluate(() => document.querySelector('[data-sub="intermedi"]').click()); await page.waitForTimeout(200);
check('tabelle: nota sui coefficienti non applicati', await page.evaluate(() => /lunghezza delle aste e CR \(come CE, CB e CS\) non applicati/.test(document.getElementById('pan-tabelle').innerText)), true);
await page.evaluate(() => document.querySelector('[data-sub="originali"]').click()); await page.waitForTimeout(200);
check('tabelle: intestazione N60,E', await page.evaluate(() => [...document.querySelectorAll('#pan-tabelle thead th')].some(t => /^N60,E \(da SoilSite, bozza\)/.test(t.textContent))), true);
await page.click('#tab-profili'); await page.waitForTimeout(300);
const prof = await page.evaluate(() => ({ dich: !!document.getElementById('profiliDpeq'), leg: /DP convertita: letture discrete/.test(document.getElementById('pan-profili').innerText), sens: !!document.getElementById('ilSensibilitaDpeq') }));
check('profili: dichiarazione, legenda DP e nota di sensibilità di IL', prof, { dich: true, leg: true, sens: true });
const altezze = await page.evaluate(() => { const g = window.LiquiUI.stato.grafici ? window.LiquiUI.stato.grafici[0] : null; if (!g) return null; return new Promise(res => { const a = new Image(), b = new Image(); let n = 0; const fine = () => { if (++n === 2) res([a.height, b.height]); }; a.onload = b.onload = fine; a.src = window.LiquiGrafici.png(g.chart); b.src = window.LiquiGrafici.png(g.chart, 'Prova DP convertita da SoilSite (bozza): nota di prova abbastanza lunga da andare a capo almeno una volta nel grafico esportato in PNG.'); }); });
check('PNG con la nota: immagine più alta', Array.isArray(altezze) && altezze[1] > altezze[0], true);

console.log('4. Stampa e CSV');
await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); await page.waitForTimeout(400);
const st = await page.evaluate(() => ({ testo: document.getElementById('stampa').innerText, righe: [...document.querySelectorAll('#stampa .st-tab tr')].map(t => [...t.cells].map(c => c.innerText.trim())) }));
const c3 = st.righe.filter(x => x.length === 6 && /^\d/.test(x[0]) && /criterio|non applicabile|non pertinente|soddisfatto|dimostrato/.test(x[3]));
check('stampa: criterio 3 «non applicabile», non «non pertinente» (audit finale, voce 1)', c3.length === 3 && c3.every(x => /^non applicabile \(criterio 3 non applicabile alla prova DP convertita/.test(x[3])), true);
check('stampa: nessun rimando ripetuto nelle tavole e pedici negli avvisi', !/Dichiarazione completa in stampa/.test(st.testo) && !/N_SPT,eq|E_R/.test(st.testo), true);
check('stampa: provenienza e dichiarazione', /Provenienza della prova \(SoilSite\)/.test(st.testo) && /Dichiarazione\. Prova DP convertita da SoilSite/.test(st.testo) && /AGI 1977, §8\.2\.1/.test(st.testo) && /attrito laterale/.test(st.testo), true);
check('stampa: strumento, β e letture N → N60,E', st.righe.some(x => x[0] === 'Strumento DP' && /DPSH-B; maglio 63,5 kg/.test(x[1]) && /β = 1,5120/.test(x[1])) && st.righe.some(x => /^Letture importate/.test(x[0]) && x[1].startsWith('0,80: 2 → 3,78; 1,00: 3 → 5,67')), true);
check('stampa: nota di sensibilità di IL', /IL cambierebbe di \+\d+,\d rispetto al valore minimo/.test(st.testo) && /Non è una riclassificazione a «non liquefacibili»/.test(st.testo), true);
check('stampa: tavole con la dichiarazione breve e legenda DP', (st.testo.match(/Prova DP convertita da SoilSite \(bozza\): N60,E/g) || []).length >= 2, true);
check('stampa: assunzione IL propria della DP', /Indice IL\. Prova DP convertita: ogni lettura rappresenta il tratto/.test(st.testo) && !/Indice IL\. Prova SPT/.test(st.testo), true);
check('stampa: letture escluse e impronta completa', st.righe.some(x => x[0] === 'Letture senza N60,E (fuori dalla verifica)' && /3,40 m: NSPT,eq non calcolato: lettura mancante/.test(x[1])) && st.righe.some(x => x[0] === 'Importazione' && /[0-9a-f]{64}/.test(x[1])), true);
check('stampa: FS minimo e IL marcati bozza', st.righe.some(x => x[0] === 'FS minimo calcolato (bozza, DP convertita)') && st.righe.some(x => /^Indice IL .*\(bozza, DP convertita\)$/.test(x[0])), true);
check('stampa: parametri della prova', st.righe.some(x => x[0] === 'Parametri della prova' && /N60 = N60,E da SoilSite/.test(x[1])), true);
await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
let d = page.waitForEvent('download', { timeout: 3000 }).catch(() => null); await page.click('#btnCsv');
let dl = await d;
check('CSV scaricato', dl !== null, true);
if (dl) {
  const l = fs.readFileSync(await dl.path(), 'utf8').split(/\r?\n/);
  const iT = l.findIndex(x => x.startsWith('z [m];'));
  check('CSV: riga DPEQ prima della riga dei dati e colonna N60,E', /^"?# Prova DP convertita da SoilSite/.test(l[iT - 2]) && l[iT].startsWith('z [m];N60,E (da SoilSite, bozza) [colpi/30 cm];'), true);
}

console.log('5. Salvataggio in formato 4, riapertura e reimportazione');
const prima = await page.evaluate(() => { const S = window.LiquiUI.stato.pr; return S.risultati[S.scenarioAttivo].righe.map(x => [x.z, x.stato, x.valori ? x.valori.FS : null]); });
d = page.waitForEvent('download', { timeout: 3000 }).catch(() => null); await page.click('#btnSalva');
dl = await d;
check('progetto salvato', dl !== null, true);
if (dl) {
  const buf = fs.readFileSync(await dl.path());
  const obj = JSON.parse(buf.toString('utf8'));
  check('file: formato 4 con prova DPEQ e provenienza', [obj.versioneFormato, obj.prove[0].tipo, obj.prove[0].soilsite.ERorigine], [4, 'DPEQ', 'dichiarato']);
  await page.click('#btnEsempio'); await page.waitForTimeout(300);
  await page.setInputFiles('#fileApri', { name: 'progetto.json', mimeType: 'application/json', buffer: buf });
  await page.waitForTimeout(500);
  await page.click('#btnQuickCalcola'); await page.waitForTimeout(600);
  const dopo = await page.evaluate(() => { const S = window.LiquiUI.stato.pr; return S.risultati[S.scenarioAttivo].righe.map(x => [x.z, x.stato, x.valori ? x.valori.FS : null]); });
  check('riapertura: stessi risultati', dopo, prima);
  await page.click('#tab-confronto'); await page.waitForTimeout(300);
  check('confronto: scenario segnato «DP convertita, bozza»', await page.evaluate(() => /DP convertita, bozza/.test(document.getElementById('pan-confronto').innerText)), true);
  await page.evaluate(() => document.getElementById('btnDatiProva').click()); await page.waitForTimeout(200);
  await page.setInputFiles('#ssFile', { name: 'stesso.soilsite.json', mimeType: 'application/json', buffer: FILE });
  await page.waitForSelector('#ssDichiarazione');
  check('reimportazione dello stesso file: nessun avviso di id diverso', await page.evaluate(() => !document.getElementById('ssIdDiverso')), true);
  await page.click('#ssApplica'); await page.waitForTimeout(300);
  check('reimportazione dello stesso file: risultati ancora aggiornati', await page.evaluate(() => document.getElementById('riepStato').innerText.trim()), 'risultati aggiornati');
  await page.evaluate(() => document.getElementById('btnDatiProva').click()); await page.waitForTimeout(200);
  check('«Importa / incolla dati…» su una DPEQ apre la reimportazione da SoilSite', await page.evaluate(() => [document.getElementById('dlgSoilSite').open, document.getElementById('dlgImporta').open, /^Reimporta da SoilSite/.test(document.getElementById('ssTitolo').textContent)]), [true, false, true]);
  const nuovo = JSON.parse(FILE.toString('utf8')); nuovo.strumento.E_R_percento = 60; nuovo.strumento.E_R_origine = 'misurato'; nuovo.id = 'DP2';
  await page.setInputFiles('#ssFile', { name: 'dp-er60.soilsite.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(nuovo)) });
  await page.waitForSelector('#ssDichiarazione');
  check('reimportazione di un\'altra prova: avviso di id diverso', await page.evaluate(() => /«DP2», la prova attuale viene da «DP1»/.test((document.getElementById('ssIdDiverso') || {}).innerText || '')), true);
  await page.click('#ssApplica'); await page.waitForTimeout(300);
  const re = await page.evaluate(() => { const S = window.LiquiUI.stato.pr; const p = S.prove.find(x => x.id === S.provaAttiva); return [S.prove.filter(x => x.tipo === 'DPEQ').length, p.soilsite.ER, p.soilsite.file, Math.round(p.dati[0][1] * 1000) / 1000, document.getElementById('riepStato').innerText.trim()]; });
  check('reimportazione: stessa prova, E_R 60 %, risultati non aggiornati', re, [1, 60, 'dp-er60.soilsite.json', 3.024, 'risultati non aggiornati']);
  check('reimportazione: «Provenienza dei dati» aggiornata al nuovo file (audit finale, voce 5)', await page.evaluate(() => { const S = window.LiquiUI.stato.pr; return S.prove.find(x => x.id === S.provaAttiva).provenienza; }), 'SoilSite, file dp-er60.soilsite.json');
}

check('nessun errore JavaScript', erroriJS, []);
await browser.close();
console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
if (ko) process.exit(1);
