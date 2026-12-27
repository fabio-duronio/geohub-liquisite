#!/usr/bin/env node
/*
 * verifica_cptm.mjs — controlla la correzione per CPT a punta meccanica (tipo 'CPTM').
 *
 * Uso:   node verifiche/verifica_cptm.mjs            (codice di uscita 0 se tutto passa)
 *        node verifiche/verifica_cptm.mjs --verbose
 *
 * Fonte: Facciorusso J., Madiai C., Vannucchi G. (2017), Bull. Earthquake Eng. 15(9), 3505–3528,
 * Eq. 2 (qc1Ncs, metodo B&I 2014) ed Eq. 3 (Ic). I valori attesi dell'Eq. 2 sono calcolati
 * a parte con Python (arrotondati a 4 decimali), non con il codice del motore.
 * Non è una validazione sui dati degli autori: le coppie CPTm/CPTe non sono pubblicate.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../motore/liquisite.js');
const P = require('../app/progetto.js');
const F = require('../app/profilo.js');
const X = require('../app/esclusione.js');
const XE = require('../app/esporta.js');
const E = require('../app/esempio.js');

const verbose = process.argv.includes('--verbose');
let ok = 0, ko = 0;
function check(nome, passa, dettaglio) {
  passa ? ok++ : ko++;
  if (verbose || !passa) console.log((passa ? '  ok   ' : '  ERRORE ') + nome + (dettaglio ? ': ' + dettaglio : ''));
}
function vicino(nome, calcolato, atteso, tol) {
  check(nome, Math.abs(calcolato - atteso) <= tol, 'calcolato ' + calcolato + ', atteso ' + atteso + ' ± ' + tol);
}

const strati = [{ da: 0, a: 20, gamma: 18, gammaSat: 19 }];
const sisma = { amax: 0.2, Mw: 6.1 };
function punto(z, qc, fs, extra = {}) {
  const t = L.tensioni(strati, 2.0, z);
  return { z, qc, fs, sv: t.sv, sve: t.sve, ...extra };
}
const codici = (r) => (r.avvisi || []).map(a => a.codice);

// ---------------------------------------------------------------------------
console.log('Eq. 2 (B&I): valori attesi calcolati a parte');
for (const [q, atteso] of [[55, 63.2063], [68.93, 68.9304], [100, 84.1077], [150, 114.5328], [200, 151.3099], [250, 193.6706]]) {
  vicino('f(' + q + ')', L.correggiQc1NcsCptm(q), atteso, 1e-3);
}
vicino('incrocio: f(q) − q a q = 68,93', L.correggiQc1NcsCptm(68.93) - 68.93, 0, 0.01);
check('sotto l\'incrocio la correzione aumenta qc1Ncs', L.correggiQc1NcsCptm(60) > 60 && L.correggiQc1NcsCptm(40) > 40);
check('sopra l\'incrocio la correzione riduce qc1Ncs', L.correggiQc1NcsCptm(80) < 80 && L.correggiQc1NcsCptm(250) < 250);
check('tipo CPTM tra i tipi supportati', L.TIPI_CPT.includes('CPTM'));
check('criterio 3 rifiuta CPTM (non valutato)', L.criterio3('CPTM', 200, true).stato !== 'valutato');

// ---------------------------------------------------------------------------
console.log('Punto con qc1Ncs misurato alto (correzione cautelativa)');
{
  const p = punto(8, 8, 60);
  const e = L.bi2014Cpt(p, sisma, { tipo: 'CPTE' });
  const m = L.bi2014Cpt(p, sisma, { tipo: 'CPTM' });
  check('stato CPTM calcolato', m.stato === 'calcolato', m.stato + ' ' + (m.motivo || ''));
  if (m.stato === 'calcolato' && e.stato === 'calcolato') {
    vicino('qc1Ncs misurato = qc1Ncs della CPTE a pari dati', m.qc1NcsMecc, e.qc1Ncs, 1e-9);
    vicino('qc1Ncs corretto = Eq. 2 sul misurato', m.qc1Ncs, L.correggiQc1NcsCptm(m.qc1NcsMecc), 1e-9);
    vicino('FC invariato (da Ic non corretto)', m.FC, e.FC, 1e-12);
    vicino('Ic misurato invariato', m.Ic, e.Ic, 1e-12);
    vicino('Ic corretto = 0,9464 · Ic', m.IcCorretto, 0.9464 * m.Ic, 1e-12);
    const q = m.qc1Ncs;
    const CRR75 = Math.exp(q / 113 + Math.pow(q / 1000, 2) - Math.pow(q / 140, 3) + Math.pow(q / 137, 4) - 2.80);
    vicino('CRR75 sul qc1Ncs corretto (B&I Eq. 2.24)', m.CRR75, CRR75, 1e-9);
    vicino('FS = CRR/CSR', m.FS, m.CRR / m.CSR, 1e-12);
    check('qc1Ncs misurato ≥ 69: nessun avviso di non cautela', m.qc1NcsMecc >= 68.93 ? !codici(m).includes('CPTM_NON_CAUTELATIVA') : true, 'qc1Ncs,m = ' + m.qc1NcsMecc);
    check('avviso CPTM_CORREZIONE presente', codici(m).includes('CPTM_CORREZIONE'));
    check('PL non calcolata (null)', m.PL === null);
    check('CPTM meno resistente della CPTE sopra 69 (FS minore)', m.qc1NcsMecc < 68.93 || m.FS < e.FS, 'FS CPTM ' + m.FS + ', FS CPTE ' + e.FS);
  }
}

console.log('Punto con qc1Ncs misurato basso (correzione non cautelativa e fuori taratura)');
{
  const p = punto(8, 1.5, 15, { FC: 0 });
  const m = L.bi2014Cpt(p, sisma, { tipo: 'CPTM' });
  check('stato CPTM calcolato', m.stato === 'calcolato', m.stato + ' ' + (m.motivo || ''));
  if (m.stato === 'calcolato') {
    check('qc1Ncs misurato < 55', m.qc1NcsMecc < 55, 'qc1Ncs,m = ' + m.qc1NcsMecc);
    check('avviso CPTM_NON_CAUTELATIVA', codici(m).includes('CPTM_NON_CAUTELATIVA'));
    check('avviso CPTM_FUORI_TARATURA', codici(m).includes('CPTM_FUORI_TARATURA'));
    check('la correzione aumenta qc1Ncs', m.qc1Ncs > m.qc1NcsMecc);
  }
  // punto con qc1Ncs misurato tra 55 e 69: cercato variando qc (FC = 0: qc1Ncs ≈ qc1N)
  let n = null;
  for (let qc = 1; qc <= 12 && !n; qc += 0.05) {
    const r = L.bi2014Cpt(punto(8, qc, 40, { FC: 0 }), sisma, { tipo: 'CPTM' });
    if (r.stato === 'calcolato' && r.qc1NcsMecc >= 56 && r.qc1NcsMecc < 66) n = r;
  }
  check('trovato un punto con qc1Ncs misurato tra 56 e 66', n !== null);
  if (n) check('tra 55 e 69: non cautelativa ma non fuori taratura', codici(n).includes('CPTM_NON_CAUTELATIVA') && !codici(n).includes('CPTM_FUORI_TARATURA'), 'qc1Ncs,m = ' + n.qc1NcsMecc);
}

// ---------------------------------------------------------------------------
console.log('Soglia di Ic sul valore corretto (scansione di fs a qc fisso)');
{
  const z = 8, qc = 3, soglia = 2.6, k = 0.9464, sig = 0.3054;
  let n = 0, nIncerti = 0, nNA = 0, nCalc = 0, errori = 0;
  for (let fs = 5; fs <= 400; fs += 1) {
    const p = punto(z, qc, fs);
    const t = L.tensioni(strati, 2.0, z);
    const cls = L.icRobertsonWride(qc * 1000, fs, t.sv, t.sve, L._BI.PA);
    if (!cls) continue;
    const icc = k * cls.Ic;
    const m = L.bi2014Cpt(p, sisma, { tipo: 'CPTM' });
    const attesoNA = icc > soglia;
    const attesoIncerto = Math.abs(icc - soglia) <= sig;
    const isNA = m.stato === 'non_applicabile' && m.codice === 'IC_OLTRE_SOGLIA';
    const haIncerto = codici(m).includes('CPTM_IC_INCERTO');
    n++;
    if (attesoNA) nNA++; else nCalc++;
    if (attesoIncerto) nIncerti++;
    if (isNA !== attesoNA || haIncerto !== attesoIncerto || (!attesoNA && m.stato !== 'calcolato') || Math.abs((m.IcCorretto ?? icc) - icc) > 1e-9) {
      errori++;
      if (errori < 4) console.log('  ERRORE fs = ' + fs + ': Ic ' + cls.Ic + ', atteso NA ' + attesoNA + ' incerto ' + attesoIncerto + '; ottenuto ' + m.stato + ' ' + codici(m));
    }
  }
  check('scansione: tutti i punti coerenti con Ic·0,9464 > soglia', errori === 0, errori + ' incoerenze su ' + n);
  check('scansione: attraversa punti calcolati, non applicabili e incerti', nNA > 0 && nCalc > 0 && nIncerti > 0, nCalc + ' calcolati, ' + nNA + ' N.A., ' + nIncerti + ' incerti');
  // equivalenza con la soglia sul valore misurato: 2,6 / 0,9464 ≈ 2,747
  check('soglia equivalente sul valore misurato ≈ 2,747', Math.abs(soglia / k - 2.7473) < 1e-3);
}

// ---------------------------------------------------------------------------
console.log('Validazione dei dati d\'ingresso');
{
  const conU2 = L.bi2014Cpt(punto(8, 8, 60, { u2: 50 }), sisma, { tipo: 'CPTM' });
  check('CPTM con u2 → input non valido', conU2.stato === 'input_non_valido');
  const conAr = L.bi2014Cpt(punto(8, 8, 60), sisma, { tipo: 'CPTM', ar: 0.8 });
  check('CPTM con ar → input non valido', conAr.stato === 'input_non_valido');
  const senzaTipo = L.bi2014Cpt(punto(8, 8, 60), sisma, { tipo: 'CPTX' });
  check('tipo sconosciuto → input non valido', senzaTipo.stato === 'input_non_valido');
  const sopraFalda = L.bi2014Cpt(punto(1, 8, 60), sisma, { tipo: 'CPTM' });
  check('sopra falda → non applicabile (NON_SATURO)', sopraFalda.stato === 'non_applicabile' || sopraFalda.codice === 'NON_SATURO', sopraFalda.stato);
}

// ---------------------------------------------------------------------------
console.log('Livello applicativo: progetto, calcolo di profilo, CSV, verifica preliminare');
{
  const pr = E.progettoEsempio();
  const cptu = pr.prove[0];
  const sCpt = pr.scenari[0];
  check('tipo CPTM nel formato del progetto', JSON.stringify(P.TIPI_PROVA.CPTM && P.TIPI_PROVA.CPTM.colonne) === JSON.stringify(['z', 'qc', 'fs']));
  check('CPTM compatibile con B&I 2014 CPT', JSON.stringify(P.METODI_PER_TIPO.CPTM) === JSON.stringify(['bi2014Cpt']));
  check('campi richiesti CPTM = qc, fs', JSON.stringify(F.campiRichiesti('CPTM')) === JSON.stringify(['qc', 'fs']));

  // prova CPTM ricavata dai dati dell'esempio sintetico (senza u2)
  const cptm = P.copia(cptu);
  cptm.id = 'cptm-verifica'; cptm.nome = 'CPTM verifica (dati sintetici)'; cptm.tipo = 'CPTM';
  cptm.colonne = ['z', 'qc', 'fs'];
  cptm.dati = cptu.dati.map(r => [r[0], r[1], r[2]]);
  cptm.unita = P.copia(cptu.unita); delete cptm.unita.u2; cptm.parametri = {};
  const r = F.calcolaScenario(cptm, sCpt, L, { adesso: '2026-11-23T10:00:00.000Z' });
  check('calcolo di profilo CPTM: stato calcolato', r.stato === 'calcolato', r.stato);
  const calc = r.righe.filter(x => x.stato === 'calcolato');
  check('righe calcolate presenti', calc.length > 50, String(calc.length));
  const nonCoerenti = calc.filter(x => !(Number.isFinite(x.valori.qc1NcsMecc) && Math.abs(x.valori.qc1Ncs - L.correggiQc1NcsCptm(x.valori.qc1NcsMecc)) < 1e-9 && Number.isFinite(x.valori.IcCorretto) && x.valori.PL === null));
  check('ogni riga: qc1Ncs = Eq. 2 su misurato, Ic corretto presente, PL null', nonCoerenti.length === 0, nonCoerenti.length + ' righe non coerenti');
  check('avviso CPTM_CORREZIONE su ogni riga calcolata', calc.every(x => x.avvisi.some(a => a.codice === 'CPTM_CORREZIONE')));
  const naIc = r.righe.filter(x => x.codice === 'IC_OLTRE_SOGLIA');
  const naConValori = naIc.filter(x => x.valori);
  check('righe con Ic corretto oltre soglia: Ic corretto presente e > soglia', naConValori.length > 0 && naConValori.every(x => Number.isFinite(x.valori.IcCorretto) && x.valori.IcCorretto > (sCpt.opzioni.IcSoglia ?? 2.6)), naConValori.length + ' righe');
  check('colonne intermedie CPTM includono misurato e Ic corretto', F.intermedieDi('bi2014Cpt', 'CPTM').includes('qc1NcsMecc') && F.intermedieDi('bi2014Cpt', 'CPTM').includes('IcCorretto'));
  check('colonne intermedie CPTU invariate (nessuna colonna CPTM)', !F.intermedieDi('bi2014Cpt', 'CPTU').includes('qc1NcsMecc'));

  const csv = XE.csvRisultati(pr, cptm, sCpt, r);
  check('CSV: commento sulla correzione CPTM', csv.includes('# CPT a punta meccanica'));
  check('CSV: colonna qc1Ncs misurato', /qc1Ncs misurato/.test(csv) && /Ic corretto/.test(csv));
  const csvU = XE.csvRisultati(pr, cptu, sCpt, F.calcolaScenario(cptu, sCpt, L, { adesso: '2026-11-23T10:00:00.000Z' }));
  check('CSV CPTU: nessuna colonna CPTM', !/qc1Ncs misurato/.test(csvU));

  const v = X.valutaEsclusione(L, cptm, sCpt, r);
  const c3 = v.strati.map(s => s.c3.stato);
  check('criterio 3 mai valutato per la CPTM', c3.length > 0 && c3.every(st => st !== 'valutato'), c3.join(','));
  check('criterio 3: motivo esplicito', v.strati.some(s => /non valutato per la CPT a punta meccanica/.test(s.c3.motivo || '')));

  const prx = P.copia(pr);
  prx.prove.push(cptm);
  const sc2 = P.copia(sCpt); sc2.id = 'sc-cptm'; sc2.provaId = cptm.id; prx.scenari.push(sc2);
  const val = P.validaProgetto(prx);
  check('progetto con prova CPTM valido', val.ok === true, JSON.stringify(val.errori || []).slice(0, 200));
}

// ---------------------------------------------------------------------------
console.log('Testo mostrato degli avvisi CPTM: decimali arrotondati (v1.3.0)');
{
  const trovati = {};
  for (let qc = 0.5; qc <= 12; qc += 0.25) for (let fs = 5; fs <= 250; fs += 5) {
    const r = L.bi2014Cpt(punto(8, qc, fs), sisma, { tipo: 'CPTM' });
    for (const a of r.avvisi || []) if (a.codice.startsWith('CPTM_') && !trovati[a.codice]) trovati[a.codice] = a;
  }
  const attesi = ['CPTM_CORREZIONE', 'CPTM_FUORI_TARATURA', 'CPTM_IC_INCERTO', 'CPTM_NON_CAUTELATIVA'];
  check('generati tutti gli avvisi CPTM del motore', attesi.every(c => trovati[c]), Object.keys(trovati).sort().join(','));
  const testi = Object.values(trovati).map(a => P.testoAvviso(a));
  check('nessuna sequenza oltre 3 decimali', testi.every(t => !/\d,\d{4,}/.test(t)), testi.join(' | '));
  const ic = P.testoAvviso({ codice: 'CPTM_IC_INCERTO', messaggio: 'Ic corretto = 2,5513010343151907 è entro ±0,3054 dalla soglia 2,6' });
  check('Ic a 3 decimali, soglia invariata', ic === 'Ic corretto = 2,551 è entro ±0,305 dalla soglia 2,6', ic);
  const q = P.testoAvviso({ codice: 'CPTM_CORREZIONE', messaggio: 'Facciorusso et al. (2017), Eq. 2: 77,55876967104344 → 72,82633952251807 (σ ≈ 10).' });
  check('qc1Ncs a 1 decimale', q === 'Facciorusso et al. (2017), Eq. 2: 77,6 → 72,8 (σ ≈ 10).', q);
  const n = P.testoAvviso({ codice: 'CPTM_NON_CAUTELATIVA', messaggio: 'qc1Ncs misurato < 68,93 (§7.11.3.4.2)' });
  check('soglia 68,93 a 1 decimale, numeri di paragrafo intatti', n === 'qc1Ncs misurato < 68,9 (§7.11.3.4.2)', n);
  const altro = P.testoAvviso({ codice: 'FC_LIMITATO', messaggio: 'FC = 36,123456 %' });
  check('gli avvisi non CPTM restano invariati', altro === 'FC = 36,123456 %', altro);
  check('il messaggio del motore non viene modificato', /,\d{4,}/.test(trovati.CPTM_CORREZIONE.messaggio));
}

console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
