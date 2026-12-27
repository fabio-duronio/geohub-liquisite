#!/usr/bin/env node
/*
 * verifica_amax.mjs — metadati di a_max (v1.0.2, punto 2 della specifica).
 *
 * Origini: inserita dall'utente, pericolosità di base con amplificazione di sito, risposta sismica locale, altro.
 * Ogni origine (tranne «altro») richiede stato limite, T_R, a_g/g su suolo A, S_S e S_T (per la RSL, al loro
 * posto, metodo e riferimento), app e versione insieme se indicate, nota sempre compilata. Se manca un campo,
 * l'origine vale «altro» e si dichiara «provenienza non documentata». I metadati non cambiano la firma di
 * calcolo; entrano nella firma del rapporto, nel CSV e nel file di progetto.
 * Alcuni controlli sono invarianti (veri anche senza la funzione): firma di calcolo, file 1.0.x, righe del CSV.
 *
 * Uso:   node verifiche/verifica_amax.mjs [--verbose]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const L = require('../motore/liquisite.js');
const P = require('../app/progetto.js');
const F = require('../app/profilo.js');
const X = require('../app/esporta.js');
const E = require('../app/esempio.js');

const verbose = process.argv.includes('--verbose');
let ok = 0, ko = 0;
// Ogni controllo è una funzione: sul codice che non ha ancora la funzione risulta «non superato», senza fermare gli altri.
function check(nome, calcola, atteso) {
  let valore;
  try { valore = calcola(); } catch (e) { valore = 'eccezione: ' + e.message; }
  const passa = JSON.stringify(valore) === JSON.stringify(atteso);
  passa ? ok++ : ko++;
  if (verbose || !passa) console.log((passa ? '  ok   ' : '  ERRORE ') + nome + ': ' + JSON.stringify(valore) + (passa ? '' : ' (atteso ' + JSON.stringify(atteso) + ')'));
}

const pr = E.progettoEsempio();
const prova = pr.prove[0], base = pr.scenari[0];
const vuoti = { origine: null, statoLimite: null, TR: null, ag: null, SS: null, ST: null, metodoRSL: '', riferimentoRSL: '', app: '', appVersione: '', nota: '' };
// Valori inventati, solo per le verifiche.
const completoBase = { ...vuoti, origine: 'base', statoLimite: 'SLV', TR: 475, ag: 0.18, SS: 1.4, ST: 1, nota: 'relazione di prova, par. 3' };
const completoRsl = { ...vuoti, origine: 'rsl', statoLimite: 'SLV', TR: 475, ag: 0.18, metodoRSL: 'lineare equivalente 1D', riferimentoRSL: 'rapporto di prova n. 1', nota: 'verticale di prova' };
const con = (meta) => ({ ...P.copia(base), ...(meta ? { amaxMeta: meta } : {}) });
const prov = (meta) => P.provenienzaAmax(con(meta));
const NON_DOC = /provenienza non documentata/;

console.log('1. Elenchi chiusi');
check('origini', () => P.ORIGINI_AMAX, ['utente', 'base', 'rsl', 'altro']);
check('stati limite', () => P.STATI_LIMITE_AMAX, ['SLV', 'SLC', 'altro']);
check('lunghezza massima del testo', () => P.MAX_TESTO_AMAX, 300);

console.log('2. Origine non indicata (file 1.0.x)');
check('senza metadati: origine effettiva', () => prov(null).effettiva, null);
check('senza metadati: testo', () => prov(null).testo, 'origine non indicata');
check('metadati vuoti: testo', () => prov(vuoti).testo, 'origine non indicata');

console.log('3. Origini complete');
for (const [nome, m] of [['base', completoBase], ['utente', { ...completoBase, origine: 'utente' }], ['rsl', completoRsl]]) {
  check(nome + ': documentata', () => prov(m).documentata, true);
  check(nome + ': nessun campo mancante', () => prov(m).mancanti, []);
  check(nome + ': origine effettiva', () => prov(m).effettiva, nome);
  check(nome + ': il testo non dice «non documentata»', () => NON_DOC.test(prov(m).testo), false);
}
check('base: testo completo', () => prov(completoBase).testo,
  'pericolosità sismica di base con amplificazione di sito; stato limite SLV; TR 475 anni; ag 0,180 g (suolo A); SS 1,40; ST 1,00; nota: relazione di prova, par. 3');
check('rsl: testo completo', () => prov(completoRsl).testo,
  'risposta sismica locale; stato limite SLV; TR 475 anni; ag 0,180 g (suolo A); metodo: lineare equivalente 1D; riferimento: rapporto di prova n. 1; nota: verticale di prova');
check('rsl: SS e ST non richiesti né riportati', () => /SS |ST /.test(prov({ ...completoRsl, SS: 1.4, ST: 1 }).testo), false);
check('app e versione riportate', () => /app GeoHub-SismaSite 1\.11\.0/.test(prov({ ...completoBase, app: 'GeoHub-SismaSite', appVersione: '1.11.0' }).testo), true);

console.log('3b. Cifre decimali minime nel testo della provenienza (zeri finali, nessuna cifra persa)');
check('ag 0,2 → 0,200; SS 1,3 → 1,30; ST 1 → 1,00', () => prov({ ...completoBase, ag: 0.2, SS: 1.3, ST: 1 }).testo.match(/ag [^ ]+ g|SS [^;]+|ST [^;]+/g), ['ag 0,200 g', 'SS 1,30', 'ST 1,00']);
check('cifre oltre il minimo conservate', () => prov({ ...completoBase, ag: 0.2345, SS: 1.375 }).testo.match(/ag [^ ]+ g|SS [^;]+/g), ['ag 0,2345 g', 'SS 1,375']);
check('TR intero senza decimali', () => /TR 475 anni/.test(prov({ ...completoBase, TR: 475 }).testo), true);
check('TR decimale conservato', () => /TR 712,5 anni/.test(prov({ ...completoBase, TR: 712.5 }).testo), true);

console.log('4. Campo obbligatorio mancante → «altro», provenienza non documentata');
const obbligatori = { base: [completoBase, ['statoLimite', 'TR', 'ag', 'SS', 'ST', 'nota']], utente: [{ ...completoBase, origine: 'utente' }, ['statoLimite', 'TR', 'ag', 'SS', 'ST', 'nota']], rsl: [completoRsl, ['statoLimite', 'TR', 'ag', 'metodoRSL', 'riferimentoRSL', 'nota']] };
for (const [origine, [m, campi]] of Object.entries(obbligatori)) {
  for (const k of campi) {
    const senza = { ...m, [k]: vuoti[k] };
    check(origine + ' senza ' + k + ': elenco dei mancanti', () => prov(senza).mancanti, [k]);
    check(origine + ' senza ' + k + ': vale «altro»', () => [prov(senza).effettiva, prov(senza).documentata, NON_DOC.test(prov(senza).testo)], ['altro', false, true]);
  }
}
for (const k of ['TR', 'ag', 'SS', 'ST']) {
  for (const v of [0, -1, NaN]) check(k + ' = ' + v + ': non vale come compilato', () => prov({ ...completoBase, [k]: v }).mancanti, [k]);
}
check('nota di soli spazi: mancante', () => prov({ ...completoBase, nota: '   ' }).mancanti, ['nota']);
check('app senza versione', () => prov({ ...completoBase, app: 'GeoHub-SismaSite' }).mancanti, ['appVersione']);
check('versione senza app', () => prov({ ...completoBase, appVersione: '1.11.0' }).mancanti, ['app']);
check('la scelta dell\'utente non viene modificata', () => { const s = con({ ...completoBase, nota: '' }); P.provenienzaAmax(s); return [s.amaxMeta.origine, s.amaxMeta.TR]; }, ['base', 475]);

console.log('5. Origine «altro»');
check('altro con nota: non documentata, nota riportata', () => prov({ ...vuoti, origine: 'altro', nota: 'valore comunicato a voce' }).testo, 'altro – provenienza non documentata; nota: valore comunicato a voce');
check('altro senza nota: manca la nota', () => prov({ ...vuoti, origine: 'altro' }).mancanti, ['nota']);
check('altro non è mai documentata', () => prov({ ...completoBase, origine: 'altro' }).documentata, false);

console.log('6. Firme');
const ver = { indici: 'x', cedimenti: 'y', zs9: 'z', motore: L.VERSIONE_MOTORE };
const fc = (s) => P.firmaInput(prova, s, L.VERSIONE_MOTORE), fr = (s) => P.firmaRapporto(prova, s, ver);
check('firma di calcolo invariata', () => (fc(con(completoBase)) === fc(con(null))), true);
check('firma del rapporto cambiata dai metadati', () => fr(con(completoBase)) !== fr(con(null)), true);
check('firma del rapporto cambiata dalla sola nota', () => fr(con(completoBase)) !== fr(con({ ...completoBase, nota: 'altra' })), true);
check('metadati vuoti: stessa firma del rapporto di un file 1.0.x', () => (fr(con(vuoti)) === fr(con(null))), true);
check('l\'ordine delle chiavi non cambia la firma del rapporto', () => fr(con(Object.fromEntries(Object.entries(completoBase).reverse()))) === fr(con(completoBase)), true);

console.log('7. File di progetto');
const apri = (meta) => { const q = P.copia(pr); if (meta !== undefined) q.scenari[0].amaxMeta = meta; return P.apriProgetto(P.salvaProgetto(q)); };
check('andata e ritorno', () => apri(completoRsl).progetto.scenari[0].amaxMeta, completoRsl);
check('file senza metadati: si apre', () => (apri(undefined).ok), true);
check('file senza metadati: nessun campo aggiunto', () => ('amaxMeta' in apri(undefined).progetto.scenari[0]), false);
check('chiavi sconosciute scartate', () => 'x' in apri({ ...completoBase, x: 1 }).progetto.scenari[0].amaxMeta, false);
for (const [nome, m] of [['origine ignota', { ...vuoti, origine: 'zs9' }], ['origine ereditata', { ...vuoti, origine: 'toString' }], ['stato limite ignoto', { ...completoBase, statoLimite: 'SLX' }],
  ['TR testo', { ...completoBase, TR: '475' }], ['nota non testo', { ...completoBase, nota: 5 }], ['nota di 301 caratteri', { ...completoBase, nota: 'a'.repeat(301) }],
  ['riferimento di 301 caratteri', { ...completoRsl, riferimentoRSL: 'a'.repeat(301) }], ['metadati non oggetto', 'testo']]) {
  check(nome + ': file rifiutato', () => apri(m).ok, false);
}
check('nota di 300 caratteri: accettata', () => (apri({ ...completoBase, nota: 'a'.repeat(300) }).ok), true);
check('duplica scenario: metadati copiati e indipendenti', () => { const a = con(completoBase), b = P.duplicaScenario(a, 1); b.amaxMeta.nota = 'cambiata'; return [a.amaxMeta.nota, b.amaxMeta.TR, P.provenienzaAmax(b).documentata]; }, ['relazione di prova, par. 3', 475, true]);

console.log('8. CSV');
const csv = (meta) => { const s = con(meta); return X.csvRisultati(pr, prova, s, F.calcolaScenario(prova, s, L), { decimale: '.', versioni: ver }).split('\r\n').filter(x => x !== ''); };
const RIGA = '# Provenienza di a_max;';
// La riga sta in coda all'intestazione: la tabella resta l'ultimo blocco del file. Con le CPT (prova
// dell'esempio) la segue soltanto la riga dei punti con fs = 0 kPa (D6, schema 2).
const diProvenienza = (r) => r[r.findIndex(x => x.startsWith('# Punti con fs = 0 kPa')) - 1];
check('CSV: la riga di provenienza è in coda all\'intestazione, seguita solo dalla riga fs = 0 (CPT)', () => { const r = csv(completoBase), i = r.findIndex(x => x.includes('# Dati della prova')); return [r[i - 2].startsWith(RIGA), r[i - 1].startsWith('# Punti con fs = 0 kPa')]; }, [true, true]);
check('CSV: una sola riga di provenienza', () => csv(completoBase).filter(x => x.startsWith(RIGA)).length, 1);
check('CSV senza metadati: origine non indicata', () => diProvenienza(csv(null)), RIGA + 'origine non indicata');
check('CSV incompleto: provenienza non documentata', () => NON_DOC.test(diProvenienza(csv({ ...completoBase, SS: null }))), true);
check('CSV: stesso numero di righe e tabella nella stessa posizione', () => { const a = csv(null), b = csv(completoBase), iz = (r) => r.findIndex(x => x.startsWith('z [m];')); return [a.length === b.length, iz(a) === iz(b)]; }, [true, true]);

check('CSV: dopo la tabella non ci sono altre righe di commento', () => { const r = csv(completoBase); return r.slice(r.findIndex(x => x.startsWith('z [m];'))).some(x => x.startsWith('#')); }, false);

console.log('9. Dicitura delle versioni senza schema_version');
for (const f of ['../docs/sviluppo.md', '../app/esporta.js']) {
  const t = fs.readFileSync(new URL(f, import.meta.url), 'utf8');
  check(f.slice(3) + ': nessun «1.0.x»', () => t.includes('1.0.x'), false);
  check(f.slice(3) + ': «1.0.0–1.0.1»', () => t.includes('1.0.0–1.0.1'), true);
}
check('docs/sviluppo.md: il formato descrive amaxMeta', () => fs.readFileSync(new URL('../docs/sviluppo.md', import.meta.url), 'utf8').includes('amaxMeta'), true);

console.log('10. Controllo di coerenza di a_max (origine «base», avviso non bloccante)');
{
  const ca = (amax, meta) => { const s = con(meta === undefined ? completoBase : meta); s.amax = amax; return P.controlloAmax(s); };
  const m = { ...completoBase, ag: 0.2, SS: 1.4, ST: 1 };
  check('entro la tolleranza (0,285 contro 0,280)', () => ca(0.285, m).avviso, false);
  check('oltre la tolleranza (0,286)', () => ca(0.286, m).avviso, true);
  check('atteso e tolleranza', () => [ca(0.3, m).atteso.toFixed(4), ca(0.3, m).tolleranza.toFixed(4)], ['0.2800', '0.0056']);
  const basso = { ...m, ag: 0.05, SS: 1, ST: 1 };
  check('tolleranza minima 0,002', () => [ca(0.052, basso).avviso, ca(0.0521, basso).avviso], [false, true]);
  const soglia = { ...m, ag: 0.099, SS: 1, ST: 1 };
  check('a cavallo di 0,1 g entro tolleranza: avviso', () => [ca(0.100, soglia).aCavallo, ca(0.100, soglia).avviso], [true, true]);
  check('stesso lato di 0,1 g: nessun avviso', () => ca(0.0995, soglia).avviso, false);
  check('campo mancante (SS): non applicabile', () => ca(0.5, { ...m, SS: null }), null);
  check('a_max mancante: non applicabile', () => ca(null, m), null);
  for (const o of ['utente', 'rsl', 'altro', null]) check('origine ' + o + ': nessun controllo', () => ca(0.5, { ...m, origine: o }), null);
  check('l\'avviso non blocca: CSV prodotto', () => { const s = con(m); s.amax = 0.5; return X.csvRisultati(pr, prova, s, F.calcolaScenario(prova, s, L)).includes('z [m];'); }, true);
}

console.log('11. Avviso sulla categoria di sottosuolo');
{
  const codici = (amax) => { const s = con(completoBase); s.amax = amax; return P.avvisiDichiarati(prova, s, F.calcolaScenario(prova, s, L)).map(a => a.codice); };
  check('con punti liquefacibili: avviso categoria e K_alpha', () => [codici(0.5).includes('CATEGORIA'), codici(0.5).includes('KALFA')], [true, true]);
  check('senza punti sotto il FS di riferimento: nessun avviso categoria', () => codici(0.001).includes('CATEGORIA'), false);
}

console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
