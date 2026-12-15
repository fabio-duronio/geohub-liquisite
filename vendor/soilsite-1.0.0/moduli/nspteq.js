// GeoHub-SoilSite — N_SPT,eq dichiarato da β, riferito all'energia teorica. STATO: bozza (solo interfaccia e test interni).
// Specifica approvata il 08/12/2026, claude/soilsite-nspteq-specifica.md.
// Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
//
// Fonte: EN ISO 22476-2, Allegato E (informativo), eq. E.3, p. 29, con m′ = 0 nella DP e nella SPT (convenzione C1, moduli/beta.js):
// a parità di q_d tra DP e SPT di riferimento (AGI 1977, §8.1), N_SPT,eq = β · N, con N grezzo della lettura.
// Riferito all'energia teorica di caduta libera: non è N60 e nessun rapporto E_R è applicato.
// Limite d'uso: AGI 1977, §8.2.1, p. 81 (validità delle correlazioni SPT per la punta conica non generalmente provata).
// Solo letture «valida» con N inserito; altrimenti valore null con motivo (mai 0 inventato). Nulla si salva né si stampa.
// D6 (approvata il 09/12/2026): β usa il passo dichiarato δ, N è contato sul tratto Δ della lettura (tratto unico di
// assegnaLetture): valore solo se |Δ − passo| ≤ 1 mm, stessa regola e stessi motivi di R_pd; nessun riscalamento di N.
import { calcolaBeta } from "./beta.js";
import { TOLLERANZA_PASSO_M, MOTIVI } from "./rpd.js";
import { assegnaLetture, fmt } from "../modello/strati.js";

const EPS = 1e-9;

// Dichiarazione: unica per N_SPT,eq, N60,E e (N1)60,E, in moduli/bozze.js (v0.4, specifica approvata il 10/12/2026).

const numero = (x) => typeof x === "number" && Number.isFinite(x);

/** N_SPT,eq per ogni lettura. Restituisce { beta, righe: [{ valore, motivo }] }. */
export function nsptEqLetture(p) {
  const b = calcolaBeta(p?.strumento);
  const ass = b.ok ? assegnaLetture(p).righe : [], passo = p?.strumento?.passo_m;
  const righe = (p?.letture ?? []).map((r, i) => {
    if (!b.ok) return { valore: null, motivo: `β non calcolata (${b.motivo})` };
    if (r?.stato !== "valida") return { valore: null, motivo: `lettura ${r?.stato ?? "senza stato"}` };
    if (!numero(r.N)) return { valore: null, motivo: "N da inserire" };
    const a = ass[i], Delta = a?.z_inizio == null ? null : a.z_fine - a.z_inizio;
    if (Delta === null || !(Delta > EPS)) return { valore: null, motivo: MOTIVI.tratto };
    if (Math.abs(Delta - passo) > TOLLERANZA_PASSO_M + EPS)
      return { valore: null, motivo: `${MOTIVI.passo} (Δ ${fmt(Delta)} m, passo ${fmt(passo)} m)` };
    return { valore: b.beta * r.N, motivo: null };
  });
  return { beta: b, righe };
}
