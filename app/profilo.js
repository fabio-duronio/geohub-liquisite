/*
 * GeoHub-LiquiSite — elaborazione del profilo
 * Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
 *
 * Collega i dati della prova, le tensioni e le funzioni puntuali del motore. Nessuna formula
 * di liquefazione qui: ogni valore numerico viene dal motore (motore/liquisite.js).
 *
 * Gestione esplicita:
 *  - tratti sopra falda: il motore restituisce 'non_applicabile' (NON_SATURO);
 *  - dati mancanti: riga 'dati_insufficienti' (DATO_MANCANTE), il motore non viene chiamato;
 *  - profondità non coperte dalla stratigrafia: riga 'dati_insufficienti' (FUORI_STRATIGRAFIA);
 *  - profondità non indagate: non esistono righe; il riepilogo dichiara l'estensione indagata
 *    e quella analizzata, e i grafici non uniscono i punti attraverso i vuoti;
 *  - SPT: punti discreti, nessun profilo continuo (assunzione dichiarata).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./progetto.js'), require('../motore/indici.js'), require('../motore/cedimenti.js'), require('./esclusione.js'));
  else root.LiquiProfilo = factory(root.LiquiProgetto, root.LiquiIndici, root.LiquiCedimenti, root.LiquiEsclusione);
})(typeof self !== 'undefined' ? self : this, function (P, IND, CED, EX) {
  'use strict';

  /** Codice del motore per i punti oltre il campo della correlazione per addensamento (audit B1). */
  const ADDENSATO = 'OLTRE_CAMPO_ADDENSAMENTO';
  /**
   * DPEQ (v1.2, decisione di Fabio del 15/12/2026, audit voce 1): oltre (N1)60cs = 37 il punto della prova DP convertita
   * non si dichiara «non liquefacibile» ma «non valutato». È una scelta di rappresentazione legata alla conversione DP,
   * non una riclassificazione: in IL conta 0 nel minimo e come liquefacibile (F = 1) nel massimo (categoria «ignoto»).
   */
  const ADDENSATO_DPEQ = 'OLTRE_CAMPO_DP_CONVERTITA';
  const MOTIVO_ADDENSATO_DPEQ = '(N1)60cs oltre 37, campo della correlazione di Boulanger & Idriss (2014): punto non valutato. ' +
    'Con la prova DP convertita non si dichiara «non liquefacibile»: è una scelta di rappresentazione legata alla conversione, non un giudizio di sicurezza. ' +
    'In IL conta 0 nel valore minimo e come liquefacibile (F = 1) nel valore massimo.';

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

  // ---------------------------------------------------------------------------
  // Grandezze mostrate in tabelle, grafici ed esportazioni (unica definizione)
  // ---------------------------------------------------------------------------
  const G = {
    z: { etichetta: 'z', unita: 'm', cifre: 2 },
    qc: { etichetta: 'qc', unita: 'MPa', cifre: 2 },
    fs: { etichetta: 'fs', unita: 'kPa', cifre: 1 },
    u2: { etichetta: 'u2', unita: 'kPa', cifre: 1 },
    N: { etichetta: 'N SPT', unita: 'colpi/30 cm', cifre: 0 },
    Vs: { etichetta: 'Vs', unita: 'm/s', cifre: 0 },
    FC: { etichetta: 'FC', unita: '%', cifre: 1 },
    sv: { etichetta: 'σv', unita: 'kPa', cifre: 1 },
    u: { etichetta: 'u0', unita: 'kPa', cifre: 1 },
    sve: { etichetta: 'σ\'v', unita: 'kPa', cifre: 1 },
    qt: { etichetta: 'qt', unita: 'kPa', cifre: 0 },
    Q: { etichetta: 'Q', unita: '–', cifre: 1 },
    F: { etichetta: 'F', unita: '%', cifre: 2 },
    epsV: { etichetta: 'εv post-liquefazione', unita: '%', cifre: 3 },
    n: { etichetta: 'n', unita: '–', cifre: 2 },
    Ic: { etichetta: 'Ic', unita: '–', cifre: 2 },
    CN: { etichetta: 'CN', unita: '–', cifre: 3 },
    qc1N: { etichetta: 'qc1N', unita: '–', cifre: 1 },
    dqc1N: { etichetta: 'Δqc1N', unita: '–', cifre: 1 },
    qc1Ncs: { etichetta: 'qc1Ncs', unita: '–', cifre: 1 },
    qc1NcsMecc: { etichetta: 'qc1Ncs misurato', unita: '–', cifre: 1 },
    IcCorretto: { etichetta: 'Ic corretto', unita: '–', cifre: 2 },
    FSmeno1s: { etichetta: 'FS −1σ', unita: '–', cifre: 2 },
    FSpiu1s: { etichetta: 'FS +1σ', unita: '–', cifre: 2 },
    lunghezzaAste: { etichetta: 'aste', unita: 'm', cifre: 2 },
    CR: { etichetta: 'CR', unita: '–', cifre: 3 },
    CS: { etichetta: 'CS', unita: '–', cifre: 3 },
    N60: { etichetta: 'N60', unita: '–', cifre: 1 },
    N160: { etichetta: '(N1)60', unita: '–', cifre: 1 },
    dN160: { etichetta: 'Δ(N1)60', unita: '–', cifre: 2 },
    N160cs: { etichetta: '(N1)60cs', unita: '–', cifre: 1 },
    FCusato: { etichetta: 'FC usato', unita: '%', cifre: 1 },
    CVs: { etichetta: 'CVs', unita: '–', cifre: 3 },
    Vs1: { etichetta: 'Vs1', unita: 'm/s', cifre: 1 },
    rd: { etichetta: 'rd', unita: '–', cifre: 3 },
    Csigma: { etichetta: 'Cσ', unita: '–', cifre: 3 },
    Ksigma: { etichetta: 'Kσ', unita: '–', cifre: 3 },
    KMw: { etichetta: 'KMw', unita: '–', cifre: 3 },
    MSFmax: { etichetta: 'MSFmax', unita: '–', cifre: 3 },
    MSF: { etichetta: 'MSF', unita: '–', cifre: 3 },
    DWF: { etichetta: 'DWF', unita: '–', cifre: 3 },
    CSR75: { etichetta: 'CSR M7,5 σ\'1atm', unita: '–', cifre: 3 },
    CSRrif: { etichetta: 'CSR rif.', unita: '–', cifre: 3 },
    CRR75: { etichetta: 'CRR M7,5 σ\'1atm', unita: '–', cifre: 3 },
    CSR: { etichetta: 'CSR (sito)', unita: '–', cifre: 3 },
    CRR: { etichetta: 'CRR (sito)', unita: '–', cifre: 3 },
    CRR15: { etichetta: 'CRR PL15% (sito)', unita: '–', cifre: 3 },
    FS: { etichetta: 'FS', unita: '–', cifre: 2 },
    PL: { etichetta: 'PL', unita: '–', cifre: 3 }
  };

  /** Grandezze per metodo: intermedie e finali. CSR e CRR sono entrambe a condizioni di sito. */
  const METODI = {
    bi2014Cpt: {
      intermedie: ['qt', 'Q', 'F', 'n', 'Ic', 'FCusato', 'CN', 'qc1N', 'dqc1N', 'qc1Ncs', 'rd', 'Csigma', 'Ksigma', 'MSFmax', 'MSF', 'CSR75', 'CRR75'],
      finali: ['CSR', 'CRR', 'FS', 'PL'],
      notaPL: 'PL condizionata di Boulanger & Idriss (2014, Eq. 5.26): FS = 1 corrisponde a PL ≈ 16 %.',
      notaFS: 'FS = CRR/CSR a condizioni di sito (Boulanger & Idriss 2014).',
      extraCptm: ['qc1NcsMecc', 'IcCorretto'],
      bandaCptm: ['FSmeno1s', 'FSpiu1s'],
      continuo: true
    },
    bi2014Spt: {
      intermedie: ['lunghezzaAste', 'CR', 'N60', 'CN', 'N160', 'dN160', 'N160cs', 'rd', 'Csigma', 'Ksigma', 'MSFmax', 'MSF', 'CSR75', 'CRR75'],
      finali: ['CSR', 'CRR', 'FS'],
      notaPL: 'PL non calcolata: la relazione probabilistica da SPT degli stessi autori non è inclusa.',
      notaFS: 'FS = CRR/CSR a condizioni di sito (Boulanger & Idriss 2014).',
      continuo: false
    },
    cetin2018Spt: {
      intermedie: ['lunghezzaAste', 'CR', 'CN', 'CS', 'N160', 'dN160', 'N160cs', 'FCusato', 'rd', 'Ksigma', 'KMw', 'CSRrif'],
      finali: ['CSR', 'CRR', 'FS', 'PL'],
      notaPL: 'PL di Cetin et al. (2018): FS = 1 corrisponde a PL = 50 %.',
      notaFS: 'FS = CRR(PL 50 %)/CSR (Cetin et al. 2018).',
      continuo: false
    },
    kayen2013Vs: {
      intermedie: ['CVs', 'Vs1', 'FCusato', 'rd', 'DWF'],
      finali: ['CSR', 'CRR15', 'FS', 'PL'],
      notaPL: 'PL di Kayen et al. (2013), Eq. 13.',
      notaFS: 'FS = CRR(PL 15 %)/CSR (Kayen et al. 2013, Eq. 16): metodo di solo confronto.',
      continuo: true
    }
  };

  /** Colonne dei dati originali necessarie al metodo (oltre a z). */
  function campiRichiesti(tipo) {
    if (tipo === 'CPTE' || tipo === 'CPTM') return ['qc', 'fs'];
    if (tipo === 'CPTU') return ['qc', 'fs', 'u2'];
    if (tipo === 'SPT' || tipo === 'DPEQ') return ['N'];
    return ['Vs'];
  }

  /**
   * Appartenenza di una profondità a uno strato.
   * Prove a conteggio su un tratto (SPT e DPEQ, dalla 1.2): la z è il fondo del tratto contato [z − Δ, z], quindi lo
   * strato è quello che contiene il tratto: intervallo (da, a]; il tetto del primo strato (z = da) resta del primo strato.
   * Altre prove (CPT, Vs): intervallo [da, a), con il letto dell'ultimo strato assegnato all'ultimo strato.
   */
  const TIPI_A_TRATTO = Object.freeze(['SPT', 'DPEQ']);
  const TESTO_LIMITE_STRATO = Object.freeze({
    SPT: 'Prova SPT: la profondità z è la quota di fine prova, cioè il fondo dei 30 cm contati (esempio: certificato «SPT 6,00–6,45 m» → z = 6,45 m; non la quota di inizio 6,00 m). ' +
      'La prova appartiene allo strato che contiene il tratto contato, intervallo (da, a], e rappresenta solo quello strato, senza estensione automatica ad altri strati (scelta di GeoHub); ' +
      'le prove dello stesso strato si dividono lo strato a metà distanza. Se z è la quota di inizio prova, una prova vicina a un confine può essere attribuita allo strato sbagliato.',
    DPEQ: 'Prova DP convertita: ogni lettura rappresenta il tratto fino a metà distanza dalle letture adiacenti, solo entro lo strato che la contiene (intervallo (da, a]: la z è il fondo del tratto contato), senza estensione automatica ad altri strati.'
  });
  const aTratto = (tipo) => TIPI_A_TRATTO.includes(tipo);
  function contieneZ(s, z, tipo, primo, ultimo) {
    if (aTratto(tipo)) return (z > s.da || (primo && z === s.da)) && z <= s.a;
    return z >= s.da && (z < s.a || (ultimo && z === s.a));
  }
  function stratoA(strati, z, tipo) {
    const ord = strati.slice().sort((a, b) => a.da - b.da);
    for (let i = 0; i < ord.length; i++) if (contieneZ(ord[i], z, tipo, i === 0, i === ord.length - 1)) return ord[i];
    return null;
  }

  // ---------------------------------------------------------------------------
  // Fattore di sicurezza di riferimento e controlli dello scenario
  // ---------------------------------------------------------------------------
  /**
   * FS di riferimento dello scenario: { valido, valore, predefinito, motivo }.
   * Solo il dato assente (campo vuoto o progetto precedente senza il campo) assume il valore predefinito;
   * un valore esplicito non valido resta un errore e non viene sostituito.
   */
  function statoFsRiferimento(scenario) {
    const v = scenario && scenario.opzioni ? scenario.opzioni.FSrif : undefined;
    if (v === undefined || v === null) return { valido: true, valore: P.FS_RIFERIMENTO, predefinito: true, motivo: '' };
    if (isNum(v) && v >= 1 && v <= 3) return { valido: true, valore: v, predefinito: false, motivo: '' };
    return { valido: false, valore: null, predefinito: false,
      motivo: 'FS di riferimento non valido (' + (isNum(v) ? String(v).replace('.', ',') : 'valore non numerico') + '): inserire un valore tra 1 e 3, oppure lasciare il campo vuoto per adottare 1,25. Stampa ed esportazione sono bloccate fino alla correzione.' };
  }

  /** Valore del FS di riferimento, oppure null se il valore inserito non è valido. */
  function fsRiferimento(scenario) {
    const s = statoFsRiferimento(scenario);
    return s.valido ? s.valore : null;
  }

  /** Criterio di verifica e scelta del coefficiente di sicurezza: testo riportato in app, stampa e CSV. */
  function criterioFS(scenario) {
    const st = statoFsRiferimento(scenario);
    if (!st.valido) return st.motivo;
    const v = st.valore;
    return 'Le NTC 2018 (§ 7.11.3.4) non stabiliscono un valore numerico minimo del coefficiente di sicurezza nei confronti della liquefazione; ' +
      'la Circolare 21/01/2019 n. 7 (§ C7.11.3.4) demanda al progettista la valutazione e la motivazione dell\'adeguatezza del margine di sicurezza adottato. ' +
      'Come riferimento tecnico si considera l\'Eurocodice 8, Parte 5 (EN 1998-5, § 4.1.4), che raccomanda FS = 1,25, come illustrato anche nella pubblicazione JRC ' +
      '«Eurocode 8: Seismic Design of Buildings – Worked Examples» (2012, § 4.5). ' +
      (v === P.FS_RIFERIMENTO ? 'Il valore 1,25, riferito al rapporto CRR/CSR, è assunto quale riferimento' : 'In questo scenario il progettista ha adottato FS di riferimento = ' + String(v).replace('.', ',') + ', riferito al rapporto CRR/CSR') +
      ', ferma restando la responsabilità del progettista di verificarne l\'adeguatezza in relazione alle caratteristiche geotecniche del deposito e all\'azione sismica di progetto. ' +
      'FS = 1 resta l\'uguaglianza tra domanda e resistenza del modello.';
  }

  /** Controlli dello scenario prima del calcolo: elenco degli errori (vuoto se valido). */
  function controllaScenario(prova, scenario, L) {
    const errori = [];
    const err = (campo, codice, motivo) => errori.push({ campo, codice, motivo });
    if (!prova) { err('prova', 'MANCANTE', 'nessuna prova associata allo scenario'); return errori; }
    if (!P.METODI_PER_TIPO[prova.tipo].includes(scenario.metodo)) err('metodo', 'NON_COMPATIBILE', 'metodo non compatibile con la prova ' + prova.tipo);
    if (!isNum(scenario.Mw)) err('Mw', 'MANCANTE', 'magnitudo momento Mw mancante');
    if (!isNum(scenario.amax)) err('amax', 'MANCANTE', 'accelerazione massima in superficie mancante');
    if (!isNum(scenario.zFalda)) err('zFalda', 'MANCANTE', 'profondità della falda mancante');
    if (!Array.isArray(scenario.strati) || scenario.strati.length === 0) err('strati', 'MANCANTE', 'stratigrafia mancante');
    else if (isNum(scenario.zFalda)) {
      const zMax = Math.max(...scenario.strati.map(s => isNum(s.a) ? s.a : 0));
      const t = L.tensioni(scenario.strati, scenario.zFalda, zMax);
      if (t.stato !== L.STATI.CALCOLATO) for (const e of t.errori) err(e.campo, e.codice, e.motivo);
    }
    for (const [i, s] of (scenario.strati || []).entries()) {
      if (s.FC !== null && s.FC !== undefined && !(isNum(s.FC) && s.FC >= 0 && s.FC <= 100)) err('strati[' + i + '].FC', 'FUORI_DOMINIO', 'FC tra 0 e 100 %');
      // Congruenza dei pesi di volume (audit B5). Con γsat > γw in ogni strato σ'v cresce sotto la falda
      // e resta positiva a ogni profondità, non solo a quella massima: non serve un controllo per interfaccia.
      if (!(isNum(s.gamma) && isNum(s.gammaSat))) continue;
      const tratto = 'strato ' + numeroIt(s.da) + '–' + numeroIt(s.a) + ' m';
      if (s.gammaSat < s.gamma) err('strati[' + i + '].gammaSat', 'GSAT_MINORE_GAMMA', tratto + ': γsat (' + numeroIt(s.gammaSat) + ') minore di γ (' + numeroIt(s.gamma) + '): il peso di volume saturo non può essere minore di quello naturale');
      if (s.gammaSat <= L.GAMMA_W) err('strati[' + i + '].gammaSat', 'GSAT_NON_SUPERA_GAMMA_W', tratto + ': γsat = ' + numeroIt(s.gammaSat) + ' kN/m³ non supera il peso di volume dell\'acqua (' + numeroIt(L.GAMMA_W) + ' kN/m³): tensione efficace non crescente sotto falda; controllare l\'unità (kN/m³)');
    }
    if ((scenario.metodo === 'cetin2018Spt' || scenario.metodo === 'kayen2013Vs') && !isNum(scenario.opzioni && scenario.opzioni.Vs12)) {
      err('opzioni.Vs12', 'MANCANTE', 'V*s,12 (Vs media nei primi 12 m) richiesta dal metodo');
    }
    const fsRif = scenario.opzioni && scenario.opzioni.FSrif;
    if (fsRif !== undefined && fsRif !== null && !(isNum(fsRif) && fsRif >= 1 && fsRif <= 3)) err('opzioni.FSrif', 'FUORI_DOMINIO', 'FS di riferimento non valido: inserire un valore tra 1 e 3, oppure lasciare il campo vuoto per adottare 1,25');
    if (prova.dati.length === 0) err('prova.dati', 'MANCANTE', 'la prova non contiene dati');
    return errori;
  }

  /**
   * Soglie di plausibilità dei dati dello scenario (audit B5): scelte operative di LiquiSite per
   * riconoscere errori di unità, non limiti normativi né delle fonti. Producono solo avvisi.
   *  - γ e γsat fuori da 11–27 kN/m³: tipico di g/cm³ o t/m³ (circa 1,5–2,2) o di kg/m³ (circa 1500–2200);
   *  - amax oltre 1 g: tipico di m/s² (circa 9,81 volte il valore in g) o di cm/s² (gal).
   */
  const PLAUSIBILITA_SCENARIO = Object.freeze({ gamma: Object.freeze([11, 27]), amaxMax: 1.0 });

  const numeroIt = (v) => String(v).replace('.', ',');

  /** Avvisi non bloccanti sui dati dello scenario: [{ campo, codice, messaggio }]. */
  function avvisiScenario(scenario) {
    const avvisi = [];
    const [gMin, gMax] = PLAUSIBILITA_SCENARIO.gamma;
    for (const [i, s] of ((scenario && scenario.strati) || []).entries()) {
      for (const [k, nome] of [['gamma', 'γ'], ['gammaSat', 'γsat']]) {
        if (isNum(s[k]) && (s[k] < gMin || s[k] > gMax)) avvisi.push({ campo: 'strati[' + i + '].' + k, codice: 'PESO_DI_VOLUME_INSOLITO',
          messaggio: 'Strato ' + numeroIt(s.da) + '–' + numeroIt(s.a) + ' m: ' + nome + ' = ' + numeroIt(s[k]) + ' kN/m³, fuori da ' + gMin + '–' + gMax + ' kN/m³. Controllare l\'unità: i pesi di volume vanno in kN/m³ (1,85 g/cm³ ≈ 18,1 kN/m³).' });
      }
    }
    if (scenario && isNum(scenario.amax) && scenario.amax > PLAUSIBILITA_SCENARIO.amaxMax) avvisi.push({ campo: 'amax', codice: 'AMAX_INSOLITA',
      messaggio: 'amax = ' + numeroIt(scenario.amax) + ' g, oltre ' + numeroIt(PLAUSIBILITA_SCENARIO.amaxMax) + ' g. Controllare l\'unità: amax va in g (2,45 m/s² ≈ 0,25 g).' });
    return avvisi;
  }

  // ---------------------------------------------------------------------------
  // Calcolo del profilo
  // ---------------------------------------------------------------------------

  /**
   * Calcola tutte le righe della prova con lo scenario. L: motore LiquiSite.
   * Risultato: { stato, errori?, versioneMotore, firma, calcolatoIl, configurazione, righe, riepilogo }
   */
  function calcolaScenario(prova, scenario, L, opz = {}) {
    const base = {
      scenarioId: scenario.id, provaId: prova ? prova.id : null, metodo: scenario.metodo,
      versioneMotore: L.VERSIONE_MOTORE, firma: prova ? P.firmaInput(prova, scenario, L.VERSIONE_MOTORE) : null,
      calcolatoIl: opz.adesso || new Date().toISOString(),
      avvisiScenario: avvisiScenario(scenario),
      configurazione: prova ? { prova: { id: prova.id, nome: prova.nome, tipo: prova.tipo, unita: P.copia(prova.unita), parametri: P.copia(prova.parametri) },
        scenario: P.copia(scenario) } : null
    };
    const errori = controllaScenario(prova, scenario, L);
    if (errori.length) return { ...base, stato: 'input_non_valido', errori, righe: [], riepilogo: null };

    const dati = P.datiInterni(prova);
    const richiesti = campiRichiesti(prova.tipo);
    const par = prova.parametri || {};
    const sisma = { amax: scenario.amax, Mw: scenario.Mw };
    const righe = dati.map((d) => calcolaRiga(d, prova, scenario, L, richiesti, par, sisma));
    // DPEQ (S9, audit voce 4): l'avviso della conversione su ogni punto, anche sopra falda o non calcolato
    if (prova.tipo === 'DPEQ') for (const r of righe) if (!r.avvisi.some(a => a.codice === 'N60_DA_DP_CONVERTITA')) r.avvisi.push({ codice: 'N60_DA_DP_CONVERTITA', tipo: 'assunzione', messaggio: L.AVVISO_N60_DP_CONVERTITA });
    // D3: strati esclusi motivatamente (convenzione applicativa di GeoHub): F = 0 dichiarato, εv = 0, spessore a parte
    const escl = EX ? EX.stratiEsclusi(L, scenario) : { esclusi: [], nonAttive: [] };
    const oplEsc = escl.esclusi.length ? { esclusi: escl.esclusi } : {};
    const indiceIL = IND ? IND.indiceIL(puntiPerIL(righe, aTratto(prova.tipo) ? scenario.strati : null, prova.tipo), scenario.zFalda, oplEsc) : null;
    // Testo proprio dell'assunzione sui limiti di strato per DPEQ e SPT (audit 1.2, voce 4; audit finale, voce 2); il modulo IL resta invariato
    if (indiceIL && indiceIL.stato === 'calcolato' && aTratto(prova.tipo))
      for (const a of indiceIL.assunzioni) if (a.codice === 'IL_LIMITE_STRATO') a.descrizione = TESTO_LIMITE_STRATO[prova.tipo];
    // DPEQ, audit voce 1: nota di sensibilità sui punti oltre il campo, non valutati (contano solo in IL_max)
    if (indiceIL && indiceIL.stato === 'calcolato' && prova.tipo === 'DPEQ') {
      const nv = righe.filter(r => r.codice === ADDENSATO_DPEQ);
      if (nv.length) {
        const varianti = righe.map(r => r.codice === ADDENSATO_DPEQ ? { ...r, stato: 'calcolato', valori: { FS: 0 } } : r);
        const alt = IND.indiceIL(puntiPerIL(varianti, scenario.strati, prova.tipo), scenario.zFalda, oplEsc);
        if (alt.stato === 'calcolato') {
          const s = { n: nv.length, spessore: alt.spessori.FS - indiceIL.spessori.FS, deltaIL: alt.ILmin - indiceIL.ILmin };
          indiceIL.sensibilitaDpeq = s;
          indiceIL.assunzioni.push({ codice: 'IL_DPEQ_NON_VALUTATI', descrizione: testoSensibilitaDpeq(s) });
        }
      }
    }
    // cedimento post-sismico: metodo da CPT (Zhang et al. 2002), solo con il metodo CPT
    let cedimenti = null;
    if (CED && scenario.metodo === 'bi2014Cpt') {
      cedimenti = CED.cedimento(puntiPerCedimenti(righe), scenario.zFalda, oplEsc);
      if (cedimenti.stato === 'calcolato') {
        const perZ = new Map();
        for (const t of cedimenti.tratti) if (t.categoria === 'FS') perZ.set(t.zPunto, t.epsMin);
        for (const r of righe) if (perZ.has(r.z) && r.stato === 'calcolato' && r.valori) r.valori.epsV = perZ.get(r.z);
      }
    }
    // avvisi non bloccanti: richiesta incompleta (strato incluso) e FS < 1 in strato escluso
    const avvEsc = escl.nonAttive.map(n => ({ codice: 'ESCLUSIONE_STRATO_NON_APPLICATA', messaggio: 'Strato ' + numeroIt(n.da) + '–' + numeroIt(n.a) + ' m: esclusione motivata non applicata (' + n.motivo + '); lo strato resta incluso nel calcolo.' }));
    for (const e of escl.esclusi) {
      const n = righe.filter(r => r.stato === 'calcolato' && r.valori && isNum(r.valori.FS) && r.valori.FS < 1 && contieneZ(e, r.z, prova.tipo, false, false)).length;
      if (n) avvEsc.push({ codice: 'ESCLUSO_CON_FS_MINORE_DI_1', messaggio: 'Strato ' + numeroIt(e.da) + '–' + numeroIt(e.a) + ' m escluso motivatamente, ma ' + n + ' punti hanno FS < 1: i metodi sono tarati su terreni granulari; il FS è mostrato come «non considerato» e non entra in IL né nel cedimento.' });
    }
    return { ...base, stato: 'calcolato', righe, riepilogo: riepiloga(righe, prova, scenario), indiceIL, cedimenti,
      esclusioneStrati: escl, avvisiEsclusione: avvEsc };
  }

  /**
   * Categorie dei punti per l'indice IL (motore/indici.js):
   *  calcolato con FS → 'FS'; sopra falda (NON_SATURO) → 'sopraFalda';
   *  Ic oltre soglia → 'argilloso'; oltre il campo per addensamento → 'addensato'; tutto il resto (dati mancanti, non validi, fuori
   *  stratigrafia, non convergenti, oltre il limite dell'app) → 'ignoto'.
   * Le righe senza profondità valida non entrano.
   * strati (solo prove SPT): ogni punto porta i limiti dello strato che lo contiene e non ne esce
   * (decisione del 21/11/2026: rappresentatività limitata allo strato, nessuna estensione automatica).
   */
  /** Testo della nota di sensibilità (DPEQ, audit voce 1). */
  function testoSensibilitaDpeq(s) {
    const n = (v, c) => v.toFixed(c).replace('.', ',');
    return 'Prova DP convertita: ' + s.n + ' punti oltre il campo della correlazione ((N1)60cs > 37), ' + n(s.spessore, 2) + ' m, non valutati: ' +
      'contano 0 in IL minimo e come liquefacibili (F = 1) in IL massimo. Non è una riclassificazione a «non liquefacibili» ma una scelta di rappresentazione ' +
      'legata alla conversione DP. Sensibilità: se trattati come liquefacibili (F = 1), IL cambierebbe di +' + n(s.deltaIL, 1) + ' rispetto al valore minimo.';
  }

  function puntiPerIL(righe, strati, tipo) {
    const conLimiti = (p) => {
      const s = Array.isArray(strati) ? stratoA(strati, p.z, tipo) : null;
      if (s && isNum(s.da) && isNum(s.a) && s.da < s.a) p.limiti = { da: s.da, a: s.a };
      return p;
    };
    return righe.filter(r => isNum(r.z) && r.z >= 0).map(r => conLimiti(categoriaIL(r)));
  }
  function categoriaIL(r) {
    if (r.stato === 'calcolato' && r.valori && isNum(r.valori.FS) && r.valori.FS >= 0) return { z: r.z, categoria: 'FS', FS: r.valori.FS };
    if (r.stato === 'non_applicabile' && r.codice === 'NON_SATURO') return { z: r.z, categoria: 'sopraFalda' };
    if (r.stato === 'non_applicabile' && r.codice === 'IC_OLTRE_SOGLIA') return { z: r.z, categoria: 'argilloso' };
    if (r.stato === 'non_applicabile' && r.codice === ADDENSATO) return { z: r.z, categoria: 'addensato' };
    return { z: r.z, categoria: 'ignoto' };
  }

  /** Punti per il cedimento: come per IL, con (qc1N)cs dei punti calcolati. */
  function puntiPerCedimenti(righe) {
    return righe.filter(r => isNum(r.z) && r.z >= 0).map(r => {
      const p = puntiPerIL([r])[0];
      if (p.categoria === 'FS') {
        if (r.valori && isNum(r.valori.qc1Ncs) && r.valori.qc1Ncs > 0) p.qc1Ncs = r.valori.qc1Ncs;
        else return { z: r.z, categoria: 'ignoto' };
      }
      return p;
    });
  }

  function calcolaRiga(d, prova, scenario, L, richiesti, par, sisma) {
    const riga = { indice: d.indice, z: d.z, ingresso: d, tensioni: null, FC: null, origineFC: null, avvisi: [], assunzioni: [] };
    if (!isNum(d.z) || d.z < 0) return { ...riga, stato: 'input_non_valido', codice: 'Z_NON_VALIDA', motivo: 'profondità mancante o non valida' };
    const mancanti = richiesti.filter(c => d[c] === null);
    if (mancanti.length) return { ...riga, stato: 'dati_insufficienti', codice: 'DATO_MANCANTE', motivo: 'dato mancante: ' + mancanti.join(', ') };
    const nonNum = richiesti.filter(c => !isNum(d[c]));
    if (nonNum.length) return { ...riga, stato: 'input_non_valido', codice: 'DATO_NON_NUMERICO', motivo: 'valore non numerico: ' + nonNum.join(', ') };

    const t = L.tensioni(scenario.strati, scenario.zFalda, d.z);
    if (t.stato !== L.STATI.CALCOLATO) {
      const fuori = t.errori.every(e => e.codice === 'COPERTURA_INSUFFICIENTE');
      return { ...riga, stato: fuori ? 'dati_insufficienti' : 'input_non_valido', codice: fuori ? 'FUORI_STRATIGRAFIA' : 'TENSIONI', motivo: t.errori.map(e => e.motivo).join('; ') };
    }
    riga.tensioni = { sv: t.sv, u: t.u, sve: t.sve };

    // Punto al piano campagna (z = 0): σv = σ'v = 0, quindi sopra la falda di verifica. Il motore
    // richiede tensioni > 0 e lo segnalerebbe come errore di input: qui è un punto sopra falda
    // («non applicabile», NON_SATURO), senza errore e senza FS. Motore invariato.
    if (t.sv === 0) {
      return { ...riga, stato: 'non_applicabile', codice: 'NON_SATURO',
        motivo: 'punto al piano campagna (z = 0): tensioni nulle e pressione interstiziale nulla, il punto non è sotto la falda di verifica. Nessuna verifica.' };
    }

    // Contenuto di fini: dato della prova, altrimenti stratigrafia, altrimenti regola del metodo
    const strato = stratoA(scenario.strati, d.z, prova.tipo);
    if (isNum(d.FC)) { riga.FC = d.FC; riga.origineFC = 'misurato (dato della prova)'; }
    else if (strato && isNum(strato.FC)) {
      riga.FC = strato.FC; riga.origineFC = 'assegnato dalla stratigrafia';
      const v = (x) => String(x).replace('.', ',');
      riga.assunzioni.push({ codice: 'FC_DA_STRATIGRAFIA', descrizione: 'FC = ' + v(strato.FC) + ' % assegnato dallo strato ' + v(strato.da) + '–' + v(strato.a) + ' m.' });
    }

    const punto = { z: d.z, sv: t.sv, sve: t.sve };
    let esito;
    const m = scenario.metodo;
    if (m === 'bi2014Cpt') {
      Object.assign(punto, { qc: d.qc, fs: d.fs });
      if (prova.tipo === 'CPTU') punto.u2 = d.u2;
      if (riga.FC !== null) punto.FC = riga.FC;
      const o = { tipo: prova.tipo, IcSoglia: scenario.opzioni.IcSoglia, CFC: scenario.opzioni.CFC };
      if (prova.tipo === 'CPTU' && isNum(par.ar)) o.ar = par.ar;
      if (!isNum(o.IcSoglia)) delete o.IcSoglia;
      if (!isNum(o.CFC)) delete o.CFC;
      esito = L.bi2014Cpt(punto, sisma, o);
      if (riga.FC === null && esito.origineFC) riga.origineFC = esito.origineFC;
    } else if (m === 'bi2014Spt' || m === 'cetin2018Spt') {
      if (riga.FC === null) return { ...riga, stato: 'dati_insufficienti', codice: 'FC_MANCANTE', motivo: 'FC mancante: indicarlo nella prova o nella stratigrafia (richiesto dal metodo)' };
      Object.assign(punto, { N: d.N, FC: riga.FC });
      if (prova.tipo === 'DPEQ') {
        // v1.2, scheda S6: N = N60,E da SoilSite; solo B&I 2014 (METODI_PER_TIPO), nessuna correzione dell'attrezzatura
        if (m !== 'bi2014Spt') return { ...riga, stato: 'input_non_valido', codice: 'METODO_NON_AMMESSO', motivo: 'per la prova DP convertita è ammesso solo Boulanger & Idriss (2014)' };
        esito = L.bi2014Spt(punto, sisma, { ingressoN60: true });
      } else {
      const vert = { CE: par.CE, sporgenza: par.sporgenza };
      if (par.CB !== undefined && par.CB !== null) vert.CB = par.CB;
      if (m === 'bi2014Spt') {
        if (par.CS !== undefined && par.CS !== null) vert.CS = par.CS;
        esito = L.bi2014Spt(punto, sisma, vert);
      } else {
        if (par.senzaRivestimento === true) vert.senzaRivestimento = true;
        else if (par.CS !== undefined && par.CS !== null) vert.CS = par.CS;
        esito = L.cetin2018Spt(punto, sisma, vert, { Vs12: scenario.opzioni.Vs12 });
      }
      }
    } else if (m === 'kayen2013Vs') {
      punto.Vs = d.Vs;
      if (riga.FC !== null) punto.FC = riga.FC;
      esito = L.kayen2013Vs(punto, sisma, { Vs12: scenario.opzioni.Vs12 });
    }

    if (m === 'bi2014Cpt') {
      // grandezze per la carta di comportamento: anche sopra falda e con Ic oltre soglia
      const src = esito.stato === L.STATI.CALCOLATO ? esito : (esito.diagnostica || esito);
      if (isNum(src.Q) && isNum(src.F) && isNum(src.Ic) && src.Q > 0 && src.F > 0) riga.sbt = { Q: src.Q, F: src.F, Ic: src.Ic, zona: zonaSBT(src.Ic) };
    }
    riga.stato = esito.stato;
    riga.avvisi = riga.avvisi.concat(esito.avvisi || []);
    if (esito.assunzioni) riga.assunzioni = riga.assunzioni.concat(esito.assunzioni);
    if (esito.stato === L.STATI.CALCOLATO) {
      const valori = {};
      const extraCptm = (prova.tipo === 'CPTM' && METODI[m].extraCptm) || [];
      const bandaCptm = (prova.tipo === 'CPTM' && METODI[m].bandaCptm) || [];
      for (const k of METODI[m].intermedie.concat(extraCptm, METODI[m].finali, bandaCptm)) valori[k] = esito[k] === undefined ? null : esito[k];
      if (bandaCptm.length) valori.FSpiu1sOltre = esito.FSpiu1sOltre === true;
      if (m === 'bi2014Cpt') valori.FCusato = esito.FC;
      riga.valori = valori;
      if (esito.convergenza) riga.convergenza = esito.convergenza;
    } else {
      riga.codice = esito.codice || (esito.errori && esito.errori[0] && esito.errori[0].codice) || null;
      riga.motivo = esito.motivo || (esito.errori || []).map(e => e.campo + ': ' + e.motivo).join('; ');
      if (esito.errori) riga.errori = esito.errori;
      if (esito.Ic !== undefined) riga.valori = { Ic: esito.Ic, FCusato: esito.FC, ...(esito.IcCorretto !== undefined ? { IcCorretto: esito.IcCorretto } : {}) };
      // oltre il campo per addensamento: normalizzazione e domanda restano (tabelle, grafici, criterio 3); CRR, FS e PL no
      if (esito.codice === ADDENSATO) {
        const valori = {};
        for (const k of METODI[m].intermedie.concat((prova.tipo === 'CPTM' && METODI[m].extraCptm) || [], METODI[m].finali)) valori[k] = isNum(esito[k]) ? esito[k] : null;
        if (m === 'bi2014Cpt') valori.FCusato = esito.FC;
        riga.valori = valori;
      }
      if (prova.tipo === 'DPEQ' && riga.codice === ADDENSATO) { riga.codice = ADDENSATO_DPEQ; riga.motivo = MOTIVO_ADDENSATO_DPEQ; }
      // Sopra falda con Ic oltre soglia: il motore controlla Ic prima della saturazione; qui il
      // punto si etichetta «sopra falda», come l'indice IL che lo classifica per profondità.
      // Motore invariato; Ic resta nella carta di comportamento (riga.sbt) e nel motivo.
      if (riga.codice === 'IC_OLTRE_SOGLIA' && riga.tensioni.sv - riga.tensioni.sve < 1e-9) {
        riga.codice = 'NON_SATURO';
        riga.motivo = 'pressione interstiziale nulla (σ\'v = σv): il punto non è sotto la falda di verifica. ' +
          'Ic = ' + esito.Ic.toFixed(2).replace('.', ',') + ' oltre la soglia (comportamento di tipo argilloso): dato descrittivo, nessuna verifica.';
        delete riga.valori;
      }
    }
    return riga;
  }

  // ---------------------------------------------------------------------------
  // Riepilogo
  // ---------------------------------------------------------------------------
  /** Motivi brevi per tabelle e grafici (il motivo completo resta in riga.motivo). */
  const MOTIVI_BREVI = {
    NON_SATURO: 'sopra falda (u = 0)', IC_OLTRE_SOGLIA: 'Ic oltre soglia: metodo non applicabile (comportamento argilloso), FS N.A.',
    OLTRE_CAMPO_ADDENSAMENTO: 'oltre il campo della correlazione (molto addensato): non liquefacibile, FS non calcolato',
    OLTRE_CAMPO_DP_CONVERTITA: 'oltre il campo della correlazione (DP convertita): non valutato, non è un giudizio di non liquefacibilità; in IL solo nel massimo',
    CR_NON_DEFINITO: 'aste troppo corte: C_R di Cetin ≤ 0, punto non calcolato',
    DATO_MANCANTE: 'dato mancante', FC_MANCANTE: 'FC mancante', FUORI_STRATIGRAFIA: 'fuori dalla stratigrafia',
    OLTRE_LIMITE_APP: 'oltre 20 m (limite di LiquiSite)', AMAX_NULLA: 'amax = 0', U2_MANCANTE: 'u2 mancante (CPTU)',
    IC_NON_CALCOLABILE: 'Ic non calcolabile', Z_NON_VALIDA: 'profondità non valida', DATO_NON_NUMERICO: 'valore non numerico'
  };

  const ETICHETTE_STATI = {
    calcolato: 'calcolato', input_non_valido: 'input non valido', dati_insufficienti: 'dati insufficienti',
    non_applicabile: 'non applicabile', non_convergente: 'non convergente', errore_numerico: 'errore numerico'
  };

  function riepiloga(righe, prova, scenario) {
    const zs = righe.filter(r => isNum(r.z)).map(r => r.z);
    const calc = righe.filter(r => r.stato === 'calcolato');
    const conteggi = {};
    for (const r of righe) conteggi[r.stato] = (conteggi[r.stato] || 0) + 1;
    const codici = {};
    for (const r of righe) if (r.stato !== 'calcolato' && r.codice) codici[r.codice] = (codici[r.codice] || 0) + 1;

    let fsMin = null;
    for (const r of calc) if (isNum(r.valori.FS) && (fsMin === null || r.valori.FS < fsMin.FS)) {
      fsMin = { FS: r.valori.FS, z: r.z };
      // CPTM: banda ±1σ dello stesso punto (specifica v1.1, P6)
      if ('FSmeno1s' in r.valori) Object.assign(fsMin, { FSmeno1s: r.valori.FSmeno1s, FSpiu1s: r.valori.FSpiu1s, FSpiu1sOltre: r.valori.FSpiu1sOltre === true });
    }

    // intervalli consecutivi non calcolati
    const intervalli = [];
    let cur = null;
    for (const r of righe) {
      if (r.stato !== 'calcolato' && isNum(r.z)) {
        const chiave = r.stato + '|' + (r.codice || '');
        const ic = r.valori && isNum(r.valori.Ic) ? r.valori.Ic : (r.sbt && isNum(r.sbt.Ic) ? r.sbt.Ic : null);
        if (cur && cur.chiave === chiave) { cur.a = r.z; cur.n++; }
        else { cur = { chiave, stato: r.stato, codice: r.codice || null, motivo: r.motivo || '', da: r.z, a: r.z, n: 1, IcMin: null, IcMax: null }; intervalli.push(cur); }
        if (ic !== null) { cur.IcMin = cur.IcMin === null ? ic : Math.min(cur.IcMin, ic); cur.IcMax = cur.IcMax === null ? ic : Math.max(cur.IcMax, ic); }
      } else cur = null;
    }
    // Il motivo del primo punto vale per tutto il tratto; per Ic oltre soglia si riporta l'intervallo di Ic.
    const virgola = (v) => v.toFixed(2).replace('.', ',');
    intervalli.forEach(i => {
      if (i.codice === 'IC_OLTRE_SOGLIA' && i.IcMin !== null && i.n > 1)
        i.motivo = i.motivo.replace(/^Ic = [\d,.]+ > soglia/, 'Ic ' + virgola(i.IcMin) + '–' + virgola(i.IcMax) + ' > soglia').replace('a questo punto', 'in questo tratto');
      delete i.chiave; delete i.IcMin; delete i.IcMax;
    });

    // D6: punti CPT sotto falda con fs = 0 kPa. Restano non calcolati (Ic non calcolabile, nessuna soglia di Fr
    // senza fonte) e si mettono in evidenza; intervalli separati se i punti non sono contigui nella prova.
    let fs0 = null;
    if (scenario.metodo === 'bi2014Cpt') {
      fs0 = { n: 0, intervalli: [] };
      let aperto = null;
      for (const r of righe) {
        const zero = r.codice === 'IC_NON_CALCOLABILE' && r.ingresso && r.ingresso.fs === 0 && r.tensioni && r.tensioni.u > 0;
        if (!zero) { aperto = null; continue; }
        fs0.n++;
        if (aperto) { aperto.a = r.z; aperto.n++; }
        else { aperto = { da: r.z, a: r.z, n: 1 }; fs0.intervalli.push(aperto); }
      }
    }

    const avvisi = {};
    const assunzioni = {};
    for (const r of righe) {
      for (const a of r.avvisi) {
        if (!avvisi[a.codice]) avvisi[a.codice] = { codice: a.codice, tipo: a.tipo, messaggio: a.messaggio, n: 0, zDa: r.z, zA: r.z };
        const x = avvisi[a.codice]; x.n++; x.zA = r.z;
      }
      // raggruppate per codice e descrizione (audit 1.2, voce 6): FC diversi per strato restano voci distinte
      for (const a of r.assunzioni) {
        const k = a.codice + '\u0000' + a.descrizione;
        if (!assunzioni[k]) assunzioni[k] = { codice: a.codice, descrizione: a.descrizione, n: 0 };
        assunzioni[k].n++;
      }
    }
    const assunzioniProfilo = [];
    if (!METODI[scenario.metodo].continuo) assunzioniProfilo.push(prova && prova.tipo === 'DPEQ'
      ? { codice: 'SPT_PUNTI_DISCRETI', descrizione: 'Prova DP convertita: i risultati valgono alle profondità delle letture; per IL ogni lettura rappresenta il tratto fino a metà distanza dalle adiacenti, entro lo strato che la contiene.' }
      : { codice: 'SPT_PUNTI_DISCRETI', descrizione: 'Prova SPT: i risultati valgono alle profondità delle prove e non sono uniti in un profilo continuo.' });

    return {
      punti: righe.length,
      profonditaIndagata: zs.length ? { da: Math.min(...zs), a: Math.max(...zs) } : null,
      estensioneAnalizzata: calc.length ? { da: Math.min(...calc.map(r => r.z)), a: Math.max(...calc.map(r => r.z)) } : null,
      conteggi, codici, fsMin, fs0, intervalliNonCalcolati: intervalli,
      avvisi: Object.values(avvisi), assunzioni: Object.values(assunzioni).concat(assunzioniProfilo.map(a => ({ ...a, n: null }))),
      notaFS: METODI[scenario.metodo].notaFS, notaPL: METODI[scenario.metodo].notaPL,
      zCalcolate: calc.map(r => r.z)
    };
  }

  /** Testo dei punti con fs = 0 kPa (D6) per riepilogo, stampa e CSV: «nessuno» oppure gli intervalli, separati se non contigui. */
  function testoFs0(fs0) {
    if (!fs0 || !fs0.n) return 'nessuno';
    const v = (z) => z.toFixed(2).replace('.', ',');
    const pt = (n) => n + (n === 1 ? ' punto' : ' punti');
    const k = fs0.intervalli.length;
    const tratto = (i) => (i.n === 1 ? 'z = ' + v(i.da) + ' m' : v(i.da) + '–' + v(i.a) + ' m') + (k > 1 ? ' (' + pt(i.n) + ')' : '');
    return pt(fs0.n) + ' sotto falda' + (k > 1 ? ' in ' + k + ' intervalli non contigui' : '') + ': ' + fs0.intervalli.map(tratto).join('; ');
  }

  /**
   * Confronto del dominio dei punti calcolati tra due risultati.
   * Restituisce { uguale, soloA, soloB } (profondità).
   */
  function confrontaDominio(rA, rB) {
    const a = new Set((rA.riepilogo ? rA.riepilogo.zCalcolate : []).map(z => z.toFixed(4)));
    const b = new Set((rB.riepilogo ? rB.riepilogo.zCalcolate : []).map(z => z.toFixed(4)));
    const soloA = [...a].filter(z => !b.has(z)).map(Number);
    const soloB = [...b].filter(z => !a.has(z)).map(Number);
    return { uguale: soloA.length === 0 && soloB.length === 0, soloA, soloB };
  }

  /**
   * Serie per i grafici: { punti: [{x, y, indice}], segmenti: [[...]] }.
   * I segmenti si interrompono su righe non calcolate, valori non finiti e vuoti di profondità
   * maggiori di 3 volte il passo mediano. I valori non vengono modificati.
   */
  function serie(risultato, chiave, sorgente = 'valori') {
    const righe = risultato.righe;
    const passi = [];
    for (let i = 1; i < righe.length; i++) if (isNum(righe[i].z) && isNum(righe[i - 1].z)) passi.push(Math.abs(righe[i].z - righe[i - 1].z));
    passi.sort((a, b) => a - b);
    const mediano = passi.length ? passi[Math.floor(passi.length / 2)] : 0;
    const vuotoMax = mediano > 0 ? 3 * mediano : Infinity;
    const punti = [], segmenti = [];
    let seg = [], zPrec = null;
    for (const r of righe) {
      const v = valoreDi(r, chiave, sorgente);
      const valido = isNum(r.z) && isNum(v) && (sorgente !== 'valori' || r.stato === 'calcolato' || r.codice === ADDENSATO || r.codice === ADDENSATO_DPEQ || (chiave === 'Ic' && r.codice === 'IC_OLTRE_SOGLIA'));
      if (!valido) { if (seg.length) segmenti.push(seg); seg = []; zPrec = null; continue; }
      const p = { x: v, y: r.z, indice: r.indice };
      punti.push(p);
      if (zPrec !== null && Math.abs(r.z - zPrec) > vuotoMax) { segmenti.push(seg); seg = []; }
      seg.push(p);
      zPrec = r.z;
    }
    if (seg.length) segmenti.push(seg);
    return { punti, segmenti };
  }

  /**
   * Zone di comportamento da Ic: Robertson & Wride (1998), Tabella 1, pag. 450 (da Robertson
   * 1990). Ic non si applica alle zone 1, 8 e 9, che quindi non sono rappresentate.
   */
  const ZONE_SBT = [
    { zona: 7, icDa: 0, icA: 1.31, nome: 'sabbia ghiaiosa – sabbia densa' },
    { zona: 6, icDa: 1.31, icA: 2.05, nome: 'sabbia pulita – sabbia limosa' },
    { zona: 5, icDa: 2.05, icA: 2.60, nome: 'sabbia limosa – limo sabbioso' },
    { zona: 4, icDa: 2.60, icA: 2.95, nome: 'limo argilloso – argilla limosa' },
    { zona: 3, icDa: 2.95, icA: 3.60, nome: 'argilla limosa – argilla' },
    { zona: 2, icDa: 3.60, icA: Infinity, nome: 'terreni organici – torbe' }
  ];
  function zonaSBT(Ic) {
    if (!isNum(Ic)) return null;
    const z = ZONE_SBT.find(x => Ic >= x.icDa && Ic < x.icA);
    return z ? z.zona : null;
  }

  /**
   * Valore da mostrare in tabelle e CSV. Ic resta valido anche quando impedisce l'applicazione
   * del metodo di innesco (coerenza con il grafico Ic); i FS non applicabili non vengono esposti.
   */
  function valoreRisultato(r, chiave) {
    const ammesso = r.stato === 'calcolato' || r.codice === ADDENSATO || r.codice === ADDENSATO_DPEQ || (chiave === 'Ic' && r.codice === 'IC_OLTRE_SOGLIA');
    const v = ammesso && r.valori ? r.valori[chiave] : null;
    return isNum(v) ? v : null;
  }

  function valoreDi(r, chiave, sorgente) {
    if (sorgente === 'ingresso') return r.ingresso ? r.ingresso[chiave] : null;
    if (sorgente === 'tensioni') return r.tensioni ? r.tensioni[chiave] : null;
    return r.valori ? r.valori[chiave] : null;
  }

  /** Nota sulla PL per le CPT a punta meccanica (PL non calcolata). */
  const NOTA_PL_CPTM = 'PL non calcolata per la CPT a punta meccanica: la correzione ha un\'incertezza (circa ±10 su qc1Ncs) che la PL di Boulanger & Idriss non include.';
  /** Dicitura fissa della banda ±1σ (specifica v1.1, B3): tabella, stampa e CSV. */
  const DICITURA_BANDA_CPTM = 'effetto di ±1σ della sola correzione CPTM; non è un intervallo di confidenza del FS';
  /** Testo della banda al punto del FS minimo, per la stampa (specifica v1.1, P6). */
  function testoBandaFsMin(fm) {
    if (!fm || !('FSmeno1s' in fm)) return '';
    const n = (v) => isNum(v) ? v.toFixed(2).replace('.', ',') : '–';
    return 'FS −1σ ' + n(fm.FSmeno1s) + '; FS +1σ ' + (fm.FSpiu1sOltre ? 'oltre il campo' : n(fm.FSpiu1s)) + ' (' + DICITURA_BANDA_CPTM + ')';
  }
  /** Grandezze intermedie mostrate per metodo e tipo di prova. */
  function intermedieDi(metodo, tipoProva) {
    return METODI[metodo].intermedie.concat(tipoProva === 'CPTM' ? (METODI[metodo].extraCptm || []) : []);
  }

  return { G, METODI, NOTA_PL_CPTM, DICITURA_BANDA_CPTM, testoBandaFsMin, intermedieDi, ETICHETTE_STATI, MOTIVI_BREVI, ZONE_SBT, zonaSBT, statoFsRiferimento, fsRiferimento, criterioFS, campiRichiesti, controllaScenario, PLAUSIBILITA_SCENARIO, avvisiScenario, calcolaScenario, riepiloga, testoFs0, confrontaDominio, serie, stratoA, contieneZ, testoSensibilitaDpeq, ADDENSATO_DPEQ, TIPI_A_TRATTO, valoreRisultato, puntiPerIL };
});
