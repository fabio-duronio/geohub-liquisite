// GeoHub-LiquiSite — verifica dell'ingresso di N60,E da SoilSite (v1.2, scheda approvata il 15/12/2026).
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// 1. Impronte SHA-256 dei moduli di SoilSite 1.0.0 copiati in vendor/soilsite-1.0.0 (copia invariata, S2).
// 2. Importazione del file .soilsite.json: valori N60,E = β·N·E_R/60 rifatti qui con la formula, letture escluse
//    con il motivo, provenienza (S3–S5).
// 3. File sporchi: JSON malformato, CPTM, schema errato, E_R assente o incompleto, profondità non crescenti, ecc.
// 4. Formato del progetto 4: salvataggio e riapertura, campi obbligatori della provenienza, metodo ammesso.
// 5. Calcolo: N60 = N60,E, CE/CB/CR/CS non applicati, stesso FS del motore con ingressoN60 (S6); FC obbligatorio (S7).
// 6. Criterio 3 non applicabile (S8); riga del CSV con dichiarazione e provenienza (S9, S10).
// Test numerici interni: controllano il codice, non convalidano le formule.
// Uso: node verifiche/verifica_soilsite.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const L = require('../motore/liquisite.js');
const P = require('../app/progetto.js');
const F = require('../app/profilo.js');
const X = require('../app/esclusione.js');
const XE = require('../app/esporta.js');
const LS = require('../app/importa-soilsite.js');
const calc = { ...(await import('../vendor/soilsite-1.0.0/moduli/n60e.js')), ...(await import('../vendor/soilsite-1.0.0/moduli/beta.js')) };

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, ko = 0;
const check = (nome, cond, info) => { if (cond) ok++; else { ko++; console.log('  ERRORE ' + nome + (info !== undefined ? ': ' + info : '')); } };

// ---------------------------------------------------------------------------
console.log('1. Impronte dei moduli di SoilSite 1.0.0');
const IMPRONTE = {
  'modello/strati.js': 'ff22f262437fd1e9999deb3babc5b39812d915dd9b52ff4f5b431a644ec22d30',
  'moduli/rpd.js': 'dba9e80d9268b4eb82f06285438639c5fa5c5bdfd702d47d9257ad7a4603157d',
  'moduli/beta.js': '35e0e1346a9aacdb02e7d7a220c98f77af65ff2a96265aecc445f39421bc66e0',
  'moduli/nspteq.js': '5308c8462e380b83df5e0d9ffd17eff462b19df8aa6a0b9333b0b297bc538b8c',
  'moduli/n60e.js': 'd6f438bceac89ce333a86bd66f75ba0bbf80bda9e468f454027d991c33ad51ef'
};
for (const [f, h] of Object.entries(IMPRONTE)) {
  const t = fs.readFileSync(path.join(RADICE, 'vendor/soilsite-1.0.0', f));
  check('impronta ' + f, crypto.createHash('sha256').update(t).digest('hex') === h);
}
const leggimi = fs.readFileSync(path.join(RADICE, 'vendor/soilsite-1.0.0/LEGGIMI.md'), 'utf8');
check('LEGGIMI riporta le stesse impronte', Object.values(IMPRONTE).every(h => leggimi.includes(h)));
check('sha256 dell\'app = sha256 di Node', P.sha256('àè N60,E') === crypto.createHash('sha256').update('àè N60,E').digest('hex'));

// ---------------------------------------------------------------------------
console.log('2. Importazione del file di esempio');
const FILE = path.join(RADICE, 'verifiche/dati/soilsite-dp-esempio.soilsite.json');
const testo = fs.readFileSync(FILE, 'utf8');
const sp = JSON.parse(testo);
const data = new Date('2026-12-15T10:00:00Z');
const e = LS.leggiFile(testo, 'soilsite-dp-esempio.soilsite.json', calc, P.sha256, data);
check('file valido', e.ok, JSON.stringify(e.errori));
// β = [m·g·h/(A·δ)]_DP / [m·g·h/(A·δ)]_SPT, SPT di riferimento 63,5 kg, 0,76 m, Ø 51 mm, 0,30 m (rifatto qui)
const st = sp.strumento, g = 9.81;
const beta = (st.m_maglio_kg * g * st.h_caduta_m / (st.A_punta_m2 * st.passo_m)) / (63.5 * g * 0.76 / (Math.PI / 4 * 0.051 ** 2 * 0.30));
check('β ≈ 1,512 (DPSH-B)', Math.abs(beta - 1.512) < 5e-4, beta);
const attese = sp.letture.filter(r => r.stato === 'valida' && Number.isFinite(r.N)).map(r => [r.z_m, beta * r.N * st.E_R_percento / 60]);
check('numero di letture importate', e.dati.length === attese.length, e.dati.length + ' / ' + attese.length);
check('N60,E = β·N·E_R/60 su ogni lettura', e.dati.every((r, i) => r[0] === attese[i][0] && Math.abs(r[1] - attese[i][1]) < 1e-12));
check('caso a mano z = 0,8 m: N = 2 → N60,E = 3,780', Math.abs(e.dati[0][1] - 3.7799) < 1e-3 && e.dati[0][0] === 0.8, e.dati[0]);
check('letture escluse: 3 preforo + 1 mancante', e.escluse.length === 4 && e.escluse.filter(x => /preforo/.test(x.motivo)).length === 3 && e.escluse.some(x => x.z === 3.4 && /mancante/.test(x.motivo)), JSON.stringify(e.escluse));
check('avviso sulle letture escluse', e.avvisi.some(a => a.startsWith('4 letture su 40')));
const s = e.soilsite;
check('provenienza: E_R, origine, motivazione', s.ER === 75 && s.ERorigine === 'dichiarato' && s.ERmotivazione.includes('costruttore'));
check('provenienza: convenzione C1, moduli 1.0.0, schema 1', s.convenzione === 'C1' && s.moduli === 'SoilSite 1.0.0' && s.versioneSchema === 1);
check('provenienza: impronta del file', s.sha256 === crypto.createHash('sha256').update(testo).digest('hex'));
check('provenienza: data, id, letture, falda della prova', s.importatoIl === '2026-12-15' && s.idProva === 'DP1' && s.letture === 40 && s.faldaProva.quota === 2 && s.faldaProva.nonRilevata === false);
check('β per l\'anteprima (calcolaBeta di SoilSite)', Math.abs(e.info.beta - beta) < 1e-12, e.info.beta);
check('strati di SoilSite solo come informazione', e.info.strati.length === 3 && e.info.strati[1].natura === 'sabbia limosa');
check('testo di provenienza', LS.testoProvenienza(s).includes('E_R 75 % (dichiarato') && LS.testoProvenienza(s).includes('convenzione C1'));
check('provenienza: strumento, β e N grezzo (audit voce 5)', s.strumento.classe === 'DPSH-B' && s.strumento.m === 63.5 && s.strumento.passo === 0.2 && s.strumento.rivestimento === false &&
  Math.abs(s.beta - beta) < 1e-12 && s.nGrezzo.length === e.dati.length && s.nGrezzo.every((n, i) => Math.abs(beta * n * 75 / 60 - e.dati[i][1]) < 1e-12));
check('testo dello strumento', LS.testoStrumento(s).startsWith('DPSH-B; maglio 63,5 kg; caduta 0,75 m') && LS.testoStrumento(s).includes('β = 1,5120'));
check('dichiarazione: attrito laterale e AGI §8.1 riferito alla SPT', LS.DICHIARAZIONE.includes('attrito laterale') && LS.DICHIARAZIONE.includes('coppia di rotazione') && LS.DICHIARAZIONE.includes('SPT di riferimento secondo AGI 1977, §8.1'));
check('grandezze in forma tipografica', LS.grandezzeHtml('N60,E = N_SPT,eq · E_R/60; N60; (N1)60cs') === 'N<sub>60,E</sub> = N<sub>SPT,eq</sub> · E<sub>R</sub>/60; N<sub>60</sub>; (N<sub>1</sub>)<sub>60cs</sub>');
check('dichiarazione: punti chiave', ['non una SPT misurata', 'Skempton 1986, eq. 8', 'eq. E.3', 'convenzione C1', 'ipotesi di progetto', 'AGI 1977, §8.2.1', 'Boulanger & Idriss (2014)', 'PL non calcolata', 'criterio 3'].every(k => LS.DICHIARAZIONE.includes(k)));

// ---------------------------------------------------------------------------
console.log('3. File sporchi');
const varia = (fn) => { const p = JSON.parse(testo); fn(p); return JSON.stringify(p); };
const rifiuta = (nome, t, parola, c = calc) => {
  let r; try { r = LS.leggiFile(t, 'x.json', c, P.sha256, data); } catch (err) { check(nome + ': nessuna eccezione', false, err.message); return; }
  check(nome, r.ok === false && r.errori.some(x => x.includes(parola)), JSON.stringify(r.errori));
};
rifiuta('JSON malformato', '{ "versione_schema": 1, ', 'JSON valido');
rifiuta('vuoto', '', 'JSON valido');
rifiuta('elenco al posto della prova', '[]', 'oggetto JSON');
rifiuta('progetto di LiquiSite', JSON.stringify({ formato: 'geohub-liquisite-progetto' }), 'progetto di LiquiSite');
rifiuta('prova CPTM', varia(p => { p.tipo_prova = 'CPTM'; p.versione_schema = 2; }), 'CPT a punta meccanica');
rifiuta('tipo di prova sconosciuto', varia(p => { p.tipo_prova = 'SPT'; }), 'tipo_prova');
const tipoDp = LS.leggiFile(varia(p => { p.tipo_prova = 'DP'; }), 'x', calc, P.sha256, data);
check('tipo_prova «DP»: messaggio non contraddittorio (audit finale, voce 7)', !tipoDp.ok && /Campo «tipo_prova» inatteso \(DP\)/.test(tipoDp.errori[0]) && !/non supportato/.test(tipoDp.errori[0]), tipoDp.errori[0]);
rifiuta('schema 2', varia(p => { p.versione_schema = 2; }), 'schema');
rifiuta('strumento mancante', varia(p => { delete p.strumento; }), 'strumento');
rifiuta('senza letture', varia(p => { p.letture = []; }), 'letture');
rifiuta('lettura non oggetto', varia(p => { p.letture[5] = 7; }), 'non è un oggetto');
rifiuta('profondità testuale', varia(p => { p.letture[5].z_m = '1,2'; }), 'profondità');
rifiuta('profondità non crescente', varia(p => { p.letture[6].z_m = 1.0; }), 'non crescente');
rifiuta('E_R assente', varia(p => { p.strumento.E_R_percento = null; }), 'E_R');
rifiuta('E_R oltre 100 %', varia(p => { p.strumento.E_R_percento = 120; }), 'E_R');
rifiuta('E_R testuale', varia(p => { p.strumento.E_R_percento = '75'; }), 'E_R');
rifiuta('origine di E_R non ammessa', varia(p => { p.strumento.E_R_origine = 'stimato'; }), 'E_R');
rifiuta('motivazione di E_R vuota', varia(p => { p.strumento.E_R_motivazione = '  '; }), 'E_R');
rifiuta('nessuna lettura valida', varia(p => { p.letture.forEach(r => { r.stato = 'mancante'; r.N = null; }); }), 'Nessuna lettura');
rifiuta('β non calcolabile (passo mancante)', varia(p => { p.strumento.passo_m = null; }), 'β non calcolata');
rifiuta('calcolatore assente', testo, 'non disponibile', null);
const passoErr = LS.leggiFile(varia(p => { p.letture[20].z_m = 4.25; p.letture.slice(21).forEach(r => { r.z_m = Math.round((r.z_m + 0.05) * 100) / 100; }); }), 'x', calc, P.sha256, data);
check('passo non coerente: lettura esclusa con il motivo di SoilSite', passoErr.ok && passoErr.escluse.some(x => x.z === 4.25 && /passo/.test(x.motivo)), JSON.stringify(passoErr.escluse.slice(-2)));
const neg = LS.leggiFile(varia(p => { p.letture[10].N = -3; }), 'x', calc, P.sha256, data);
check('N negativo: lettura esclusa con motivo esplicito (voce 8)', neg.ok && neg.escluse.some(x => x.z === p11z() && x.motivo === 'N negativo (-3): dato non valido'), JSON.stringify(neg.escluse));
function p11z() { return sp.letture[10].z_m; }
const lungo = LS.leggiFile(varia(p => { p.strumento.E_R_motivazione = 'x'.repeat(5000); p.id = '<b>' + 'y'.repeat(500); }), 'z'.repeat(400) + '.json', calc, P.sha256, data);
check('testi lunghi troncati', lungo.ok && lungo.soilsite.ERmotivazione.length === 300 && lungo.soilsite.idProva.length === 120 && lungo.soilsite.file.length === 200);

// ---------------------------------------------------------------------------
console.log('4. Formato del progetto 5');
check('tipo DPEQ: colonne z, N e solo B&I 2014', JSON.stringify(P.TIPI_PROVA.DPEQ.colonne) === '["z","N"]' && JSON.stringify(P.METODI_PER_TIPO.DPEQ) === '["bi2014Spt"]');
check('DPEQ non nell\'importazione CSV; FC solo dallo strato', P.TIPI_PROVA.DPEQ.soloDaSoilSite === true && P.TIPI_PROVA.DPEQ.facoltative.length === 0);
check('formato scritto 5, letti 1–5', P.VERSIONE_FORMATO === 5 && JSON.stringify(P.VERSIONI_FORMATO_LETTE) === '[1,2,3,4,5]');
check('etichetta della colonna N per DPEQ', P.etichettaColonna('DPEQ', 'N').startsWith('N60,E') && P.etichettaColonna('SPT', 'N') === 'N SPT');
const pr = P.nuovoProgetto();
const pv = P.nuovaProva('DPEQ', 'DP1 da SoilSite');
pv.dati = e.dati.map(r => r.slice()); pv.soilsite = P.copia(e.soilsite);
const sc = P.nuovoScenario(pv, 'Scenario DP', 0);
Object.assign(sc, { Mw: 6.2, amax: 0.25, zFalda: 2.0, magnitudo: { origine: 'manuale', motivazione: 'verifica' },
  strati: [{ id: 's1', da: 0, a: 1.2, gamma: 18, gammaSat: 19, FC: 20, descrizione: 'riporto' },
    { id: 's2', da: 1.2, a: 6, gamma: 18.5, gammaSat: 19.5, FC: 25, descrizione: 'sabbia limosa' },
    { id: 's3', da: 6, a: 8, gamma: 19, gammaSat: 20, FC: 5, descrizione: 'sabbia' }] });
pr.prove.push(pv); pr.scenari.push(sc); pr.provaAttiva = pv.id; pr.scenarioAttivo = sc.id;
const salvato = P.salvaProgetto(pr), j = JSON.parse(salvato);
check('file salvato in formato 5', j.versioneFormato === 5);
const ap = P.apriProgetto(salvato);
check('riapertura senza errori', ap.ok, JSON.stringify(ap.errori));
check('riapertura: dati e provenienza identici', ap.ok && JSON.stringify(ap.progetto.prove[0].dati) === JSON.stringify(pv.dati) && JSON.stringify(ap.progetto.prove[0].soilsite) === JSON.stringify(pv.soilsite));
check('riapertura: stessa firma degli input', ap.ok && P.firmaInput(ap.progetto.prove[0], ap.progetto.scenari[0], L.VERSIONE_MOTORE) === P.firmaInput(pv, sc, L.VERSIONE_MOTORE));
const errAp = (nome, fn, parola) => { const o = JSON.parse(salvato); fn(o); const r = P.apriProgetto(JSON.stringify(o)); check(nome, !r.ok && r.errori.some(x => (x.campo + ' ' + x.motivo).includes(parola)), JSON.stringify(r.errori)); };
errAp('DPEQ senza provenienza', o => { delete o.prove[0].soilsite; }, 'provenienza da SoilSite mancante');
errAp('DPEQ con E_R non valido', o => { o.prove[0].soilsite.ER = 0; }, 'E_R non valido');
errAp('DPEQ senza motivazione di E_R', o => { o.prove[0].soilsite.ERmotivazione = ''; }, 'motivazione');
errAp('DPEQ con convenzione diversa', o => { o.prove[0].soilsite.convenzione = 'C2'; }, 'convenzione');
errAp('DPEQ con letture escluse malformate', o => { o.prove[0].soilsite.escluse = [{ z: 'a' }]; }, 'escluse');
errAp('provenienza SoilSite su una SPT', o => { o.prove[0].tipo = 'SPT'; }, 'ammessa solo per le prove DPEQ');
errAp('DPEQ con Cetin 2018', o => { o.scenari[0].metodo = 'cetin2018Spt'; }, 'non compatibile');
errAp('DPEQ senza dati dello strumento', o => { delete o.prove[0].soilsite.strumento; }, 'strumento DP mancanti');
errAp('DPEQ senza β', o => { o.prove[0].soilsite.beta = null; }, 'β mancante');
errAp('DPEQ con N grezzo non allineato', o => { o.prove[0].soilsite.nGrezzo.pop(); }, 'numero di valori diverso dalle letture');
errAp('DPEQ con colonna FC', o => { o.prove[0].colonne.push('FC'); o.prove[0].dati.forEach(r => r.push(10)); }, 'colonna non ammessa');
errAp('N60,E modificato a mano (audit finale, voce 6)', o => { o.prove[0].dati[3][1] += 0.5; }, 'N60,E non coerente con β, N grezzo ed E_R');
errAp('E_R modificato a mano', o => { o.prove[0].soilsite.ER = 70; }, 'N60,E non coerente');
errAp('formato 6', o => { o.versioneFormato = 6; }, 'aggiorna l\'app');
const f3 = JSON.parse(salvato); f3.versioneFormato = 3; f3.prove = []; f3.scenari = [];
check('file di formato 3 senza DPEQ ancora leggibile', P.apriProgetto(JSON.stringify(f3)).ok);
const pv2 = P.copia(pv); pv2.soilsite.ER = 80;
check('la provenienza entra nella firma degli input', P.firmaInput(pv2, sc, L.VERSIONE_MOTORE) !== P.firmaInput(pv, sc, L.VERSIONE_MOTORE));
const pv3 = P.copia(pv); pv3.soilsite.file = 'altro-nome.json'; pv3.soilsite.importatoIl = '2027-01-10';
check('nome del file e data dell\'importazione fuori dalla firma (voce 11)', P.firmaInput(pv3, sc, L.VERSIONE_MOTORE) === P.firmaInput(pv, sc, L.VERSIONE_MOTORE));

// ---------------------------------------------------------------------------
console.log('5. Calcolo: B&I 2014 con N60 = N60,E');
check('versione del motore 0.6.0', L.VERSIONE_MOTORE === '0.6.0');
const r = F.calcolaScenario(pv, sc, L, { adesso: '2026-12-15T10:00:00.000Z' });
check('calcolo eseguito', r.stato === 'calcolato', r.stato + ' ' + JSON.stringify(r.errori));
const calcolate = r.righe.filter(x => x.stato === 'calcolato');
check('punti calcolati sotto falda', calcolate.length >= 20, calcolate.length);
check('N60 = N60,E, CE/CB/CR/CS e lunghezza aste null', calcolate.every(x => x.valori.N60 === x.ingresso.N && x.valori.CR === null && x.valori.lunghezzaAste === null));
check('FS uguale al motore con ingressoN60', calcolate.every(x => {
  const m = L.bi2014Spt({ z: x.z, N: x.ingresso.N, FC: x.FC, sv: x.tensioni.sv, sve: x.tensioni.sve }, { amax: 0.25, Mw: 6.2 }, { ingressoN60: true });
  return m.stato === 'calcolato' && m.FS === x.valori.FS && m.CE === null && m.CB === null && m.CS === null;
}));
check('avviso N60_DA_DP_CONVERTITA su ogni punto calcolato', calcolate.every(x => x.avvisi.some(a => a.codice === 'N60_DA_DP_CONVERTITA' && a.tipo === 'assunzione')));
check('punti sopra falda non applicabili', r.righe.filter(x => x.z <= 2).every(x => x.stato === 'non_applicabile'));
check('avviso della conversione su ogni punto, anche sopra falda (voce 4)', r.righe.every(x => x.avvisi.some(a => a.codice === 'N60_DA_DP_CONVERTITA')));
// voce 2: z = 6,0 m (tratto 5,8–6,0) appartiene allo strato 1,2–6 (FC 25), z = 1,2 m allo strato 0–1,2
const r60 = r.righe.find(x => x.z === 6), r62 = r.righe.find(x => x.z === 6.2);
check('confine di strato (da, a]: z = 6,0 m prende FC dello strato sopra', r60.FC === 25 && r62.FC === 5, [r60.FC, r62.FC]);
check('confine di strato per SPT: stessa regola', F.stratoA(sc.strati, 6, 'SPT').FC === 25 && F.stratoA(sc.strati, 6, 'CPTU').FC === 5 && F.stratoA(sc.strati, 0, 'SPT').FC === 20 && F.stratoA(sc.strati, 8, 'SPT').FC === 5 && F.stratoA(sc.strati, 8.01, 'SPT') === null);
// voce 1: oltre (N1)60cs = 37 «non valutato», non «non liquefacibile»; in IL solo nel massimo
const nv = r.righe.filter(x => x.codice === 'OLTRE_CAMPO_DP_CONVERTITA');
check('punti oltre il campo: codice proprio della DPEQ, mai «addensato»', nv.length > 0 && !r.righe.some(x => x.codice === 'OLTRE_CAMPO_ADDENSAMENTO'), nv.length);
check('motivo: non è un giudizio di sicurezza', nv.every(x => /non si dichiara «non liquefacibile»/.test(x.motivo) && /non un giudizio di sicurezza/.test(x.motivo)));
check('IL: nessuno spessore «addensato», punti nell\'ignoto', r.indiceIL.spessori.addensato === 0 && r.indiceIL.spessori.ignoto > 0);
const sens = r.indiceIL.sensibilitaDpeq;
const pIL = F.puntiPerIL(r.righe.map(x => x.codice === 'OLTRE_CAMPO_DP_CONVERTITA' ? { ...x, stato: 'calcolato', valori: { FS: 0 } } : x), sc.strati, 'DPEQ');
const IND = require('../motore/indici.js');
const altIL = IND.indiceIL(pIL, sc.zFalda, {});
check('sensibilità: ΔIL = IL_min con F = 1 − IL_min', sens && sens.n === nv.length && Math.abs(sens.deltaIL - (altIL.ILmin - r.indiceIL.ILmin)) < 1e-12 && sens.deltaIL > 0, JSON.stringify(sens));
check('sensibilità: ΔIL compreso in IL_max', r.indiceIL.ILmax - r.indiceIL.ILmin >= sens.deltaIL - 1e-9);
check('assunzioni IL: nota di sensibilità e limiti di strato della DP', r.indiceIL.assunzioni.some(a => a.codice === 'IL_DPEQ_NON_VALUTATI' && /IL cambierebbe di \+\d+,\d/.test(a.descrizione) && /Non è una riclassificazione/.test(a.descrizione)) &&
  r.indiceIL.assunzioni.some(a => a.codice === 'IL_LIMITE_STRATO' && /^Prova DP convertita/.test(a.descrizione)));
check('FC da stratigrafia con la virgola decimale', r.riepilogo.assunzioni.some(a => a.descrizione === 'FC = 20 % assegnato dallo strato 0–1,2 m.'));
const rSpt = (() => { const ps = P.nuovaProva('SPT', 'SPT di controllo'); ps.dati = [[3, 10], [6, 12]]; const ss = P.copia(sc); ss.provaId = ps.id; return F.calcolaScenario(ps, ss, L, { adesso: '2026-12-15T10:00:00.000Z' }); })();
check('assunzione IL della SPT: quota di fine prova con esempio (audit finale, voce 2)', rSpt.indiceIL.assunzioni.some(a => a.codice === 'IL_LIMITE_STRATO' && /quota di fine prova/.test(a.descrizione) && /SPT 6,00–6,45 m» → z = 6,45 m/.test(a.descrizione)));
check('FC da stratigrafia: una voce per strato (voce 6)', r.riepilogo.assunzioni.filter(a => a.codice === 'FC_DA_STRATIGRAFIA').length === 3, JSON.stringify(r.riepilogo.assunzioni.filter(a => a.codice === 'FC_DA_STRATIGRAFIA').map(a => a.descrizione + ' ' + a.n)));
check('PL assente (null)', calcolate.every(x => x.valori.PL === undefined || x.valori.PL === null));
check('IL calcolato con i limiti degli strati', r.indiceIL && r.indiceIL.stato === 'calcolato');
check('assunzione di profilo per la DP convertita', r.riepilogo.assunzioni.concat(r.riepilogo.assunzioniProfilo || []).some(a => /DP convertita/.test(a.descrizione)) || JSON.stringify(r.riepilogo).includes('Prova DP convertita'));
// stessa N60 con una SPT: identico FS se CE·CB·CR·CS = 1 (CR = 1 con aste ≥ 10 m)
const x0 = calcolate[calcolate.length - 1];
const spt = L.bi2014Spt({ z: x0.z, N: x0.ingresso.N, FC: x0.FC, sv: x0.tensioni.sv, sve: x0.tensioni.sve }, { amax: 0.25, Mw: 6.2 }, { CE: 1, CB: 1, CS: 1, sporgenza: 20 });
check('stesse formule della SPT (CR = 1)', Math.abs(spt.FS - x0.valori.FS) < 1e-15 && spt.N160cs === x0.valori.N160cs);
const scNoFC = P.copia(sc); scNoFC.strati.forEach(x => { x.FC = null; });
const rNoFC = F.calcolaScenario(pv, scNoFC, L, { adesso: '2026-12-15T10:00:00.000Z' });
check('FC obbligatorio: FC_MANCANTE sotto falda', rNoFC.righe.filter(x => x.z > 2).every(x => x.codice === 'FC_MANCANTE'));
const scCetin = P.copia(sc); scCetin.metodo = 'cetin2018Spt';
const rC = F.calcolaScenario(pv, scCetin, L, { adesso: '2026-12-15T10:00:00.000Z' });
check('Cetin 2018 rifiutato con DPEQ', rC.stato !== 'calcolato' || rC.righe.every(x => x.stato !== 'calcolato'));
const vNonVal = L.bi2014Spt({ z: 5, N: 10, FC: 10, sv: 90, sve: 60 }, { amax: 0.2, Mw: 6.5 }, { ingressoN60: 'si' });
check('ingressoN60 diverso da true: si leggono i coefficienti (CE mancante → non valido)', vNonVal.stato === 'input_non_valido');

// ---------------------------------------------------------------------------
console.log('6. Criterio 3 e CSV');
const v3 = X.valutaEsclusione ? X.valutaEsclusione(L, pv, sc, r) : null;
const testoC3 = JSON.stringify(v3);
check('criterio 3 non applicabile alla DP convertita', v3 !== null && testoC3.includes('criterio 3 non applicabile alla prova DP convertita'), testoC3 && testoC3.slice(0, 300));
const csv = XE.csvRisultati(pr, pv, sc, r);
check('CSV: riga della prova DP convertita', csv.includes('# Prova DP convertita da SoilSite (bozza); colonna N = N60,E') && csv.includes('convenzione C1') && csv.includes('non una SPT misurata'));
const csvRighe = csv.split('\r\n');
check('CSV: la riga sta nell\'intestazione, prima della tabella', csvRighe.findIndex(l => l.includes('# Prova DP convertita')) < csvRighe.findIndex(l => l.includes('# Dati della prova convertiti')));
check('CSV: intestazione della colonna N60,E', csvRighe.some(l => l.startsWith('z [m];N60,E (da SoilSite, bozza) [colpi/30 cm];')));

console.log('Risultato: ' + ok + ' controlli superati, ' + ko + ' non superati.');
process.exit(ko ? 1 : 0);
