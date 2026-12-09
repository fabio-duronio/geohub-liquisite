// GeoHub-LiquiSite — controllo nel browser delle rifiniture di interfaccia della 1.1.1.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Barra delle schede a 375 px senza schede nascoste; confronto fino a 6 scenari; filtro delle righe
// in «Tabelle» (solo a video); blocco di a_max con valore e provenienza insieme; nota su FC
// (0,075 e 0,063 mm) in interfaccia, guida all'importazione e stampa. File serviti da disco,
// rete esterna bloccata.
// Uso: node verifiche/browser/verifica_rifiniture.mjs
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
await page.click('#btnEsempio'); await page.waitForTimeout(400);

console.log('1. Confronto oltre 3 scenari (massimo 6)');
{
  await page.evaluate(() => { for (let i = 0; i < 4; i++) document.getElementById('btnDuplicaScenario').click(); });
  await page.waitForTimeout(300);
  const n = await page.evaluate(() => window.LiquiUI.stato.pr.scenari.length);
  check('scenari disponibili ≥ 7', n >= 7, true);
  await page.evaluate(() => { const S = window.LiquiUI.stato; for (const s of S.pr.scenari) window.LiquiUI.calcola(s); S.confronto = []; window.LiquiUI.renderTutto(); });
  await page.click('#tab-confronto'); await page.waitForTimeout(200);
  for (let i = 0; i < 7; i++) {
    await page.evaluate((i) => { const c = document.querySelectorAll('#pan-confronto [data-conf]')[i]; if (c && !c.checked && !c.disabled) c.click(); }, i);
    await page.waitForTimeout(120);
  }
  const st = await page.evaluate(() => { const c = [...document.querySelectorAll('#pan-confronto [data-conf]')]; return { sel: c.filter(x => x.checked).length, dis: c.filter(x => x.disabled).length, tot: c.length }; });
  check('6 scenari selezionati', st.sel, 6);
  check('gli altri disattivati', st.dis, st.tot - 6);
  check('6 serie nel grafico', await page.evaluate(() => { const g = window.LiquiUI.stato.grafici.find(x => x.id === 'confronto'); return g ? g.chart.data.datasets.length : 0; }), 6);
  check('6 righe nei parametri', await page.evaluate(() => document.querySelectorAll('#pan-confronto table')[0].tBodies[0].rows.length), 6);
  check('testo di guida', await page.evaluate(() => /da 2 a 6 scenari/.test(document.getElementById('pan-confronto').textContent)), true);
}

console.log('2. Filtro delle righe in «Tabelle»');
{
  await page.evaluate(() => { const S = window.LiquiUI.stato; S.pr.scenarioAttivo = S.pr.scenari[0].id; S.pr.provaAttiva = S.pr.scenari[0].provaId; window.LiquiUI.renderTutto(); });
  await page.click('#tab-tabelle'); await page.waitForTimeout(200);
  await page.click('#pan-tabelle [data-sub="finali"]'); await page.waitForTimeout(150);
  const righe = () => page.evaluate(() => document.querySelectorAll('#pan-tabelle tbody tr[data-indice]').length);
  const tutte = await righe();
  check('filtro presente', await page.evaluate(() => !!document.getElementById('tfRighe')), true);
  await page.selectOption('#tfRighe', 'fs1').catch(() => {}); await page.waitForTimeout(150);
  const fs1 = await page.evaluate(() => [...document.querySelectorAll('#pan-tabelle tbody tr[data-indice]')].map(tr => tr.textContent));
  check('FS < 1: meno righe di tutte', fs1.length > 0 && fs1.length < tutte, true);
  check('FS < 1: ogni riga dice «FS < 1»', fs1.every(t => /FS < 1/.test(t)), true);
  check('conteggio delle righe filtrate', await page.evaluate(() => /righe di \d+ \(filtro attivo/.test((document.getElementById('tfConta') || {}).textContent || '')), true);
  await page.selectOption('#tfRighe', 'tutte').catch(() => {});
  await page.fill('#tfDa', '3').catch(() => {}); await page.dispatchEvent('#tfDa', 'change').catch(() => {});
  await page.fill('#tfA', '6').catch(() => {}); await page.dispatchEvent('#tfA', 'change').catch(() => {}); await page.waitForTimeout(150);
  const zz = await page.evaluate(() => [...document.querySelectorAll('#pan-tabelle tbody tr[data-indice]')].map(tr => Number(tr.cells[0].textContent.replace(',', '.'))));
  check('intervallo 3–6 m', zz.length > 0 && zz.every(z => z >= 3 && z <= 6), true);
  await page.click('#pan-tabelle [data-sub="originali"]'); await page.waitForTimeout(150);
  const zo = await page.evaluate(() => [...document.querySelectorAll('#pan-tabelle tbody tr[data-indice]')].map(tr => Number(tr.cells[1].textContent.replace(',', '.'))));
  check('dati originali: stesso intervallo di z', zo.length > 0 && zo.every(z => z >= 3 && z <= 6), true);
  await page.click('#tfAzzera').catch(() => {}); await page.waitForTimeout(150);
  check('«Tutte le righe» toglie il filtro', await page.evaluate(() => JSON.stringify(window.LiquiUI.stato.filtro)), JSON.stringify({ righe: 'tutte', da: null, a: null }));
  check('filtro non salvato nel progetto', await page.evaluate(() => 'filtro' in window.LiquiUI.stato.pr), false);
}

console.log('3. Blocco di a_max: valore e provenienza insieme');
{
  await page.click('[data-open-section="secScenario"]'); await page.waitForTimeout(200);
  const o = await page.evaluate(() => {
    const b = document.querySelector('#scenarioCampi .amax-blocco');
    const a = document.getElementById('scAmax'), p = document.getElementById('scAmaxOrigine'), mw = document.getElementById('scMw');
    return { blocco: !!b, amaxNelBlocco: !!(b && b.contains(a)), origineNelBlocco: !!(b && b.contains(p)),
      amaxPrima: !!(a && p && (a.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING)),
      mwFuori: !!(b && mw && !b.contains(mw)) };
  });
  check('a_max e provenienza nello stesso blocco, valore prima della provenienza', o, { blocco: true, amaxNelBlocco: true, origineNelBlocco: true, amaxPrima: true, mwFuori: true });
  await page.selectOption('#scAmaxOrigine', 'base'); await page.waitForTimeout(150);
  const coppie = await page.evaluate(() => ['scAmaxSL', 'scAmaxSS', 'scAmaxApp'].map(id => { const r = document.getElementById(id); const row = r && r.closest('.field-row'); return row ? row.querySelectorAll('input,select').length : 0; }));
  check('campi a coppie (stato limite e TR; SS e ST; app e versione)', coppie, [2, 2, 2]);
  check('FC: nota 0,075/0,063 nel pannello Stratigrafia', await page.evaluate(() => /0,075 mm.*0,063 mm/.test(document.getElementById('hintFC').textContent)), true);
  await chiudi();
}

console.log('4. Nota su FC nella guida all\'importazione e in stampa');
{
  await page.evaluate(() => document.getElementById('btnNuovaProva').click()); await page.waitForTimeout(200);
  check('guida: FC a 0,075 mm con nota 0,063 mm', await page.evaluate(() => /0,075 mm.*0,063 mm/.test(document.getElementById('guidaImporta').textContent)), true);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  await page.evaluate(() => { const d = document.getElementById('dlgImporta'); if (d && d.open) d.close(); });
  await page.evaluate(() => { const S = window.LiquiUI.stato; S.pr.scenarioAttivo = S.pr.scenari[0].id; window.LiquiUI.calcola(S.pr.scenari[0]); window.LiquiUI.renderTutto(); });
  await page.evaluate(() => document.getElementById('btnStampa').click()); await page.waitForTimeout(600);
  check('stampa senza blocchi', dialoghi, []);
  check('stampa: nota FC sotto la tabella degli strati', await page.evaluate(() => { const n = document.querySelector('#stampa .st-nota-fc'); return !!n && /0,075 mm/.test(n.textContent) && /0,063 mm/.test(n.textContent); }), true);
}

console.log('5. Barra delle schede a 375 px');
{
  await page.setViewportSize({ width: 375, height: 812 }); await page.waitForTimeout(300);
  const t = await page.evaluate(() => {
    const bar = document.querySelector('.tabs'), r = bar.getBoundingClientRect();
    const fuori = [...bar.querySelectorAll('button')].filter(b => { const q = b.getBoundingClientRect(); return q.left < r.left - 0.5 || q.right > r.right + 0.5; }).map(b => b.textContent);
    return { scorre: bar.scrollWidth > bar.clientWidth + 1, fuori };
  });
  check('nessuna scheda nascosta o tagliata', t, { scorre: false, fuori: [] });
  check('pagina senza sforamento orizzontale', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
}

check('nessun errore JavaScript', erroriJS, []);
await browser.close();
console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
if (ko) process.exit(1);
