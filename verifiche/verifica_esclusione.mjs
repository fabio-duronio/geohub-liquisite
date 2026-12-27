#!/usr/bin/env node
/*
 * verifica_esclusione.mjs — controlla i criteri di esclusione (NTC 2018 §7.11.3.4.2)
 * e il confronto con i fusi della Fig. 7.11.1 (dati/fusi-ntc2018.json).
 * Uso: node verifiche/verifica_esclusione.mjs [--verbose]
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const L = require('../motore/liquisite.js');
const fusi = JSON.parse(readFileSync(new URL('../dati/fusi-ntc2018.json', import.meta.url), 'utf8'));

const verbose = process.argv.includes('--verbose');
let ok = 0, ko = 0;
function check(nome, valore, atteso) {
  const passa = JSON.stringify(valore) === JSON.stringify(atteso);
  passa ? ok++ : ko++;
  if (verbose || !passa) console.log((passa ? '  ok   ' : '  ERRORE ') + nome + ': ' + valore + (passa ? '' : ' (atteso ' + atteso + ')'));
}

console.log('Criteri 1–3');
check('C1 amax 0,08', L.criterio1(0.08).soddisfatto, true);
check('C1 amax 0,10', L.criterio1(0.10).soddisfatto, false);
check('C2 falda 16 m, p.c. orizzontale, fond. superficiali', L.criterio2(16, true, true).soddisfatto, true);
check('C2 falda 16 m, fond. profonde', L.criterio2(16, true, false).soddisfatto, false);
check('C2 falda 15 m', L.criterio2(15, true, true).soddisfatto, false);
check('C3 SPT 31, sabbia pulita', L.criterio3('SPT', 31, true).soddisfatto, true);
check('C3 SPT 31: avviso margine', L.criterio3('SPT', 31, true).avvisi.length, 1);
check('C3 SPT 31, non sabbia pulita', L.criterio3('SPT', 31, false).soddisfatto, false);
check('C3 CPT 181', L.criterio3('CPTE', 181, true).soddisfatto, true);
check('C3 CPT 180', L.criterio3('CPTE', 180, true).soddisfatto, false);

// I limiti digitalizzati hanno diametri ripetuti per l'arrotondamento a 4 cifre (gradini
// verticali). Dalla versione 0.3.0 il motore rifiuta i diametri ripetuti in una curva: per
// usare i limiti come curve di prova si tiene il primo punto di ogni diametro.
const senzaDuplicati = (curva) => curva.filter(([d], i) => i === 0 || d !== curva[i - 1][0]);

console.log('Fusi digitalizzati: coerenza interna');
for (const [k, lim] of [['a_Uc_minore_3_5', 'a'], ['b_Uc_maggiore_3_5', 'b']]) {
  for (const lato of ['sinistra', 'destra']) {
    const curva = senzaDuplicati(fusi[k][lato].map(([p, d]) => [d, p]));
    const u = L.coeffUniformita(curva).Uc;
    // le curve limite del fuso (a) hanno Uc < 3,5, quelle del fuso (b) Uc > 3,5
    check('Uc della curva ' + lato + ' del fuso ' + lim + ' (' + u.toFixed(2) + ') coerente', lim === 'a' ? u < 3.5 : u > 3.5, true);
    const ps = fusi[k][lato].map(x => x[0]), ds = fusi[k][lato].map(x => x[1]);
    check('fuso ' + lim + ' ' + lato + ': d crescente con p', ds.every((d, i) => i === 0 || d >= ds[i - 1]), true);
    check('fuso ' + lim + ' ' + lato + ': passante 2–98 %', ps[0] === 2 && ps[ps.length - 1] === 98, true);
  }
}
// Freccia «possibilità di liquefazione» a circa 26 % di passante: limiti letti sulle figure
const at = (lato, p) => lato.find(x => x[0] === p)[1];
check('fuso a, limite fine a 26 % ≈ 0,015 mm', Math.abs(Math.log10(at(fusi.a_Uc_minore_3_5.sinistra, 26) / 0.015)) < 0.05, true);
check('fuso a, limite grossolano a 26 % ≈ 1,3 mm', Math.abs(Math.log10(at(fusi.a_Uc_minore_3_5.destra, 26) / 1.3)) < 0.05, true);
check('fuso b, limite fine a 26 % ≈ 0,005 mm', Math.abs(Math.log10(at(fusi.b_Uc_maggiore_3_5.sinistra, 26) / 0.005)) < 0.05, true);
check('fuso b, limite grossolano a 26 % ≈ 1,7 mm', Math.abs(Math.log10(at(fusi.b_Uc_maggiore_3_5.destra, 26) / 1.7)) < 0.06, true);

console.log('Criterio 4 su curve costruite');
const fa = fusi.a_Uc_minore_3_5;
// curva al centro del fuso (a) in scala logaritmica
const centro = senzaDuplicati(fa.sinistra.map(([p, d], i) => [Math.sqrt(d * fa.destra[i][1]), p]));
check('centro del fuso (a): interna', L.criterio4(centro, fusi).proposta, 'non soddisfatto');
// limo argilloso fine: curva del limite fine spostata di una decade verso i fini
const fine = senzaDuplicati(fa.sinistra.map(([p, d]) => [d / 10, p]));
check('curva molto fine: esterna', L.criterio4(fine, fusi).proposta, 'soddisfatto');
// ghiaia grossa: limite grossolano spostato di una decade verso i grossi
const grossa = senzaDuplicati(fa.destra.map(([p, d]) => [d * 10, p]));
check('curva molto grossa: esterna', L.criterio4(grossa, fusi).proposta, 'soddisfatto');
// curva coincidente con il limite: tocca
const limite = senzaDuplicati(fa.sinistra.map(([p, d]) => [d, p]));
check('curva sul limite: nessuna proposta', L.criterio4(limite, fusi).proposta, 'nessuna proposta');
// curva che attraversa il limite fine
// (la rotazione cambia Uc, quindi si controlla il confronto con il fuso (a) direttamente)
const attraversa = senzaDuplicati(fa.sinistra.map(([p, d]) => [d * Math.pow(10, (p - 50) / 50 * 0.4), p]));
check('curva che attraversa il limite del fuso (a): tocca', L.confrontaFuso(attraversa, fa).esito, 'tocca');
check('stessa curva: Uc > 3,5, si usa il fuso (b)', L.coeffUniformita(attraversa).Uc > 3.5, true);
// Uc non determinabile (curva dal 30 al 100 %): confronto con entrambi i fusi
const parziale = [[0.0005, 30], [0.001, 60], [0.002, 100]];
const r = L.criterio4(parziale, fusi);
check('Uc non determinabile: due confronti', Object.keys(r.confronti).length, 2);

console.log('Criterio 3: rinormalizzazione a 100 kPa (solo criterio 3)');
const EX = require('../app/esclusione.js');
// Un punto sintetizzato a mano per strato 1-2 m sotto falda; CN calcolato come nel motore.
const c3 = ({ metodo, tipo, z = 1.5, sve, valori, falda = 0, FC = null, CFC = 0 }) => {
  const scenario = { metodo, zFalda: falda, amax: 0.2, strati: [{ id: 's', da: 1, a: 2 }], opzioni: { CFC }, esclusione: { strati: [{ stratoId: 's', da: 1, a: 2, sabbiaPulita: true }] } };
  const zz = tipo === 'SPT' ? [1.5] : [1, 1.2, 1.4, 1.6, 1.8, 2];
  const righe = zz.map(q => ({ z: q, stato: 'calcolato', valori, tensioni: { sve }, FC }));
  return EX.valutaEsclusione(L, { tipo }, scenario, { stato: 'calcolato', righe }).strati[0].c3;
};
const mSpt = (n) => 0.784 - 0.0768 * Math.sqrt(Math.min(n, 46));
const spt = (n160, sve = 50) => { const m = mSpt(35), CN = Math.min(Math.pow(101.325 / sve, m), 1.7); return c3({ metodo: 'bi2014Spt', tipo: 'SPT', sve, valori: { N160: n160, N160cs: 35, CN, N60: n160 / CN } }); };
check('SPT (N1)60 30,10 a 101,325 kPa: sotto 30 a 100 kPa', spt(30.1).soddisfatto, false);
check('SPT (N1)60 30,20: resta oltre 30', spt(30.2).soddisfatto, true);
check('SPT: valore rinormalizzato', Math.abs(spt(30.2).minimo - 30.2 * Math.pow(100 / 101.325, mSpt(35))) < 1e-9, true);
const mCpt = (q) => 1.338 - 0.249 * Math.pow(Math.min(Math.max(q, 21), 254), 0.264);
const cpt = (qc1N, sve = 50) => { const CN = Math.min(Math.pow(101.325 / sve, mCpt(200)), 1.7); return c3({ metodo: 'bi2014Cpt', tipo: 'CPTU', sve, valori: { qc1N, qc1Ncs: 200, CN, qcN: qc1N / CN } }); };
check('CPT qc1N 179 a 101,325 kPa: oltre 180 a 100 kPa', cpt(179).soddisfatto, true);
check('CPT qc1N 178: resta sotto 180', cpt(178).soddisfatto, false);
check('CPT: valore rinormalizzato su tutta la formula', Math.abs(cpt(179).minimo - 179 * 1.01325 * Math.pow(100 / 101.325, mCpt(200))) < 1e-9, true);
check('SPT con C_N al limite 1,7: invariato', Math.abs(spt(35, 10).minimo - 35) < 1e-9, true);
check('CPT con C_N al limite 1,7: qc1N · 1,01325', Math.abs(cpt(190, 10).minimo - 190 * 1.01325) < 1e-9, true);
const cet = (sve) => { const CN = Math.min(Math.sqrt(101.3 / sve), 2); return c3({ metodo: 'cetin2018Spt', tipo: 'SPT', sve, valori: { N160: 31, CN } }).minimo; };
check('Cetin: m = 0,5 e P = 100 kPa', Math.abs(cet(50) - 31 * Math.sqrt(100 / 50) / Math.sqrt(101.3 / 50)) < 1e-9, true);
check('Cetin: C_N al limite 2,0 invariato', Math.abs(cet(10) - 31) < 1e-9, true);
check('falda media 15,00 m non soddisfa', L.criterio2(15.00, true, true).soddisfatto, false);
check('falda media 15,01 m soddisfa', L.criterio2(15.01, true, true).soddisfatto, true);
for (const CFC of [-0.29, 0.29]) {
  const r = c3({ metodo: 'bi2014Cpt', tipo: 'CPTU', sve: 50, CFC, valori: { qc1N: 200, qc1Ncs: 210, CN: 1.3, Ic: 1.78 } });
  check('C_FC ' + CFC + ': Ic 1,78 contraddice comunque la sabbia pulita (soglia 1,775)', [r.soddisfatto, !!r.contraddizione], [false, true]);
}

console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
