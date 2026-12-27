/*
 * GeoHub-LiquiSite — esportazione CSV
 * Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
 *
 * - Dati mancanti o non calcolati: cella vuota, mai zero.
 * - Numeri a precisione piena (nessun arrotondamento di visualizzazione).
 * - Testi che un foglio elettronico potrebbe leggere come formule (= + - @ tab, a capo)
 *   vengono preceduti da un apostrofo.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./progetto.js'), require('./profilo.js'), require('./importa-soilsite.js'));
  else root.LiquiEsporta = factory(root.LiquiProgetto, root.LiquiProfilo, root.LiquiSoilSite);
})(typeof self !== 'undefined' ? self : this, function (P, F, LS) {
  'use strict';

  /** Struttura del CSV (v1.0.2): 2. I CSV delle versioni 1.0.0–1.0.1 non hanno la riga `# schema_version` e valgono «versione 1». Regola in docs/sviluppo.md. */
  const SCHEMA_CSV = 2;

  function testoSicuro(s) {
    s = String(s);
    return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  }

  function cella(v, opz) {
    if (v === null || v === undefined) return '';
    let s;
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return '';
      s = String(v); // rappresentazione esatta del valore calcolato: si rilegge identico
      if (opz.decimale === ',') s = s.replace('.', ',');
      return s;
    }
    s = testoSicuro(v);
    if (s.includes(opz.separatore) || s.includes('"') || s.includes('\n') || s.includes('\r')) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  /**
   * CSV dei risultati di uno scenario.
   * opz: { separatore: ';' (default), decimale: ',' (default) }
   */
  function csvRisultati(progetto, prova, scenario, risultato, opz = {}) {
    opz = { separatore: ';', decimale: ',', ...opz };
    if (opz.separatore === opz.decimale) throw new Error('separatore di colonna e decimale coincidono');
    const statoRif = F.statoFsRiferimento(scenario);
    if (!statoRif.valido) throw new Error(statoRif.motivo);
    const M = F.METODI[scenario.metodo];
    const colIn = prova.colonne.filter(c => c !== 'z');
    const righe = [];
    const riga = (arr) => righe.push(arr.map(v => cella(v, opz)).join(opz.separatore));
    riga(['# GeoHub-LiquiSite – risultati', 'versione', P.VERSIONE_APP]);
    riga(['# schema_version', SCHEMA_CSV]);
    riga(['# Progetto', progetto.progetto.titolo || '']);
    riga(['# Sito', progetto.progetto.sito || '']);
    riga(['# Prova', prova.nome + ' (' + prova.tipo + ')' + (prova.esempio ? ' – ESEMPIO DIMOSTRATIVO' : '')]);
    riga(['# Scenario', scenario.nome]);
    riga(['# Metodo', P.NOMI_METODI[scenario.metodo]]);
    riga(['# Mw', scenario.Mw, 'amax (g)', scenario.amax, 'falda (m)', scenario.zFalda]);
    if (opz.magnitudo) riga(['# Origine della Mw', opz.magnitudo]);
    riga(['# FS di riferimento', F.fsRiferimento(scenario)]);
    if (opz.preliminare) riga(['# Verifica preliminare NTC 2018 par. 7.11.3.4.2', opz.preliminare]);
    riga(['# Criterio di verifica', F.criterioFS(scenario)]);
    for (const a of risultato.avvisiScenario || []) riga(['# Avviso sui dati dello scenario', a.messaggio]);
    riga(['# Motore', risultato.versioneMotore, 'calcolato il', risultato.calcolatoIl, 'firma input', risultato.firma]);
    if (opz.versioni) riga(['# Moduli', 'indici ' + opz.versioni.indici, 'cedimenti ' + opz.versioni.cedimenti, 'ZS9 ' + opz.versioni.zs9, 'firma del rapporto', P.firmaRapporto(prova, scenario, opz.versioni)]);
    const ind = risultato.indiceIL;
    if (ind && ind.stato === 'calcolato') {
      riga(['# IL Iwasaki 0-20 m (senza classi)', 'IL_min', ind.ILmin, 'IL_max', ind.ILmax, 'completo', ind.completo ? 'si' : 'no', 'spessore ignoto (m)', ind.spessori.ignoto]);
    }
    const esc = risultato.esclusioneStrati;
    if (esc && esc.esclusi.length && ind && ind.stato === 'calcolato') {
      riga(['# Strati esclusi motivatamente (convenzione applicativa di GeoHub, non esclusione ai sensi del par. 7.11.3.4.2): F = 0 in IL, εv = 0 nel cedimento', 'spessore escluso (m)', ind.spessori.escluso]);
      for (const e of esc.esclusi) riga(['# Strato escluso', e.da + '–' + e.a + ' m', e.etichetta, e.motivazione]);
    }
    for (const a of risultato.avvisiEsclusione || []) riga(['# Avviso sugli strati esclusi', a.messaggio]);
    const ced = risultato.cedimenti;
    if (ced && ced.stato === 'calcolato') {
      riga(['# Cedimento post-sismico 0-20 m (Zhang et al. 2002)', 'S_min (cm)', ced.Smin * 100, 'S_max (cm)', ced.Smax * 100, 'completo', ced.completo ? 'si' : 'no']);
    }
    // Riga nuova dello schema 2: in coda all'intestazione, perché la tabella resta l'ultimo blocco del file.
    riga(['# Provenienza di a_max', P.provenienzaAmax(scenario).testo]);
    // D6, schema 2 (v1.0.2 non ancora rilasciata): solo con le CPT, sempre presente, anche con N = 0.
    const fs0 = risultato.riepilogo && risultato.riepilogo.fs0;
    if (fs0) riga(['# Punti con fs = 0 kPa non calcolati (sotto falda, esclusi dal FS minimo)', fs0.n, 'intervalli', fs0.n ? F.testoFs0(fs0).replace(/^[^:]*: /, '') : 'nessuno']);
    // CPTM (v1.1, specifica P4): riga e colonne nuove solo in coda, schema_version invariato.
    const cptm = prova.tipo === 'CPTM' && scenario.metodo === 'bi2014Cpt';
    if (cptm) riga(['# CPT a punta meccanica', 'qc1Ncs e soglia di Ic corretti con Facciorusso, Madiai, Vannucchi (2017), Bull. Earthquake Eng. 15(9), Eq. 2 e 3 (stima empirica, sigma circa 10 su qc1Ncs); PL non calcolata; criterio 3 non valutato', 'FS −1σ e FS +1σ', F.DICITURA_BANDA_CPTM]);
    // DPEQ (v1.2, scheda S9, S10): riga nuova in coda all'intestazione, schema_version invariato.
    if (prova.tipo === 'DPEQ' && LS) riga(['# Prova DP convertita da SoilSite (bozza); colonna N = N60,E', LS.testoProvenienza(prova.soilsite), LS.DICHIARAZIONE]);
    // v1.3: solo se compilati; in coda, perché le righe precedenti non si spostano.
    if (P.testoSito(scenario.sito)) riga(['# Dati di sito dichiarati', P.testoSito(scenario.sito)]);
    riga(['# Dati della prova convertiti nelle unità interne; celle vuote = dato mancante o non calcolato']);
    const chiavi = ['z'].concat(colIn.map(c => 'in:' + c), ['t:sv', 't:u', 't:sve', 'FC', 'origineFC'], M.intermedie, M.finali, scenario.metodo === 'bi2014Cpt' ? ['epsV'] : [], cptm ? M.extraCptm.concat(M.bandaCptm) : []);
    const intest = chiavi.map(k => {
      if (k === 'origineFC') return 'origine FC';
      const g = k.startsWith('in:') ? k.slice(3) : k.startsWith('t:') ? k.slice(2) : k;
      const d = prova.tipo === 'DPEQ' && k === 'in:N' ? { etichetta: P.etichettaColonna('DPEQ', 'N'), unita: F.G.N.unita } : (F.G[g] || { etichetta: g, unita: '' });
      return d.etichetta + (d.unita && d.unita !== '–' ? ' [' + d.unita + ']' : '');
    });
    riga(intest.concat(['stato', 'codice', 'motivo', 'avvisi', 'assunzioni']));
    for (const r of risultato.righe) {
      const val = chiavi.map(k => {
        if (k === 'z') return r.z;
        if (k.startsWith('in:')) return r.ingresso ? r.ingresso[k.slice(3)] : null;
        if (k.startsWith('t:')) return r.tensioni ? r.tensioni[k.slice(2)] : null;
        if (k === 'FC') return r.FC;
        if (k === 'origineFC') return r.origineFC;
        if (k === 'FSpiu1s' && r.valori && r.valori.FSpiu1sOltre) return 'oltre il campo';
        return F.valoreRisultato(r, k);
      });
      riga(val.concat([r.stato, r.codice || '', r.motivo || '',
        (r.avvisi || []).map(a => a.codice).join(' | '), (r.assunzioni || []).map(a => a.codice).join(' | ')]));
    }
    return righe.join('\r\n') + '\r\n';
  }

  return { SCHEMA_CSV, csvRisultati, testoSicuro, cella };
});
