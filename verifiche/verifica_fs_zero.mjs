#!/usr/bin/env node
/*
 * verifica_fs_zero.mjs — punti CPT con fs = 0 kPa (D6, v1.0.2, decisione del 26/11/2026).
 * Il punto resta non calcolato (Ic non calcolabile, motore invariato), ma il riepilogo lo mette in evidenza:
 * conteggio dei soli punti sotto falda e intervalli di profondità separati se i punti non sono contigui.
 * Nessuna soglia minima di Fr. Nessuna formula coinvolta.
 *
 * Uso:   node verifiche/verifica_fs_zero.mjs [--verbose]
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../motore/liquisite.js');
const P = require('../app/progetto.js');
const F = require('../app/profilo.js');
const X = require('../app/esporta.js');
const E = require('../app/esempio.js');

const verbose = process.argv.includes('--verbose');
let ok = 0, ko = 0;
function check(nome, valore, atteso) {
  const passa = JSON.stringify(valore) === JSON.stringify(atteso);
  passa ? ok++ : ko++;
  if (verbose || !passa) console.log((passa ? '  ok   ' : '  ERRORE ') + nome + ': ' + JSON.stringify(valore) + (passa ? '' : ' (atteso ' + JSON.stringify(atteso) + ')'));
}
const vicino = (a, b) => Math.abs(a - b) < 1e-9;

/** Esempio CPTU con fs = 0 alle profondità indicate (indici delle righe della prova). */
function conFsZero(zeta) {
  const pr = E.progettoEsempio();
  const pv = pr.prove[0], sc = pr.scenari[0];
  const jz = pv.colonne.indexOf('z'), jf = pv.colonne.indexOf('fs');
  const indici = zeta.map(z => pv.dati.findIndex(d => vicino(d[jz], z)));
  for (const i of indici) pv.dati[i][jf] = 0;
  return { pr, pv, sc, indici };
}
const ZETA_SOTTO = [5.00, 5.02, 5.04, 9.00];   // tre contigui e uno isolato, sotto falda (1,8 m)
const ZETA_SOPRA = [1.00];                      // sopra falda: non contato (scelta A)

const base = (() => { const pr = E.progettoEsempio(); return F.calcolaScenario(pr.prove[0], pr.scenari[0], L); })();

console.log('0. Precondizioni sull\'esempio');
{
  const st = (z) => { const r = base.righe.find(x => vicino(x.z, z)); return r ? [r.stato, r.tensioni.u > 0] : null; };
  check('punti scelti sotto falda calcolati', ZETA_SOTTO.map(st), ZETA_SOTTO.map(() => ['calcolato', true]));
  check('punto scelto sopra falda', st(1.00)[1], false);
}

const { pr, pv, sc } = conFsZero(ZETA_SOTTO.concat(ZETA_SOPRA));
const r = F.calcolaScenario(pv, sc, L);
const q = r.riepilogo;

console.log('1. Conteggio e intervalli separati');
{
  check('riepilogo.fs0 presente', !!(q && q.fs0), true);
  const f = (q && q.fs0) || {};
  check('quattro punti sotto falda (il punto sopra falda non è contato)', f.n, 4);
  check('due intervalli non contigui', (f.intervalli || []).map(i => [i.da, i.a, i.n]), [[5.00, 5.04, 3], [9.00, 9.00, 1]]);
  check('testo: intervalli separati e dicitura dei punti non contigui', typeof F.testoFs0 === 'function' ? F.testoFs0(f) : null,
    '4 punti sotto falda in 2 intervalli non contigui: 5,00–5,04 m (3 punti); z = 9,00 m (1 punto)');
  const uno = conFsZero([5.00, 5.02]);
  const f1 = F.calcolaScenario(uno.pv, uno.sc, L).riepilogo.fs0 || {};
  check('intervallo unico contiguo', typeof F.testoFs0 === 'function' ? F.testoFs0(f1) : null, '2 punti sotto falda: 5,00–5,02 m');
}

console.log('2. Punti ancora non calcolati, motore invariato');
{
  const righe = ZETA_SOTTO.concat(ZETA_SOPRA).map(z => r.righe.find(x => vicino(x.z, z)));
  check('stato e codice', righe.map(x => [x.stato, x.codice]), righe.map(() => ['dati_insufficienti', 'IC_NON_CALCOLABILE']));
}

console.log('3. Nessun valore cambia negli altri punti');
{
  const altri = (res) => res.righe.filter(x => !ZETA_SOTTO.concat(ZETA_SOPRA).some(z => vicino(z, x.z))).map(x => [x.z, x.stato, x.valori ? x.valori.FS : null]);
  check('FS degli altri punti identici', JSON.stringify(altri(r)) === JSON.stringify(altri(base)), true);
  const fsMinAtteso = base.righe.filter(x => x.stato === 'calcolato' && !ZETA_SOTTO.some(z => vicino(z, x.z)) && Number.isFinite(x.valori.FS))
    .reduce((m, x) => (m === null || x.valori.FS < m.FS ? { FS: x.valori.FS, z: x.z } : m), null);
  check('FS minimo = minimo senza i punti con fs = 0', q.fsMin, fsMinAtteso);
}

console.log('4. Senza fs = 0');
{
  check('conteggio zero, nessun intervallo', base.riepilogo.fs0 && [base.riepilogo.fs0.n, base.riepilogo.fs0.intervalli.length], [0, 0]);
  check('testo «nessuno»', typeof F.testoFs0 === 'function' ? F.testoFs0(base.riepilogo.fs0) : null, 'nessuno');
}

console.log('5. SPT e Vs: conteggio assente');
{
  const p2 = E.progettoEsempio();
  const spt = F.calcolaScenario(p2.prove[1], p2.scenari[1], L);
  check('SPT: fs0 null', spt.riepilogo.fs0, null);
}

console.log('6. CSV');
{
  const csv = (res, s, p) => X.csvRisultati(pr, p, s, res).split('\r\n');
  const righe = csv(r, sc, pv);
  const i = righe.findIndex(x => x.startsWith('# Punti con fs = 0 kPa non calcolati'));
  check('riga presente', i >= 0, true);
  check('contenuto della riga', righe[i],
    '# Punti con fs = 0 kPa non calcolati (sotto falda, esclusi dal FS minimo);4;intervalli;"5,00–5,04 m (3 punti); z = 9,00 m (1 punto)"');
  check('dopo la provenienza di a_max e prima della tabella', [i > 0 && righe[i - 1].startsWith('# Provenienza di a_max'), i > 0 && /^"?# Dati della prova/.test(righe[i + 1])], [true, true]);
  check('schema_version resta 2', righe[1], '# schema_version;2');
  const prima = csv(base, E.progettoEsempio().scenari[0], E.progettoEsempio().prove[0]);
  check('senza fs = 0: riga con N = 0 e «nessuno»', prima.find(x => x.startsWith('# Punti con fs = 0 kPa')), '# Punti con fs = 0 kPa non calcolati (sotto falda, esclusi dal FS minimo);0;intervalli;nessuno');
  const p2 = E.progettoEsempio();
  const spt = csv(F.calcolaScenario(p2.prove[1], p2.scenari[1], L), p2.scenari[1], p2.prove[1]);
  check('SPT: nessuna riga fs = 0', spt.some(x => x.startsWith('# Punti con fs = 0')), false);
}

console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
