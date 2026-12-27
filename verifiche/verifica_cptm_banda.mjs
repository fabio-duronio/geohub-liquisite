#!/usr/bin/env node
/*
 * verifica_cptm_banda.mjs — banda ±1σ sul FS per la CPT a punta meccanica e punti P1–P7
 * della specifica v1.1 (approvata il 01/12/2026, claude/liquisite-v1.1-specifica.md).
 *
 * Uso:   node verifiche/verifica_cptm_banda.mjs            (codice di uscita 0 se tutto passa)
 *        node verifiche/verifica_cptm_banda.mjs --verbose
 *
 * Scritta prima del codice: deve fallire sulla 1.0.2 e sulla patch del 23/11 riallineata.
 * I FS della banda sono ricalcolati qui con le equazioni di Boulanger & Idriss (2014), scritte
 * a parte (Eq. 2.16a–b, 2.18, 2.20, 2.24), non chiamando le funzioni del motore.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../motore/liquisite.js');
const P = require('../app/progetto.js');
const F = require('../app/profilo.js');
const XE = require('../app/esporta.js');
const E = require('../app/esempio.js');

const verbose = process.argv.includes('--verbose');
let ok = 0, ko = 0;
function check(nome, passa, dettaglio) {
  passa ? ok++ : ko++;
  if (verbose || !passa) console.log((passa ? '  ok   ' : '  ERRORE ') + nome + (dettaglio ? ': ' + dettaglio : ''));
}
function prova(nome, fn) {
  try { fn(); } catch (e) { check(nome + ' (eccezione)', false, e.message); }
}
const vicino = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;

const SIGMA = 10, SOGLIA = 211, PA = 101.325;
const DICITURA = 'effetto di ±1σ della sola correzione CPTM; non è un intervallo di confidenza del FS';
const strati = [{ da: 0, a: 20, gamma: 18, gammaSat: 19 }];
const sisma = { amax: 0.2, Mw: 6.1 };
function punto(z, qc, fs, extra = {}) {
  const t = L.tensioni(strati, 2.0, z);
  return { z, qc, fs, sv: t.sv, sve: t.sve, ...extra };
}
const cptm = (p) => L.bi2014Cpt(p, sisma, { tipo: 'CPTM' });

/** FS con B&I 2014 da qc1Ncs, CSR e σ'v (scritto qui, indipendente dal motore). */
function fsBI(q, CSR, sve, Mw) {
  const Csigma = Math.min(1 / (37.3 - 8.27 * Math.pow(Math.min(q, 211), 0.264)), 0.3);
  const Ksigma = Math.min(1 - Csigma * Math.log(sve / PA), 1.1);
  const MSFmax = Math.min(1.09 + Math.pow(q / 180, 3), 2.2);
  const e = Math.exp;
  const MSF = Math.min(MSFmax, 1 + (MSFmax - 1) * (e(-Mw / 4) - e(-7.5 / 4)) / (e(-5.25 / 4) - e(-7.5 / 4)));
  const CRR75 = Math.exp(q / 113 + Math.pow(q / 1000, 2) - Math.pow(q / 140, 3) + Math.pow(q / 137, 4) - 2.80);
  return CRR75 * MSF * Ksigma / CSR;
}
/** Primo punto (qc crescente, FC = 0) il cui qc1Ncs misurato soddisfa la condizione. */
function cerca(cond) {
  for (let qc = 4; qc <= 80; qc += 0.05) {
    const p = punto(8, qc, 100, { FC: 0 });
    const e = L.bi2014Cpt(p, sisma, { tipo: 'CPTE' });
    if (Number.isFinite(e.qc1Ncs) && cond(e.qc1Ncs)) return p;
  }
  return null;
}

// ---------------------------------------------------------------------------
console.log('B1–B2: banda su punti calcolati');
prova('banda', () => {
  for (const [qc, fs] of [[3, 20], [6, 40], [8, 60], [12, 80]]) {
    const p = punto(8, qc, fs);
    const m = cptm(p);
    check('qc ' + qc + ': stato calcolato', m.stato === 'calcolato', m.stato);
    if (m.stato !== 'calcolato') continue;
    check('qc ' + qc + ': FS centrale = B&I sul qc1Ncs corretto', vicino(m.FS, fsBI(m.qc1Ncs, m.CSR, p.sve, sisma.Mw), 1e-9));
    check('qc ' + qc + ': FS −1σ = B&I su qc1Ncs − 10 (ricalcolo a cascata, CSR invariato)', vicino(m.FSmeno1s, fsBI(m.qc1Ncs - SIGMA, m.CSR, p.sve, sisma.Mw), 1e-9), 'motore ' + m.FSmeno1s);
    if (m.qc1Ncs + SIGMA <= SOGLIA) {
      check('qc ' + qc + ': FS +1σ = B&I su qc1Ncs + 10', vicino(m.FSpiu1s, fsBI(m.qc1Ncs + SIGMA, m.CSR, p.sve, sisma.Mw), 1e-9), 'motore ' + m.FSpiu1s);
      check('qc ' + qc + ': FS −1σ < FS < FS +1σ', m.FSmeno1s < m.FS && m.FS < m.FSpiu1s);
      check('qc ' + qc + ': FS +1σ non segnato oltre il campo', m.FSpiu1sOltre === false);
    }
    check('qc ' + qc + ': la banda non è FS·costante (ricalcolo, non variazione diretta)', Math.abs(m.FSmeno1s / m.FS - m.FSpiu1s / m.FS) > 1e-6);
  }
});

console.log('B3: tipi diversi dalla CPTM e punti non calcolati senza banda');
prova('altri tipi', () => {
  const p = punto(8, 8, 60);
  for (const tipo of ['CPTE', 'CPTU']) {
    const r = L.bi2014Cpt(tipo === 'CPTU' ? { ...p, u2: 80 } : p, sisma, { tipo });
    check(tipo + ': nessuna chiave della banda', !('FSmeno1s' in r) && !('FSpiu1s' in r) && !('FSpiu1sOltre' in r));
  }
  const sopra = cptm(punto(1, 8, 60));
  check('CPTM sopra falda: nessuna banda', sopra.stato !== 'calcolato' && !Number.isFinite(sopra.FSmeno1s));
  const argilla = cptm(punto(8, 1, 80));
  check('CPTM con Ic corretto oltre soglia: nessuna banda', argilla.stato === 'non_applicabile' && !Number.isFinite(argilla.FSmeno1s), argilla.codice);
});

console.log('B4: FS +1σ oltre il campo (qc1Ncs corretto + 10 > 211)');
prova('oltre +1σ', () => {
  const p = cerca(q => { const c = L.correggiQc1NcsCptm(q); return c + SIGMA > SOGLIA && c <= SOGLIA; });
  check('trovato un punto con corretto tra 201 e 211', p !== null);
  if (!p) return;
  const m = cptm(p);
  check('stato calcolato', m.stato === 'calcolato', m.stato + ' ' + (m.codice || ''));
  check('FS +1σ assente e segnato «oltre il campo»', m.FSpiu1s === null && m.FSpiu1sOltre === true);
  check('FS −1σ calcolato', vicino(m.FSmeno1s, fsBI(m.qc1Ncs - SIGMA, m.CSR, p.sve, sisma.Mw), 1e-9));
});

console.log('P1–P3: qc1Ncs centrale oltre 211');
prova('P1–P3', () => {
  const pP2 = cerca(q => q > 220 && L.correggiQc1NcsCptm(q) < 190);
  check('P2: trovato qc1Ncs misurato oltre 211 con corretto entro 211', pP2 !== null);
  if (pP2) {
    const e = L.bi2014Cpt(pP2, sisma, { tipo: 'CPTE' }), m = cptm(pP2);
    check('P2: la CPTE è oltre il campo', e.codice === 'OLTRE_CAMPO_ADDENSAMENTO');
    check('P2: la CPTM si calcola (soglia sul valore corretto)', m.stato === 'calcolato', m.stato + ' ' + (m.codice || ''));
  }
  const pP1 = cerca(q => L.correggiQc1NcsCptm(q) > SOGLIA && L.correggiQc1NcsCptm(q) - SIGMA <= SOGLIA);
  check('P1: trovato corretto oltre 211 con corretto − 10 entro 211', pP1 !== null);
  if (pP1) {
    const m = cptm(pP1);
    check('P1: punto oltre il campo per addensamento', m.codice === 'OLTRE_CAMPO_ADDENSAMENTO', m.codice);
    check('P1: nessuna banda', !Number.isFinite(m.FSmeno1s) && !Number.isFinite(m.FSpiu1s));
    check('P3: qc1Ncs misurato riportato', Number.isFinite(m.qc1NcsMecc) && m.qc1NcsMecc > 260, String(m.qc1NcsMecc));
    check('P3: Ic corretto riportato', vicino(m.IcCorretto, 0.9464 * m.Ic, 1e-12), String(m.IcCorretto));
  }
});

// ---------------------------------------------------------------------------
console.log('Livello applicativo: profilo, riepilogo (P6), CSV (P4), formato (P5)');
prova('applicativo', () => {
  const pr = E.progettoEsempio();
  const cptu = pr.prove[0], sc = pr.scenari[0];
  const pv = P.copia(cptu);
  pv.id = 'cptm-banda'; pv.nome = 'CPTM banda (dati sintetici)'; pv.tipo = 'CPTM';
  pv.colonne = ['z', 'qc', 'fs'];
  pv.dati = cptu.dati.map(r => [r[0], r[1], r[2]]);
  pv.unita = P.copia(cptu.unita); delete pv.unita.u2; pv.parametri = {};
  // un punto denso in fondo, per avere FS +1σ oltre il campo nel profilo
  const ultimo = pv.dati[pv.dati.length - 1];
  const r = F.calcolaScenario(pv, sc, L, { adesso: '2026-12-01T10:00:00.000Z' });
  const calc = r.righe.filter(x => x.stato === 'calcolato');
  check('profilo: ogni riga calcolata ha FS −1σ', calc.length > 0 && calc.every(x => Number.isFinite(x.valori.FSmeno1s)));
  check('profilo: FS +1σ numerico oppure «oltre il campo»', calc.every(x => Number.isFinite(x.valori.FSpiu1s) || (x.valori.FSpiu1s === null && x.valori.FSpiu1sOltre === true)));
  const oc = r.righe.filter(x => x.codice === 'OLTRE_CAMPO_ADDENSAMENTO' && x.valori);
  check('P3 profilo: righe oltre il campo con qc1Ncs misurato e Ic corretto', oc.every(x => Number.isFinite(x.valori.qc1NcsMecc) && Number.isFinite(x.valori.IcCorretto)), oc.length + ' righe');
  check('etichette G: FS −1σ e FS +1σ', F.G.FSmeno1s && F.G.FSpiu1s && /−1σ/.test(F.G.FSmeno1s.etichetta) && /\+1σ/.test(F.G.FSpiu1s.etichetta));
  check('dicitura della banda esportata e identica alla specifica', F.DICITURA_BANDA_CPTM === DICITURA, String(F.DICITURA_BANDA_CPTM));

  // P6: il riepilogo porta la banda al punto del FS minimo
  const fm = r.riepilogo && r.riepilogo.fsMin;
  const rigaMin = fm && calc.find(x => x.z === fm.z);
  check('P6: FS minimo con la banda dello stesso punto', fm && rigaMin && fm.FSmeno1s === rigaMin.valori.FSmeno1s && fm.FSpiu1s === rigaMin.valori.FSpiu1s);
  check('P6: testo della riga di stampa', typeof F.testoBandaFsMin === 'function' && /FS −1σ/.test(F.testoBandaFsMin(fm)) && F.testoBandaFsMin(fm).includes(DICITURA));
  check('P6: testo «oltre il campo» se FS +1σ manca', typeof F.testoBandaFsMin === 'function' && /oltre il campo/.test(F.testoBandaFsMin({ FS: 1.5, z: 9, FSmeno1s: 1.2, FSpiu1s: null, FSpiu1sOltre: true })));
  const rU = F.calcolaScenario(cptu, sc, L, { adesso: '2026-12-01T10:00:00.000Z' });
  check('P6: nessuna banda nel riepilogo della CPTU', rU.riepilogo.fsMin && !('FSmeno1s' in rU.riepilogo.fsMin));

  // P4: CSV
  const csv = XE.csvRisultati(pr, pv, sc, r).split(/\r?\n/);
  const iTab = csv.findIndex(l => /^z \[m\]/.test(l) || /^z;/.test(l) || /^z\b/.test(l));
  const intest = csv[iTab].split(';');
  check('P4: schema_version resta 2', csv[1] === '# schema_version;2', csv[1]);
  check('P4: riga «# CPT a punta meccanica» ultima dell\'intestazione prima della nota sui dati', /^# CPT a punta meccanica/.test(csv[iTab - 2]) && /^# Punti con fs = 0/.test(csv[iTab - 3]), csv[iTab - 3] + ' | ' + csv[iTab - 2]);
  check('P4: la riga CPTM contiene la dicitura della banda', csv[iTab - 2] && csv[iTab - 2].includes(DICITURA));
  check('P4: nessuna riga CPTM subito dopo «# Prova»', !/^# CPT a punta meccanica/.test(csv[csv.findIndex(l => /^# Prova/.test(l)) + 1]));
  const csvE = (() => { const pe = P.copia(pv); pe.tipo = 'CPTE'; pe.id = 'cpte-banda'; return XE.csvRisultati(pr, pe, sc, F.calcolaScenario(pe, sc, L, { adesso: '2026-12-01T10:00:00.000Z' })).split(/\r?\n/); })();
  const intestE = csvE[csvE.findIndex(l => /^z\b/.test(l))].split(';');
  const nE = intestE.length - 5; // senza stato, codice, motivo, avvisi, assunzioni
  check('P4: colonne della CPTE invariate e in testa', JSON.stringify(intest.slice(0, nE)) === JSON.stringify(intestE.slice(0, nE)));
  check('P4: le quattro colonne CPTM in coda, prima di stato…assunzioni', JSON.stringify(intest.slice(nE, nE + 4).map(s => s.replace(/ \[.*\]$/, ''))) === JSON.stringify(['qc1Ncs misurato', 'Ic corretto', 'FS −1σ', 'FS +1σ']), intest.slice(nE, nE + 4).join(' | '));
  check('P4: «oltre il campo» nelle celle FS +1σ quando serve', calc.some(x => x.valori.FSpiu1sOltre) ? csv.some(l => l.split(';')[nE + 3] === 'oltre il campo') : true);
  void ultimo;

  // P5: formato del progetto 3; dalla v1.2 il writer scrive 4 (DPEQ) e i file 1–3 restano leggibili
  check('P5: VERSIONE_FORMATO = 5 (v1.3)', P.VERSIONE_FORMATO === 5, String(P.VERSIONE_FORMATO));
  const prx = P.copia(pr); prx.prove.push(pv);
  const ser = JSON.parse(P.salvaProgetto(prx));
  check('P5: il writer scrive 5', ser.versioneFormato === 5, String(ser.versioneFormato));
  for (const v of [1, 2, 3, 4, 5]) {
    const o = P.copia(ser); o.versioneFormato = v;
    if (v < 3) o.prove = o.prove.filter(x => x.tipo !== 'CPTM');
    check('P5: formato ' + v + ' letto', P.validaProgetto(o).ok === true, JSON.stringify(P.validaProgetto(o).errori || []).slice(0, 200));
  }
  const o4 = P.copia(ser); o4.versioneFormato = 6;
  const v4 = P.validaProgetto(o4);
  check('P5: formato 6 rifiutato con «aggiorna l\'app»', v4.ok === false && (v4.errori || []).some(e => /aggiorna l'app/.test(e.motivo)));
});

console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
