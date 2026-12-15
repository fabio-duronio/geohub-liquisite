/*
 * GeoHub-LiquiSite — importazione di una prova DP dal file di SoilSite (.soilsite.json), v1.2
 * Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
 *
 * Scheda LiquiSite 1.2, approvata da Fabio il 15/12/2026 (S2–S5, S9).
 * Il file di SoilSite contiene solo dati di input: N60,E non è salvato. Qui si ricalcola con il codice di
 * SoilSite 1.0.0, copiato invariato in vendor/soilsite-1.0.0 (impronte in verifiche/verifica_soilsite.mjs):
 *   N_SPT,eq = β · N (EN ISO 22476-2, Allegato E, eq. E.3, m′ = 0 nella DP e nella SPT, convenzione C1);
 *   N60,E = N_SPT,eq · E_R / 60 (Skempton 1986, Géotechnique 36(3), eq. 8), con l'E_R dichiarato in SoilSite.
 * Nessuna formula in questo file: solo controlli del file, scelta delle letture e provenienza.
 * Il calcolatore (n60eLetture) è passato come argomento: nel browser da app/soilsite-ponte.js, nelle
 * verifiche Node.js dall'import diretto dei moduli copiati.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LiquiSoilSite = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSIONE_MODULI = '1.0.0';
  const CONVENZIONE = 'C1';
  const ORIGINI_ER = ['misurato', 'dichiarato'];
  const MAX_TESTO = 300;

  /** Dichiarazione unica della prova DP convertita (S9): interfaccia, tabelle, stampa e CSV. */
  const DICHIARAZIONE = 'Prova DP convertita da SoilSite (bozza): stima di confronto, non una SPT misurata. ' +
    'N60,E = N_SPT,eq · E_R/60 (Skempton 1986, eq. 8), con N_SPT,eq = β · N secondo EN ISO 22476-2, Allegato E, eq. E.3 ' +
    '(convenzione C1: masse di aste e incudine non considerate, né nella DP né nella SPT di riferimento; SPT di riferimento secondo AGI 1977, §8.1). ' +
    'L\'E_R del penetrometro DP applicato a N_SPT,eq è un\'ipotesi di progetto; correzioni per aste, campionatore e foro (CR, CB, CS) ' +
    'non applicate. L\'attrito laterale sulle aste della DP, non misurato né corretto, aumenta N e quindi N60,E e FS (verso non cautelativo): ' +
    'la EN ISO 22476-2 prevede la misura della coppia di rotazione delle aste per valutarlo. ' +
    'La validità delle correlazioni SPT per la punta conica non è generalmente provata (AGI 1977, §8.2.1). ' +
    'In LiquiSite N60 = N60,E entra nel solo metodo di Boulanger & Idriss (2014) da SPT, con C_N iterativo (Eq. 2.15a, 2.15c); ' +
    'FS e IL sono in bozza; PL non calcolata; criterio 3 (NTC 2018, §7.11.3.4.2) non applicabile.';

  /** Versione breve per grafici, PNG e confronto: rimanda alla dichiarazione completa. */
  const DICHIARAZIONE_BREVE = 'Prova DP convertita da SoilSite (bozza): N60,E = N_SPT,eq · E_R/60, stima di confronto, non una SPT misurata; FS e IL in bozza. Dichiarazione completa in stampa.';
  /** Versione per le tavole della stampa: rimanda al riquadro della stessa stampa. */
  const DICHIARAZIONE_TAVOLA = 'Prova DP convertita da SoilSite (bozza): N60,E = N_SPT,eq · E_R/60, stima di confronto, non una SPT misurata; FS e IL in bozza (dichiarazione completa nel §1, «Provenienza della prova»).';
  /** Dati dello strumento DP riportati nella provenienza (voce 5 dell'audit): chiave di SoilSite → chiave di LiquiSite. */
  const CAMPI_STRUMENTO = Object.freeze([['classe', 'classe'], ['m_maglio_kg', 'm'], ['h_caduta_m', 'h'], ['A_punta_m2', 'A'], ['passo_m', 'passo'], ['angolo_punta_deg', 'angolo'], ['rivestimento_usato', 'rivestimento']]);

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const isOggetto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const taglia = (s, n = MAX_TESTO) => (typeof s === 'string' ? s.trim().slice(0, n) : '');

  /**
   * Legge il testo di un file .soilsite.json e prepara i dati della prova DPEQ.
   * testo: contenuto del file; nomeFile: nome mostrato; calc: { n60eLetture, calcolaBeta? }; sha256: funzione di impronta;
   * data: data dell'importazione (facoltativa, per le verifiche).
   * Esito: { ok, errori: [testo], avvisi: [testo], dati?: [[z, N60E]], soilsite?, escluse?, info? }. Non lancia eccezioni.
   */
  function leggiFile(testo, nomeFile, calc, sha256, data) {
    const errori = [], avvisi = [];
    const fine = () => ({ ok: false, errori, avvisi });
    if (!calc || typeof calc.n60eLetture !== 'function') { errori.push('Calcolo di SoilSite non disponibile: ricarica la pagina (l\'app va aperta da un indirizzo web, non da file locale).'); return fine(); }
    let p;
    try { p = JSON.parse(String(testo)); } catch (e) { errori.push('Il file non è un JSON valido: ' + e.message); return fine(); }
    if (!isOggetto(p)) { errori.push('Il file non è una prova di SoilSite (oggetto JSON atteso).'); return fine(); }
    if (p.formato === 'geohub-liquisite-progetto') { errori.push('È un progetto di LiquiSite: aprilo con «Apri» nella barra in alto.'); return fine(); }
    if (p.tipo_prova === 'CPTM') { errori.push('Prova CPT a punta meccanica: per la CPT meccanica usa il tipo «CPT a punta meccanica» di LiquiSite (qc e fs).'); return fine(); }
    if (p.tipo_prova !== undefined) { errori.push('Campo «tipo_prova» inatteso (' + String(p.tipo_prova).slice(0, 40) + '): i file delle prove DP di SoilSite 1.0 non lo contengono (schema 1). Si importano solo prove DP salvate da SoilSite 1.0.'); return fine(); }
    if (p.versione_schema !== 1) { errori.push('Versione dello schema di SoilSite non supportata: ' + JSON.stringify(p.versione_schema) + ' (attesa 1, prove DP di SoilSite 1.0).'); return fine(); }
    if (!isOggetto(p.strumento)) { errori.push('Manca la sezione «strumento» della prova DP.'); return fine(); }
    if (!Array.isArray(p.letture) || !p.letture.length) { errori.push('La prova non contiene letture.'); return fine(); }
    let zPrec = null;
    p.letture.forEach((r, i) => {
      if (!isOggetto(r)) { errori.push('Lettura ' + (i + 1) + ': non è un oggetto.'); return; }
      if (!isNum(r.z_m) || r.z_m <= 0) { errori.push('Lettura ' + (i + 1) + ': profondità mancante o non valida.'); return; }
      if (zPrec !== null && !(r.z_m > zPrec)) errori.push('Lettura ' + (i + 1) + ': profondità non crescente (' + r.z_m + ' m dopo ' + zPrec + ' m).');
      zPrec = r.z_m;
    });
    if (errori.length) return fine();

    // E_R obbligatorio con origine e motivazione (S3): stesso controllo di SoilSite
    const st = p.strumento, er = st.E_R_percento;
    if (!isNum(er) || er <= 0 || er > 100 || !ORIGINI_ER.includes(st.E_R_origine) || typeof st.E_R_motivazione !== 'string' || !st.E_R_motivazione.trim()) {
      errori.push('E_R del penetrometro DP mancante o incompleto: in SoilSite indica E_R (0 < E_R ≤ 100 %), origine («misurato» o «dichiarato») e motivazione, poi salva di nuovo il file. Senza E_R il valore non è riferito al 60 % e non si importa.');
      return fine();
    }

    let calcolo;
    try { calcolo = calc.n60eLetture(p); } catch (e) { errori.push('Calcolo di N60,E non riuscito sul file: ' + e.message); return fine(); }
    if (!calcolo || !calcolo.er || !calcolo.er.ok) { errori.push('E_R non accettato dal calcolo di SoilSite: ' + ((calcolo && calcolo.er && calcolo.er.motivo) || 'motivo non indicato') + '.'); return fine(); }

    const dati = [], escluse = [], nGrezzo = [];
    calcolo.righe.forEach((x, i) => {
      const r = p.letture[i], z = r.z_m;
      if (r.stato === 'valida' && isNum(r.N) && r.N < 0) escluse.push({ z, motivo: 'N negativo (' + r.N + '): dato non valido' });
      else if (x && isNum(x.valore) && x.valore >= 0) { dati.push([z, x.valore]); nGrezzo.push(r.N); }
      else escluse.push({ z, motivo: taglia((x && x.motivo) || 'valore non calcolato', 200) });
    });
    if (!dati.length) {
      const motivi = [...new Set(escluse.map(e => e.motivo))].slice(0, 5).join('; ');
      errori.push('Nessuna lettura con N60,E calcolato. Motivi: ' + motivi + '.');
      return { ok: false, errori, avvisi, escluse };
    }
    if (escluse.length) avvisi.push(escluse.length + ' letture su ' + p.letture.length + ' senza N60,E: restano fuori dalla verifica (elenco con il motivo qui sotto e in stampa).');

    let beta = null;
    if (typeof calc.calcolaBeta === 'function') { try { const b = calc.calcolaBeta(st); beta = b && b.ok && isNum(b.beta) ? b.beta : null; } catch (e) { beta = null; } }
    const strumento = {};
    for (const [k, c] of CAMPI_STRUMENTO) strumento[c] = k === 'classe' ? taglia(st[k], 40) : k === 'rivestimento_usato' ? st[k] === true : (isNum(st[k]) ? st[k] : null);
    const falda = isOggetto(p.falda) ? p.falda : {};
    const soilsite = {
      // stesso ordine dei campi della validazione del progetto (app/progetto.js): la firma degli input non cambia alla riapertura
      file: taglia(nomeFile, 200), idProva: taglia(p.id, 120), cantiere: taglia(p.cantiere, 200), dataProva: taglia(p.data_prova, 40),
      moduli: 'SoilSite ' + VERSIONE_MODULI, convenzione: CONVENZIONE,
      ER: er, ERorigine: st.E_R_origine, ERmotivazione: taglia(st.E_R_motivazione),
      sha256: typeof sha256 === 'function' ? sha256(String(testo)) : '',
      importatoIl: (data instanceof Date ? data : new Date()).toISOString().slice(0, 10),
      versioneSchema: 1, letture: p.letture.length,
      faldaProva: { quota: isNum(falda.quota_m) ? falda.quota_m : null, nonRilevata: falda.non_rilevata === true },
      escluse, strumento, beta, nGrezzo
    };
    const strati = Array.isArray(p.strati) ? p.strati.filter(isOggetto).map(s => ({ da: isNum(s.z_da_m) ? s.z_da_m : null, a: isNum(s.z_a_m) ? s.z_a_m : null, natura: taglia(s.natura, 80) })) : [];
    return { ok: true, errori, avvisi, dati, soilsite, escluse, info: { beta, strati } };
  }

  /** Testo dello strumento DP: classe, maglio, caduta, area, passo, rivestimento. */
  function testoStrumento(s) {
    const t = s && s.strumento; if (!t) return '—';
    const n = (v, u) => (isNum(v) ? String(v).replace('.', ',') + ' ' + u : '—');
    return (t.classe || 'classe non indicata') + '; maglio ' + n(t.m, 'kg') + '; caduta ' + n(t.h, 'm') + '; area della punta ' + n(t.A, 'm²') +
      '; passo ' + n(t.passo, 'm') + (isNum(t.angolo) ? '; angolo della punta ' + n(t.angolo, '°') : '') + '; rivestimento ' + (t.rivestimento ? 'usato' : 'non usato') +
      (isNum(s.beta) ? '; β = ' + s.beta.toFixed(4).replace('.', ',') : '');
  }

  /** Testo breve della provenienza per pannello, stampa e CSV. */
  function testoProvenienza(s) {
    if (!s) return '';
    const n = (v) => String(v).replace('.', ',');
    return 'file ' + (s.file || '—') + '; prova ' + (s.idProva || '—') + (s.cantiere ? ', ' + s.cantiere : '') + (s.dataProva ? ', ' + s.dataProva : '') +
      '; strumento: ' + testoStrumento(s) +
      '; ' + s.moduli + ', convenzione ' + s.convenzione + '; E_R ' + n(s.ER) + ' % (' + s.ERorigine + ': ' + s.ERmotivazione + ')' +
      '; importato il ' + s.importatoIl + '; SHA-256 del file ' + (s.sha256 ? s.sha256.slice(0, 16) : '—');
  }

  /**
   * Grandezze in forma tipografica per l'HTML (voce 12 dell'audit): pedici al posto della scrittura con il trattino basso.
   * Riceve testo già sottoposto a escape HTML.
   */
  function grandezzeHtml(t) {
    return String(t).replace(/N_SPT,eq/g, 'N<sub>SPT,eq</sub>').replace(/\(N1\)60cs/g, '(N<sub>1</sub>)<sub>60cs</sub>').replace(/\(N1\)60/g, '(N<sub>1</sub>)<sub>60</sub>')
      .replace(/N60,E/g, 'N<sub>60,E</sub>').replace(/\bN60\b/g, 'N<sub>60</sub>').replace(/E_R/g, 'E<sub>R</sub>').replace(/C_N/g, 'C<sub>N</sub>');
  }

  return { VERSIONE_MODULI, CONVENZIONE, ORIGINI_ER, MAX_TESTO, DICHIARAZIONE, DICHIARAZIONE_BREVE, DICHIARAZIONE_TAVOLA, CAMPI_STRUMENTO, leggiFile, testoProvenienza, testoStrumento, grandezzeHtml };
});
