// GeoHub-SoilSite — coefficiente β di normalizzazione energetica DP/SPT. STATO: bozza (solo interfaccia e test interni).
// Specifica approvata il 08/12/2026, claude/soilsite-beta-specifica.md.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte: EN ISO 22476-2, Allegato E (informativo), eq. E.3, p. 29: q_d = m/(m + m′) · m·g·h / (A·e).
// Convenzione C1: m′ = 0 nella DP e nella SPT. Con e = δ/N e uguale q_d nelle due prove: N_SPT = β·N, con
//   β = [m·g·h/(A·δ)]_DP / [m·g·h/(A·δ)]_SPT.
// Prova SPT di riferimento: AGI 1977, §8.1 — maglio 63,5 kg, caduta 0,76 m (§8.1.2, pp. 77–78); campionatore
// Ø esterno 51 mm (Fig. 8.1, p. 78); avanzamento 0,30 m (N2 + N3, §8.1.4, p. 79).
// Unità: kg, m, m²; lavoro specifico per colpo in kJ/m². β è un valore per prova: non si salva e non entra in stampa.
export const G = 9.81; // m/s²

export const SPT_RIFERIMENTO = Object.freeze({
  m_kg: 63.5,
  h_m: 0.76,
  diametro_m: 0.051,
  A_m2: Math.PI / 4 * 0.051 ** 2,
  delta_m: 0.30,
});

export const DICITURA_BETA =
  "β — coefficiente di normalizzazione energetica DP/SPT, stato bozza. Rapporto tra il lavoro specifico nominale per colpo " +
  "della prova DP e quello della prova SPT di riferimento. Le masse delle aste e dell'incudine non sono incluse né nella DP " +
  "né nella SPT. L'ipotesi di uguale resistenza dinamica tra punta conica DP e campionatore SPT è un'assunzione di " +
  "normalizzazione, non una misura. Il valore non è una conversione normativa NDP→NSPT e non deve essere utilizzato come N_SPT,eq.";

export const RIFERIMENTI_BETA = [
  "Formula: EN ISO 22476-2, Allegato E (informativo), eq. E.3, con m′ = 0 in entrambe le prove: β = [m·g·h/(A·δ)]_DP / [m·g·h/(A·δ)]_SPT.",
  "Prova SPT di riferimento: AGI 1977, §8.1 — maglio 63,5 kg, caduta 0,76 m, campionatore Ø esterno 51 mm (A = 20,43 cm²), avanzamento 0,30 m.",
  "Test numerico interno: controlla il codice, non convalida la formula.",
];

const DATI = [["m_maglio_kg", "massa del maglio"], ["h_caduta_m", "altezza di caduta"], ["A_punta_m2", "area della punta"], ["passo_m", "passo di misura"]];
const pos = (x) => typeof x === "number" && Number.isFinite(x) && x > 0;
const lavoro = (m, h, A) => (m * G * h) / A / 1000; // kJ/m² per colpo

/** β dello strumento della prova. Restituisce { ok, beta, lavoro_DP_kJ_m2, lavoro_SPT_kJ_m2, motivo }. */
export function calcolaBeta(s) {
  const st = s ?? {};
  const mancanti = DATI.filter(([k]) => !pos(st[k])).map(([, nome]) => nome);
  const S = SPT_RIFERIMENTO, lavoro_SPT_kJ_m2 = lavoro(S.m_kg, S.h_m, S.A_m2);
  if (mancanti.length) return { ok: false, beta: null, lavoro_DP_kJ_m2: null, lavoro_SPT_kJ_m2, motivo: `manca: ${mancanti.join(", ")}` };
  const lavoro_DP_kJ_m2 = lavoro(st.m_maglio_kg, st.h_caduta_m, st.A_punta_m2);
  const beta = (lavoro_DP_kJ_m2 / st.passo_m) / (lavoro_SPT_kJ_m2 / S.delta_m);
  return { ok: true, beta, lavoro_DP_kJ_m2, lavoro_SPT_kJ_m2, motivo: null };
}
