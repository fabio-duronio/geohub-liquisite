// Assegnazione delle letture agli strati (specifica approvata il 02/12/2026). Nessuna interfaccia.
// Convenzione di SoilSite (tratto unico, decisione del 03/12/2026, supera quella del 02/12): z è il fondo del
// tratto in cui sono contati i colpi; il tratto inizia alla profondità della riga immediatamente precedente,
// di qualunque stato (valida, preforo, rifiuto, mancante). Prima riga: inizio = max(0; fondo del preforo), dove
// il fondo del preforo è la profondità massima delle letture «preforo»; senza preforo l'inizio è 0.
// Dopo un rifiuto, il conteggio successivo riparte dalla profondità registrata del rifiuto (convenzione [V]).
// Lo stesso tratto è usato da profilo, colonna «Tratto», stampa e R_pd (Δ = lunghezza del tratto).
// Anomalie segnalate: tratto di lunghezza nulla; preforo più profondo della prima lettura valida
// (tratto non definito, lettura non assegnata).
// Il passo dichiarato è solo un controllo di coerenza. L'assegnazione si ricalcola e non si salva;
// si salva solo la scelta del geologo per le letture a cavallo (campo `assegnazione`).
// Falda e pesi di volume entrano solo nelle tensioni verticali (moduli/tensioni.js, v0.2), non nell'assegnazione.
const EPS = 1e-9;
const num = (x) => typeof x === "number" && Number.isFinite(x);
export const DICHIARAZIONE_RIFIUTO = "Dopo un rifiuto, il conteggio successivo riparte dalla profondità registrata del rifiuto.";
export const fmt = (x) => { let s = String(Math.round(x * 1000) / 1000); if (!s.includes(".")) s += ".0"; return s.replace(".", ","); };

/** Strati utilizzabili per l'assegnazione (intervallo completo e valido), ordinati per profondità. */
const stratiValidi = (p) => (p.strati ?? []).filter((s) => num(s.z_da_m) && num(s.z_a_m) && s.z_a_m > s.z_da_m)
  .sort((a, b) => a.z_da_m - b.z_da_m);

export function assegnaLetture(p) {
  const strati = stratiValidi(p), avvisi = [], righe = [];
  const passo = p.strumento?.passo_m;
  const valide = (p.letture ?? []).filter((r) => r.stato === "valida");
  if (valide.length && !num(passo)) avvisi.push("Strumento: passo non dichiarato; l'assegnazione usa il tratto tra letture valide consecutive.");
  if (valide.length && !strati.length) avvisi.push("Strati: nessuno strato dichiarato; le letture valide non sono assegnate.");
  for (let i = 1; i < strati.length; i++)
    if (strati[i].z_da_m - strati[i - 1].z_a_m > EPS)
      avvisi.push(`Strati: lacuna da ${fmt(strati[i - 1].z_a_m)} a ${fmt(strati[i].z_da_m)} m.`);

  const prefori = (p.letture ?? []).filter((r) => r.stato === "preforo" && num(r.z_m)).map((r) => r.z_m);
  const fondoPreforo = Math.max(0, ...prefori);
  let zRigaPrec = null, prima = true; // zRigaPrec: profondità della riga precedente (null = prima riga)
  for (const [indice, r] of (p.letture ?? []).entries()) {
    if (r.stato !== "valida") {
      righe.push({ indice, stato_assegnazione: "non_applicabile", strato: null, z_inizio: null, z_fine: null, opzioni: [] });
      if (num(r.z_m)) zRigaPrec = r.z_m; // riga non valida: il tratto successivo parte da qui
      continue;
    }
    const a = zRigaPrec === null ? fondoPreforo : zRigaPrec, b = r.z_m;
    const primaValida = prima; prima = false;
    if (num(b)) zRigaPrec = b;
    const riga = { indice, z_inizio: a, z_fine: b, stato_assegnazione: "non_assegnata", strato: null, opzioni: [] };
    righe.push(riga);
    const dove = `Lettura a ${fmt(b)} m`;
    if (primaValida && fondoPreforo > b + EPS) {
      riga.z_inizio = null;
      avvisi.push(`${dove}: prima lettura valida sopra il fondo del preforo (${fmt(fondoPreforo)} m), preforo più profondo della prima lettura; tratto non definito, lettura non assegnata.`);
      continue;
    }
    // tratto di lunghezza nulla: anomalia; la lettura non è assegnata e non entra mai nelle statistiche
    if (Math.abs(b - a) <= EPS) { avvisi.push(`${dove}: tratto di lunghezza nulla (inizio ${fmt(a)} m = fine); lettura non assegnata.`); continue; }
    if (num(passo) && Math.abs(b - a - passo) > 1e-6)
      avvisi.push(`${dove}: tratto ${fmt(a)}–${fmt(b)} m diverso dal passo dichiarato (${fmt(passo)} m).`);
    if (!strati.length) continue;

    const sovr = strati.filter((s) => Math.min(b, s.z_a_m) - Math.max(a, s.z_da_m) > EPS);
    if (!sovr.length) { avvisi.push(`${dove}: non assegnata (fuori dagli strati dichiarati).`); continue; }
    const s0 = sovr[0];
    if (sovr.length === 1 && s0.z_da_m <= a + EPS && b <= s0.z_a_m + EPS) {
      riga.stato_assegnazione = "assegnata"; riga.strato = s0.id; continue;
    }
    riga.stato_assegnazione = "a_cavallo";
    riga.opzioni = sovr.length === 1
      ? [{ id: s0.id, posizione: s0.z_da_m <= a + EPS ? "sopra" : "sotto" }]
      : sovr.map((s, k) => ({ id: s.id, posizione: k === 0 ? "sopra" : k === sovr.length - 1 ? "sotto" : "intermedio" }));
    const scelta = r.assegnazione ?? null;
    if (scelta === "esclusa") { riga.stato_assegnazione = "esclusa"; continue; }
    if (scelta !== null && riga.opzioni.some((o) => o.id === scelta)) { riga.stato_assegnazione = "scelta"; riga.strato = scelta; continue; }
    if (scelta !== null) avvisi.push(`${dove}: scelta salvata (strato ${scelta}) non più valida per il tratto ${fmt(a)}–${fmt(b)} m.`);
    avvisi.push(`${dove}: tratto ${fmt(a)}–${fmt(b)} m a cavallo di un limite di strato, fuori dalle statistiche finché non si sceglie lo strato o «esclusa».`);
  }
  return { righe, avvisi };
}

/** Elimina lo strato e riporta a null le scelte che lo indicavano; restituisce quante letture sono cambiate. */
export function eliminaStrato(p, id) {
  p.strati = (p.strati ?? []).filter((s) => s.id !== id);
  let n = 0;
  for (const r of p.letture ?? []) if (r.assegnazione === id) { r.assegnazione = null; n++; }
  return n;
}

/** Nuovo id di strato senza duplicati (massimo id numerico + 1). */
export const nuovoIdStrato = (strati) =>
  String(Math.max(0, ...strati.map((s) => Number(s.id)).filter((n) => Number.isInteger(n))) + 1);
