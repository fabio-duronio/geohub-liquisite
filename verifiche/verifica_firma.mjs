#!/usr/bin/env node
/*
 * verifica_firma.mjs — firma del rapporto (audit v1.0.0, rilievo 13.a): distinta dalla firma di calcolo.
 * La firma di calcolo non cambia con FS di riferimento e Verifica preliminare (non cambiano i risultati);
 * la firma del rapporto sì, e cambia anche con le versioni dei moduli. Nel CSV compare insieme alle versioni.
 *
 * Uso:   node verifiche/verifica_firma.mjs [--verbose]
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../motore/liquisite.js');
const P = require('../app/progetto.js');
const F = require('../app/profilo.js');
const E = require('../app/esempio.js');
const XP = require('../app/esporta.js');
const IND = require('../motore/indici.js');
const CED = require('../motore/cedimenti.js');

const verbose = process.argv.includes('--verbose');
let ok = 0, ko = 0;
function check(nome, valore, atteso) {
  const passa = JSON.stringify(valore) === JSON.stringify(atteso);
  passa ? ok++ : ko++;
  if (verbose || !passa) console.log((passa ? '  ok   ' : '  ERRORE ') + nome + ': ' + JSON.stringify(valore) + (passa ? '' : ' (atteso ' + JSON.stringify(atteso) + ')'));
}
const ver = { motore: L.VERSIONE_MOTORE, indici: IND.VERSIONE_INDICI, cedimenti: CED.VERSIONE_CEDIMENTI, zs9: '1.2.1' };
const pr = E.progettoEsempio(), sc = pr.scenari[0], pv = pr.prove.find(p => p.id === sc.provaId) || pr.prove[0];

const fc = P.firmaInput(pv, sc, ver.motore), fr = P.firmaRapporto(pv, sc, ver);
check('formato SHA-256: 64 cifre esadecimali (rapporto)', /^[0-9a-f]{64}$/.test(fr), true);
check('formato SHA-256: 64 cifre esadecimali (calcolo)', /^[0-9a-f]{64}$/.test(fc), true);
check('distinta dalla firma di calcolo', fr !== fc, true);
check('stabile a parità di input', P.firmaRapporto(pv, sc, ver), fr);

sc.opzioni.FSrif = 1.5;
check('FS di riferimento: firma di calcolo invariata', P.firmaInput(pv, sc, ver.motore), fc);
check('FS di riferimento: firma del rapporto cambia', P.firmaRapporto(pv, sc, ver) !== fr, true);
sc.opzioni.FSrif = P.FS_RIFERIMENTO;
check('ripristinato il FS: torna la firma di prima', P.firmaRapporto(pv, sc, ver), fr);

sc.esclusione.pcSubOrizzontale = !sc.esclusione.pcSubOrizzontale;
check('Verifica preliminare: firma di calcolo invariata', P.firmaInput(pv, sc, ver.motore), fc);
check('Verifica preliminare: firma del rapporto cambia', P.firmaRapporto(pv, sc, ver) !== fr, true);
sc.esclusione.pcSubOrizzontale = !sc.esclusione.pcSubOrizzontale;

for (const k of ['indici', 'cedimenti', 'zs9']) check('versione ' + k + ': la firma del rapporto cambia', P.firmaRapporto(pv, sc, { ...ver, [k]: ver[k] + '.x' }) !== fr, true);

// SHA-256: vettori noti (FIPS 180-4 / NIST) e confronto con l'implementazione di Node su testi di lunghezza e contenuto vari
const crypto = require('crypto');
check('SHA-256 «abc» (vettore NIST)', P.sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
check('SHA-256 testo vuoto (vettore NIST)', P.sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
check('SHA-256 56 caratteri (vettore NIST, due blocchi)', P.sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'), '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
let diversi = 0, prova = 0;
for (const n of [0, 1, 54, 55, 56, 57, 63, 64, 65, 119, 120, 1000, 100000]) {
  const t = 'àè€\u{1F30B}x'.repeat(Math.ceil(n / 6)).slice(0, n); prova++;
  if (P.sha256(t) !== crypto.createHash('sha256').update(t, 'utf8').digest('hex')) diversi++;
}
check('SHA-256 uguale a quella di Node su ' + prova + ' lunghezze (UTF-8, confini di blocco)', diversi, 0);
check('forma abbreviata: prime 16 cifre', P.firmaBreve(fr), fr.slice(0, 16));
check('due configurazioni che differiscono solo per FSrif hanno impronte diverse (SHA-256)', (() => {
  const a = P.firmaRapporto(pv, sc, ver); sc.opzioni.FSrif = 1.5; const b = P.firmaRapporto(pv, sc, ver); sc.opzioni.FSrif = P.FS_RIFERIMENTO;
  return /^[0-9a-f]{64}$/.test(a) && /^[0-9a-f]{64}$/.test(b) && a !== b; })(), true);

const r = F.calcolaScenario(pv, sc, L);
const csv = XP.csvRisultati(pr, pv, sc, r, { versioni: ver });
check('CSV: versioni e firma del rapporto', csv.includes('indici ' + ver.indici) && csv.includes('cedimenti ' + ver.cedimenti) && csv.includes('ZS9 1.2.1') && csv.includes('firma del rapporto;' + fr), true);
check('CSV senza versioni: nessuna riga dei moduli', XP.csvRisultati(pr, pv, sc, r).includes('firma del rapporto'), false);

// v1.3.0: i campi facoltativi di sito non cambiano la firma se vuoti (valori di riferimento calcolati col codice 1.2.0)
{
  const es = E.progettoEsempio(), pe = es.prove[0], se = es.scenari[0];
  pe.id = 'p'; se.provaId = 'p'; se.id = 'x';
  se.amaxMeta = { ...P.amaxMetaVuoti(), origine: 'base', statoLimite: 'SLV', TR: 475, ag: 0.2, SS: 1.4, ST: 1, nota: 'prova' };
  const base = { ...se, strati: se.strati.map((t, i) => ({ ...t, id: 's' + i })), esclusione: P.esclusioneVuota() };
  const v = { motore: 'm', indici: 'i', cedimenti: 'c', zs9: 'z' };
  const rif = '03b61f38c3a2f6b53c8f02e5d1fce4c4b5af560daf99891303f14838ba983708';
  check('firma del rapporto identica alla 1.2.0', P.firmaRapporto(pe, base, v), rif);
  check('con «sito» vuoto: firma identica', P.firmaRapporto(pe, { ...base, sito: { F0: null, TCs: null, categoria: null, topografica: null } }, v), rif);
  check('con categoria compilata: firma del rapporto diversa', P.firmaRapporto(pe, { ...base, sito: { categoria: 'C' } }, v) !== rif, true);
  check('con categoria compilata: firma di calcolo invariata', P.firmaInput(pe, { ...base, sito: { categoria: 'C' } }, 'm'), P.firmaInput(pe, base, 'm'));
  const righe = F.calcolaScenario(pe, se, L).righe;
  check('FS dell\'esempio identici alla 1.2.0', P.sha256(JSON.stringify(righe.map(x => x.valori?.FS ?? null))), 'ac210e554d5b3502b749d73a80b08762aac59a069f0b37a762d559d355528977');
}

console.log('Risultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
