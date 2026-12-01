#!/usr/bin/env node
/*
 * verifica_copia_scenari.mjs — copia di stratigrafia, falda ed esclusioni tra scenari (v1.0.2, punto 4).
 * Nessuna formula coinvolta: si controlla che la copia sia completa, indipendente e che non tocchi i dati
 * propri dello scenario di destinazione (metodo, Mw, a_max, opzioni, note).
 *
 * Uso:   node verifiche/verifica_copia_scenari.mjs [--verbose]
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../app/progetto.js');
const X = require('../app/esclusione.js');
const E = require('../app/esempio.js');

const verbose = process.argv.includes('--verbose');
let ok = 0, ko = 0;
function check(nome, valore, atteso) {
  const passa = JSON.stringify(valore) === JSON.stringify(atteso);
  passa ? ok++ : ko++;
  if (verbose || !passa) console.log((passa ? '  ok   ' : '  ERRORE ') + nome + ': ' + JSON.stringify(valore) + (passa ? '' : ' (atteso ' + JSON.stringify(atteso) + ')'));
}
const RE_ID = /^[A-Za-z0-9_.:-]{1,64}$/;
const DATA = new Date(2026, 11, 1, 10, 30);   // 01/12/2026, ora locale
const copia = (sorg, dest) => {
  if (typeof P.copiaDatiSito !== 'function') return { errore: 'P.copiaDatiSito non esiste' };
  try { return P.copiaDatiSito(sorg, dest, DATA); } catch (e) { return { errore: e.message }; }
};
const senzaId = (strati) => strati.map(({ id, ...r }) => r);
const senzaStratoId = (voci) => voci.map(({ stratoId, ...r }) => r);

/**
 * Sorgente: scenario CPT dell'esempio, con uno strato escluso motivatamente (D3) e una voce della
 * verifica preliminare senza strato corrispondente. Destinazione: nuovo scenario sulla prova SPT, con
 * dati propri compilati e due strati da sostituire.
 */
function preparazione() {
  const pr = E.progettoEsempio();
  const sorg = pr.scenari[0];
  Object.assign(sorg.strati[2], { escluso_motivatamente: true, criterio: 'coesivo', motivazione: 'limo argilloso da sondaggio S1' });
  sorg.esclusione.strati.push({ stratoId: 'strato-inesistente', da: 30, a: 31, sabbiaPulita: true, curva: null, campione: 'orfana', decisione4: null, motivazione4: '' });
  const dest = P.nuovoScenario(pr.prove[1], 'Destinazione', pr.scenari.length);
  Object.assign(dest, { metodo: 'cetin2018Spt', Mw: 6.1, amax: 0.21, zFalda: 4.5, note: 'Fonte dei parametri: sondaggio S2.' });
  dest.magnitudo = { origine: 'manuale', motivazione: 'scelta di prova' };
  dest.opzioni = { Vs12: 210, IcSoglia: 2.4, CFC: 0.1, FSrif: 1.3 };
  dest.amaxMeta = { ...P.amaxMetaVuoti(), origine: 'altro', nota: 'valore di prova' };
  dest.strati = [{ id: 'strato-d1', da: 0, a: 2, gamma: 17, gammaSat: 18, FC: null, descrizione: 'riporto' },
                 { id: 'strato-d2', da: 2, a: 9, gamma: 18, gammaSat: 19, FC: 20, descrizione: 'sabbia limosa' }];
  dest.esclusione = { faldaMediaStagionale: 5, pcSubOrizzontale: false, fondazioniSuperficiali: false,
    strati: [{ stratoId: 'strato-d2', da: 2, a: 9, sabbiaPulita: false, curva: null, campione: 'D', decisione4: null, motivazione4: '' }] };
  pr.scenari.push(dest);
  return { pr, sorg, dest };
}

console.log('1. Strati: dati uguali, id nuovi');
{
  const { sorg, dest } = preparazione();
  const r = copia(sorg, dest);
  check('nessun errore', r.errore, undefined);
  check('dati degli strati uguali alla sorgente', senzaId(dest.strati), senzaId(sorg.strati));
  const ids = dest.strati.map(s => s.id), idsSorg = new Set(sorg.strati.map(s => s.id));
  check('id validi e distinti', [ids.every(i => RE_ID.test(i)), new Set(ids).size === ids.length], [true, true]);
  check('nessun id della sorgente riusato', ids.some(i => idsSorg.has(i)), false);
  check('nessun id degli strati sostituiti riusato', ids.some(i => i === 'strato-d1' || i === 'strato-d2'), false);
  check('id per primo nell\'oggetto', Object.keys(dest.strati[0])[0], 'id');
}

console.log('2. Esclusioni motivate degli strati (D3)');
{
  const { sorg, dest } = preparazione();
  copia(sorg, dest);
  check('strato 3: esclusione, criterio e motivazione copiati',
    [dest.strati[2]?.escluso_motivatamente, dest.strati[2]?.criterio, dest.strati[2]?.motivazione], [true, 'coesivo', 'limo argilloso da sondaggio S1']);
  check('altri strati senza esclusione', dest.strati.filter((s, i) => i !== 2).some(s => s.escluso_motivatamente !== undefined), false);
}

console.log('3. Verifica preliminare: collegamenti rimappati');
{
  const { sorg, dest } = preparazione();
  copia(sorg, dest);
  const ids = dest.strati.map(s => s.id), idsSorg = new Set(sorg.strati.map(s => s.id));
  const vociSorg = sorg.esclusione.strati.filter(v => idsSorg.has(v.stratoId));
  check('stesso numero di voci collegate (l\'orfana non è copiata)', dest.esclusione.strati.length, vociSorg.length);
  check('ogni voce collegata a uno strato della destinazione', dest.esclusione.strati.every(v => ids.includes(v.stratoId)), true);
  check('nessuna voce collegata alla sorgente', dest.esclusione.strati.some(v => idsSorg.has(v.stratoId)), false);
  check('voce orfana non copiata', dest.esclusione.strati.some(v => v.campione === 'orfana'), false);
  check('voce dello strato sostituito eliminata', dest.esclusione.strati.some(v => v.campione === 'D'), false);
  // ogni strato della destinazione ha gli stessi dati della verifica preliminare dello strato corrispondente della sorgente
  const ds = (sc) => sc.strati.map(s => X.datiStrato(X.datiEsclusione(sc), s));
  check('curva, campione, sabbia pulita e giudizio sul criterio 4 per strato', ds(dest), ds(sorg));
  check('contenuto delle voci uguale (senza stratoId)', senzaStratoId(dest.esclusione.strati), senzaStratoId(vociSorg));
}

console.log('4. Falda e dati di sito della verifica preliminare (scelta A)');
{
  const { sorg, dest } = preparazione();
  copia(sorg, dest);
  check('falda di verifica', dest.zFalda, sorg.zFalda);
  check('falda media stagionale, p.c. sub-orizzontale, fondazioni superficiali',
    [dest.esclusione.faldaMediaStagionale, dest.esclusione.pcSubOrizzontale, dest.esclusione.fondazioniSuperficiali],
    [sorg.esclusione.faldaMediaStagionale, sorg.esclusione.pcSubOrizzontale, sorg.esclusione.fondazioniSuperficiali]);
}

console.log('5. Dati propri della destinazione invariati');
{
  const { sorg, dest } = preparazione();
  const prima = P.copia({ id: dest.id, nome: dest.nome, colore: dest.colore, provaId: dest.provaId, metodo: dest.metodo, Mw: dest.Mw, amax: dest.amax,
    magnitudo: dest.magnitudo, opzioni: dest.opzioni, amaxMeta: dest.amaxMeta });
  copia(sorg, dest);
  check('id, nome, colore, prova, metodo, Mw, a_max, magnitudo, opzioni (FSrif compreso), provenienza di a_max',
    { id: dest.id, nome: dest.nome, colore: dest.colore, provaId: dest.provaId, metodo: dest.metodo, Mw: dest.Mw, amax: dest.amax,
      magnitudo: dest.magnitudo, opzioni: dest.opzioni, amaxMeta: dest.amaxMeta }, prima);
}

console.log('6. Copia istantanea: sorgente e destinazione indipendenti');
{
  const { sorg, dest } = preparazione();
  copia(sorg, dest);
  const destPrima = JSON.stringify({ s: dest.strati, e: dest.esclusione, z: dest.zFalda });
  sorg.strati[1].gamma = 99; sorg.strati[2].motivazione = 'cambiata'; sorg.esclusione.strati[1].campione = 'cambiato';
  sorg.esclusione.strati[1].curva && sorg.esclusione.strati[1].curva[0] && (sorg.esclusione.strati[1].curva[0][1] = -1);
  sorg.esclusione.faldaMediaStagionale = 9; sorg.zFalda = 7;
  check('modifiche alla sorgente non arrivano alla destinazione', JSON.stringify({ s: dest.strati, e: dest.esclusione, z: dest.zFalda }), destPrima);
  const sorgPrima = JSON.stringify({ s: sorg.strati, e: sorg.esclusione });
  if (dest.strati[0]) dest.strati[0].gamma = 1; if (dest.esclusione.strati[0]) dest.esclusione.strati[0].campione = 'x';
  check('modifiche alla destinazione non arrivano alla sorgente', JSON.stringify({ s: sorg.strati, e: sorg.esclusione }), sorgPrima);
}

console.log('7. Nota di copia (scelta B)');
{
  const { sorg, dest } = preparazione();
  const noteSorg = sorg.note;
  copia(sorg, dest);
  const riga = 'Stratigrafia, falda ed esclusioni copiate dallo scenario «' + sorg.nome + '» il 01/12/2026.';
  check('note esistenti conservate e riga aggiunta in fondo', dest.note, 'Fonte dei parametri: sondaggio S2.\n' + riga);
  check('note della sorgente invariate', sorg.note, noteSorg);
  const vuota = P.nuovoScenario(null, 'Vuota', 0);
  copia(sorg, vuota);
  check('destinazione senza note: solo la riga', vuota.note, riga);
}

console.log('8. Conteggio e rifiuto della copia su sé stesso');
{
  const { sorg, dest } = preparazione();
  check('due strati sostituiti', copia(sorg, dest).sostituiti, 2);
  const vuota = P.nuovoScenario(null, 'Vuota', 0);
  check('destinazione vuota: nessuno strato sostituito', copia(sorg, vuota).sostituiti, 0);
  const prima = JSON.stringify(sorg);
  const r = copia(sorg, sorg);
  check('copia su sé stesso rifiutata', typeof r.errore === 'string' && !/non esiste/.test(r.errore), true);
  check('scenario invariato dopo il rifiuto', JSON.stringify(sorg), prima);
}

console.log('9. Salvataggio e riapertura');
{
  const { pr, sorg, dest } = preparazione();
  copia(sorg, dest);
  const aperto = P.apriProgetto(P.salvaProgetto(pr));
  check('il file si riapre senza errori', aperto.ok, true);
  if (aperto.ok) {
    const d = aperto.progetto.scenari.find(s => s.id === dest.id);
    check('strati e id conservati', d && d.strati, dest.strati);
    check('collegamenti della verifica preliminare conservati', d && d.esclusione.strati.map(v => v.stratoId), dest.esclusione.strati.map(v => v.stratoId));
    check('nota di copia conservata', d && d.note, dest.note);
  }
}

console.log('\nRisultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
