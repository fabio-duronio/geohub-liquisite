// R_pd – resistenza dinamica alla punta. STATO: bozza (solo interfaccia e test interni).
// Fonte: EN ISO 22476-2:2005, Allegato E (informativo), eq. E.1 ed E.3, p. 29; E_theor = m·g·h (def. 3.11, p. 5).
export const G = 9.81; // m/s²

export const AVVERTENZA =
  "Il risultato è una stima basata su una formula tecnica documentata. Non sostituisce il giudizio professionale, " +
  "la verifica delle condizioni di applicabilità né la scelta del valore caratteristico da parte del progettista.";
export const NOTE = [
  "Allegato E della EN ISO 22476-2: informativo, non prescrittivo.",
  "Test numerico interno: controlla il codice, non convalida la formula.",
  "R_pd non è un parametro di progetto e non deriva automaticamente D_r, φ′, c_u o moduli."
];

const pos = (x) => typeof x === "number" && Number.isFinite(x) && x > 0;

/** m, mPrime in kg (m' = aste, incudine e guida alla lunghezza considerata); h in m; A in m²; e in m/colpo. */
export function calcolaRpd({ m, mPrime, h, A, e, g = G }) {
  const avvisi = [];
  for (const [k, v] of Object.entries({ m, h, A, e })) if (!pos(v)) return { ok: false, motivo: `dato mancante o non valido: ${k}` };
  if (typeof mPrime !== "number" || !Number.isFinite(mPrime) || mPrime < 0)
    return { ok: false, motivo: "dato mancante o non valido: m′ (massa di aste, incudine e guida)" };
  const Etheor = m * g * h;           // J
  const rd = Etheor / (A * e);        // Pa (E.1)
  const qd = (m / (m + mPrime)) * rd; // Pa (E.3)
  return { ok: true, Etheor, rd, qd, unita: "Pa", formula: "E.1, E.3", stato: "bozza", avvisi, avvertenza: AVVERTENZA };
}

// ── R_pd per lettura (specifica approvata il 02/12/2026, claude/soilsite-rpd-specifica.md) ──────────────
// e = Δ/Np, Δ = lunghezza del tratto unico di assegnaLetture (decisione del 03/12/2026): z − z della riga
// immediatamente precedente, di qualunque stato; prima riga: z − fondo del preforo (o z − 0). Nr non entra.
// Δ = 0,1 o 0,2 m riproduce l'Allegato E; altri Δ sono una generalizzazione, dichiarata (DICHIARAZIONI).
// m′(z) = m_aste/m · n · L_asta + m_incudine+guida, n = ⌊z/L_asta⌋ + 1: aste intere, parte fuori terra compresa.
// Mai e = 0 né R_pd = 0: le righe non calcolate hanno e, r_d e q_d nulli e un motivo.
import { assegnaLetture, fmt } from "../modello/strati.js";

const EPS = 1e-9;
export const TOLLERANZA_PASSO_M = 0.001;
export const MOTIVI = Object.freeze({
  preforo: "preforo", rifiuto: "rifiuto: N non misurato", mancante: "lettura mancante",
  tratto: "tratto nullo o non definito", N0: "N = 0: avanzamento senza colpi",
  passo: "intervallo di conteggio Δ diverso dal passo dichiarato",
});
export const AVVISO_PASSO = "passo non dichiarato: e calcolata dall'intervallo tra le righe";
// Dati dello strumento necessari, nell'ordine del modulo; il nome compare nel motivo «manca: …».
const DATI = [["m_maglio_kg", "massa del maglio"], ["h_caduta_m", "altezza di caduta"], ["A_punta_m2", "area della punta"],
  ["m_aste_per_m_kg_m", "massa delle aste per metro"], ["lunghezza_aste_m", "lunghezza di un'asta"], ["m_incudine_guida_kg", "massa di incudine e guida"]];
export const DICHIARAZIONI = [
  "Allegato E della EN ISO 22476-2:2005 (eq. E.1 ed E.3): allegato informativo, non prescrittivo. R_pd mostrata = q_d.",
  "Test numerico interno: controlla il codice, non convalida la formula.",
  "R_pd non è un parametro di progetto e non deriva automaticamente D_r, φ′, c_u o moduli.",
  "m′ = massa delle aste per metro × n × lunghezza di un'asta + massa di incudine e guida, con n = ⌊z / lunghezza di un'asta⌋ + 1: ipotesi di aste intere, inclusa la parte fuori terra.",
  "e = Δ / N, con Δ = profondità della lettura meno profondità della riga precedente. Con Δ diverso da 0,1 o 0,2 m il calcolo è una generalizzazione rispetto all'Allegato E.",
  "g = 9,81 m/s².",
];

/** R_pd per ogni riga della prova. Restituisce { righe, avvisi }; nulla viene scritto nella prova. */
export function rpdLetture(p) {
  const s = p.strumento ?? {}, letture = p.letture ?? [];
  const { righe: ass } = assegnaLetture(p);
  const passo = Number.isFinite(s.passo_m) ? s.passo_m : null;
  const mancanti = DATI.filter(([k]) => !pos(s[k])).map(([, nome]) => nome);
  const avvisi = [];
  if (passo === null && letture.some((r) => r.stato === "valida")) avvisi.push(AVVISO_PASSO);
  const righe = letture.map((r, i) => {
    const base = { indice: i, codice: null, motivo: null, Delta: null, n_aste: null, mPrime: null, e: null, rd: null, qd: null };
    const no = (codice, motivo = MOTIVI[codice]) => ({ ...base, codice, motivo });
    if (r.stato !== "valida") return no(r.stato);
    const a = ass[i];
    const Delta = a.z_inizio === null ? null : a.z_fine - a.z_inizio; // tratto unico
    if (Delta === null || !(Delta > EPS)) return no("tratto");
    if (r.N === 0) return no("N0");
    if (passo !== null && Math.abs(Delta - passo) > TOLLERANZA_PASSO_M + EPS)
      return { ...no("passo", `${MOTIVI.passo} (Δ ${fmt(Delta)} m, passo ${fmt(passo)} m)`), Delta };
    if (mancanti.length) return { ...no("dati", `manca: ${mancanti.join(", ")}`), Delta };
    const z = r.z_m, L = s.lunghezza_aste_m;
    const n_aste = Math.floor(z / L + 1e-9) + 1;
    const mPrime = s.m_aste_per_m_kg_m * n_aste * L + s.m_incudine_guida_kg;
    const e = Delta / r.N;
    const c = calcolaRpd({ m: s.m_maglio_kg, mPrime, h: s.h_caduta_m, A: s.A_punta_m2, e });
    return { ...base, codice: "calcolata", Delta, n_aste, mPrime, e, rd: c.rd, qd: c.qd };
  });
  return { righe, avvisi };
}

/** e (m/colpo) da N10 (colpi/100 mm) o N20 (colpi/200 mm, DPSH): 0,1/N10 oppure 0,2/N20 (Allegato E). */
export function penetrazione({ N10, N20 }) {
  if (pos(N10)) return 0.1 / N10;
  if (pos(N20)) return 0.2 / N20;
  return null;
}
