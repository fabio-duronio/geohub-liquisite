# Metodo di calcolo

Equazioni implementate nel motore (`motore/liquisite.js`), con la fonte di ciascuna. Tutte sono state lette sulle pagine delle pubblicazioni originali; le pagine indicate sono quelle stampate.

[← Torna al README](../README.md)

## Quadro normativo

- **NTC 2018, §7.11.3.4**: esclusione della verifica (§7.11.3.4.2, quattro criteri, nessun criterio sulla magnitudo); metodo storico-empirico; coefficiente di sicurezza come rapporto tra resistenza disponibile e sollecitazione; **nessun valore minimo** di FS.
- **Circolare n. 7/2019, C7.11.3.4** (S.O. n. 5 alla G.U. n. 35 dell'11/02/2019, pag. 243): verifiche puntuali (CSR e CRR) e globali; con più metodi si adotta il più cautelativo salvo motivazione; valori caratteristici; procedure valide per piano campagna sub-orizzontale; l'adeguatezza del margine è valutata e motivata dal progettista.

## Principio

Ogni metodo è un **blocco chiuso**: usa solo le proprie funzioni (rd, normalizzazione della resistenza, Kσ, MSF o KMw, correzione per i fini). Una correlazione va usata con lo stesso quadro di analisi con cui è stata ricavata (Boulanger & Idriss 2014, pag. 8).

Grandezza comune: CSR = 0,65 · (a_max/g) · (σ_v/σ'_v) · r_d, con a_max in superficie e r_d del metodo.

## Boulanger & Idriss (2014) — SPT

| Grandezza | Formula | Fonte |
|---|---|---|
| N₆₀, (N₁)₆₀ | (N₁)₆₀ = C_N · C_E · C_R · C_B · C_S · N_m; C_E = ER_m/60 %; C_B = C_S = 1 con procedure standard | I&B 2010, Eq. 2.3, pag. 5 |
| C_R | 0,75 / 0,80 / 0,85 / 0,95 / 1,00 per aste < 3 / 3–4 / 4–6 / 6–10 / 10–30 m (aste = sporgenza + profondità) | I&B 2010, pag. 9 (da Youd et al. 2001) |
| r_d | exp[α(z) + β(z)·M]; α = −1,012 − 1,126·sin(z/11,73 + 5,133); β = 0,106 + 0,118·sin(z/11,28 + 5,142) | B&I 2014, Eq. 2.14 |
| C_N | (P_a/σ'_v)^m ≤ 1,7; m = 0,784 − 0,0768·√(N₁)₆₀cs, (N₁)₆₀cs ≤ 46; iterativo | Eq. 2.15a, 2.15c |
| Δ(N₁)₆₀ | exp[1,63 + 9,7/(FC + 0,01) − (15,7/(FC + 0,01))²] | Eq. 2.23 |
| K_σ | 1 − C_σ·ln(σ'_v/P_a) ≤ 1,1; C_σ = 1/(18,9 − 2,55·√(N₁)₆₀cs) ≤ 0,3 | Eq. 2.16a, 2.16c |
| MSF | 1 + (MSF_max − 1)·[e^(−M/4) − e^(−7,5/4)]/[e^(−5,25/4) − e^(−7,5/4)] ≤ MSF_max; MSF_max = 1,09 + ((N₁)₆₀cs/31,5)² ≤ 2,2 | Eq. 2.18, 2.21; limite: App. A pag. 126, Fig. 2.6 |
| CRR (M 7,5; 1 atm) | exp[N/14,1 + (N/126)² − (N/23,6)³ + (N/25,4)⁴ − 2,8], N = (N₁)₆₀cs | Eq. 2.25 |
| FS | CRR · MSF · K_σ / CSR | Eq. 2.7 |

La relazione probabilistica da SPT degli stessi autori (Boulanger & Idriss 2012a) non è inclusa: per questo metodo la PL non è calcolata.

### Prova DP convertita da SoilSite (dalla 1.2, motore 0.6.0)

Ingresso di N₆₀,E da una prova penetrometrica dinamica (DP) elaborata in GeoHub-SoilSite, in bozza: stima di confronto, non una SPT misurata. Scelte approvate da Fabio il 15/12/2026 (scheda LiquiSite 1.2, S1–S10).

| Passo | Formula | Fonte |
|---|---|---|
| β (per prova) | β = [m·g·h/(A·δ)]_DP / [m·g·h/(A·δ)]_SPT, con m′ = 0 nella DP e nella SPT (convenzione C1); SPT di riferimento 63,5 kg, 0,76 m, Ø 51 mm, 0,30 m | EN ISO 22476-2, Allegato E, eq. E.3; AGI 1977, §8.1 |
| N_SPT,eq | β · N (N grezzo della lettura; valore solo se il tratto coincide con il passo entro 1 mm) | come sopra (SoilSite) |
| N₆₀,E | N_SPT,eq · E_R / 60, con l'E_R del penetrometro DP dichiarato in SoilSite (origine e motivazione obbligatorie) | Skempton (1986), eq. 8 |
| N₆₀ in LiquiSite | N₆₀ = N₆₀,E; C_E, C_B, C_R e C_S non si applicano | scelta S6 |
| resto del metodo | C_N iterativo, Δ(N₁)₆₀, r_d, K_σ, MSF, CRR e FS come nella tabella sopra | B&I 2014 |

- β, N_SPT,eq e N₆₀,E sono calcolati dal codice di SoilSite 1.0.0, copiato invariato in `vendor/soilsite-1.0.0` (impronte SHA-256 nella verifica `verifica_soilsite.mjs`). LiquiSite non ripete le formule.
- Si prende N₆₀,E e non (N₁)₆₀,E: la normalizzazione a 100 kPa è una sola, quella iterativa del metodo (Eq. 2.15a, 2.15c), non anche il C_N di Youd & Idriss (2001) usato da SoilSite.
- L'E_R del penetrometro DP applicato a N_SPT,eq è un'ipotesi di progetto; correzioni per aste, campionatore e foro non applicate; la validità delle correlazioni SPT per la punta conica non è generalmente provata (AGI 1977, §8.2.1).
- L'attrito laterale sulle aste della DP, non misurato né corretto, aumenta N e quindi N₆₀,E e FS (verso non cautelativo); la EN ISO 22476-2 prevede la misura della coppia di rotazione delle aste per valutarlo.
- Punti con (N₁)₆₀cs > 37 (oltre il campo della correlazione, soglia di LiquiSite): con la DP convertita sono «non valutati», non «non liquefacibili». È una scelta di rappresentazione legata alla conversione, non un giudizio di sicurezza: in IL contano 0 nel minimo e come liquefacibili (F = 1) nel massimo. Stampa e risultati riportano la sensibilità: di quanto cambierebbe IL se fossero trattati come liquefacibili (decisione di Fabio del 15/12/2026).
- Solo Boulanger & Idriss (2014): Cetin et al. (2018) applica correzioni proprie e dà la PL. PL non calcolata.
- Tensioni, FC e falda di progetto vengono dallo scenario di LiquiSite; la falda al momento della prova è riportata solo come informazione.
- Criterio 3 (§7.11.3.4.2) non applicabile: la soglia (N₁)₆₀ > 30 riguarda la SPT misurata.
- Indice IL: ogni lettura rappresenta il tratto fino a metà distanza dalle letture adiacenti, entro lo strato che la contiene (come per la SPT).
- Strato di una lettura (SPT e DPEQ, dalla 1.2): la z è il fondo del tratto contato, quindi la lettura appartiene allo strato che contiene il tratto, intervallo (da, a]; il tetto del primo strato resta del primo strato. Vale per FC, limiti di strato in IL, criterio 3 ed esclusioni motivate. Per CPT e V_s resta [da, a).
  Per la SPT la regola vale solo se z è la quota di fine prova (fondo dei 30 cm contati): esempio, certificato «SPT 6,00–6,45 m» → z = 6,45 m. Con la quota di inizio prova una prova vicina a un confine può essere attribuita allo strato sbagliato; la guida all'importazione e l'assunzione su IL lo dichiarano.
- Criterio 3 con la DP convertita: in interfaccia e in stampa è «non applicabile», con il motivo; «non pertinente» resta riservato agli strati sopra la falda di verifica o oltre 20 m.
- All'apertura del progetto si controlla che ogni N₆₀,E salvato sia uguale a β · N · E_R/60 con i valori della provenienza: un file modificato a mano si rifiuta e la prova va reimportata.
- In stampa la provenienza riporta strumento DP (classe, maglio, caduta, area, passo, rivestimento), β e, per ogni lettura, N grezzo → N₆₀,E: il valore si ricostruisce dalla relazione.

## Boulanger & Idriss (2014) — CPT (punta elettrica, piezocono e punta meccanica)

| Grandezza | Formula | Fonte |
|---|---|---|
| q_t | q_c + (1 − a_r)·u₂ | Eq. 2.3 |
| I_c | [(3,47 − log Q)² + (1,22 + log F)²]^0,5; Q = [(q_t − σ_v)/P_a]·(P_a/σ'_v)^n; F = f_s/(q_t − σ_v)·100 | Eq. 2.26–2.28 |
| n | 1,0 se I_c > 2,6; altrimenti 0,5 se I_c ricalcolato ≤ 2,6; 0,75 se I_c oscilla attorno a 2,6 | Robertson & Wride 1998, pag. 449, Fig. 12 |
| FC (se non misurato) | 80·(I_c + C_FC) − 137, tra 0 e 100 % | Eq. 2.30 |
| C_N | (P_a/σ'_v)^m ≤ 1,7; m = 1,338 − 0,249·q_c1Ncs^0,264, q_c1Ncs tra 21 e 254; iterativo | Eq. 2.15a, 2.15b |
| Δq_c1N | (11,9 + q_c1N/14,6)·exp[1,63 − 9,7/(FC + 2) − (15,7/(FC + 2))²] | Eq. 2.22 |
| K_σ | C_σ = 1/(37,3 − 8,27·q_c1Ncs^0,264) ≤ 0,3 | Eq. 2.16b |
| MSF_max | 1,09 + (q_c1Ncs/180)³ ≤ 2,2 | Eq. 2.20 |
| CRR (M 7,5; 1 atm) | exp[q/113 + (q/1000)² − (q/140)³ + (q/137)⁴ − 2,80], q = q_c1Ncs | Eq. 2.24 |
| P_L | Φ{−[q/113 + (q/1000)² − (q/140)³ + (q/137)⁴ − 2,60 − ln(CSR_M=7,5,σ'v=1)]/0,20} | Eq. 5.26, pag. 78 |

Il FS deterministico = 1 corrisponde a P_L ≈ 16 % (pag. 78–80). Con I_c oltre la soglia (2,6 di base; 2,4 o 2,8 per l'analisi di sensibilità, pag. 99) il metodo **non si applica** al punto (stato `non_applicabile`, codice `IC_OLTRE_SOGLIA`): non è un'esclusione ai sensi del §7.11.3.4.2 e non dimostra l'assenza di problemi ciclici nei terreni fini.

**Oltre il campo della correlazione per addensamento** (audit v1.0.0, B1; scelta di LiquiSite approvata il 25/11/2026). Gli autori non fissano un limite superiore di validità delle curve del CRR (Eq. 2.24–2.25): oltre un certo addensamento l'esponenziale cresce senza limite (FS fino a 10²¹² e, al rifiuto, overflow numerico). Con q_c1Ncs > 211 (CPT) o (N₁)₆₀cs > 37 (SPT) il punto si dichiara non liquefacibile per addensamento: stato `non_applicabile`, codice `OLTRE_CAMPO_ADDENSAMENTO`, CRR, FS e P_L non calcolati; resistenza normalizzata e domanda sismica restano in tabella, nei grafici e nel criterio 3 della verifica preliminare. Indice IL: F = 0; cedimento: ε_v = 0; spessore riportato a parte. Le soglie sono i valori a cui gli autori limitano già C_σ ≤ 0,3 (Eq. 2.16b–c, pag. 11); alla soglia CRR7,5 = 3,72 (CPT) e 1,75 (SPT); nella banca dati CPT nessun caso con liquefazione supera q_c1Ncs ≈ 163 (Tab. 3.1). Non è un'esclusione ai sensi del §7.11.3.4.2.

Tipo di prova: `CPTE` (punta elettrica senza misura di u, q_t = q_c) o `CPTU` (piezocono, u₂ obbligatoria; a_r = 0,8 se non indicato, segnalato come assunzione). `CPTM` (punta meccanica, qt = qc): vedi la correzione di Facciorusso et al. (2017) qui sotto; senza correzione la CPT meccanica sottostima la suscettibilità (volume CNR-CentroMS 2024, pag. 27).

**CPT a punta meccanica: correzione di Facciorusso, Madiai, Vannucchi (2017)** (Bull. Earthquake Eng. 15(9), 3505–3528, Eq. 2 e 3):

- qc1Ncs,m(c) = 0,0260 · qc1Ncs,m^1,5611 + 49,6590 (σ = 10,00; R² = 0,8651), applicata a qc1Ncs calcolato con B&I 2014 dai dati meccanici grezzi (Ic non corretto nella stima di FC). CRR, Cσ e MSFmax usano il valore corretto.
- Ic,m(c) = 0,9464 · Ic,m (σ = 0,3054; R² = 0,7829), usata solo per la soglia di Ic (con soglia 2,6, circa 2,747 sul valore misurato).
- Sotto qc1Ncs,m ≈ 68,9 la correzione aumenta la resistenza (avviso «non cautelativa»); sotto 55 siamo fuori dai dati di taratura (avviso). PL non calcolata: non include l'incertezza della correzione.
- Il paper non descrive attribuzione di fs, peso delle aste, Ct né il calcolo di qc1Ncs dalle prove meccaniche: le convenzioni sono dichiarate in `docs/app.md`.
- Soglia di addensamento (qc1Ncs > 211, scelta di LiquiSite) confrontata con qc1Ncs corretto: con la CPTM il punto è oltre il campo solo per qc1Ncs misurato oltre circa 269.
- **Banda ±1σ sul FS** (scelta di LiquiSite, non degli autori, che propagano l'incertezza solo sugli indici): qc1Ncs corretto ∓ 10 (σ dell'Eq. 2), poi ricalcolo a cascata di Cσ/Kσ, MSFmax/MSF, CRR7,5 e CRR con lo stesso CSR; mai una variazione diretta del FS. FS centrale, IL, cedimento ed esito non cambiano. FS(+1σ) «oltre il campo» se qc1Ncs + 10 supera 211; con qc1Ncs centrale oltre 211 il punto resta oltre il campo e non ha banda. Nessuna banda su Ic. Dicitura: «effetto di ±1σ della sola correzione CPTM; non è un intervallo di confidenza del FS».

## Cetin et al. (2018) — SPT

| Grandezza | Formula | Fonte |
|---|---|---|
| N₁,₆₀ | N · C_N · C_R · C_S · C_B · C_E; C_N = (P_a/σ'_v)^0,5 ≤ 2,0 | MethodsX, Eq. 6, Tab. 2 |
| C_R | 0,48 + 0,225·ln(d) per d ≤ 10 m; **1,0** per 10–30 m (vedi refusi). La fonte non indica una lunghezza minima delle aste: per d ≤ 0,118 m C_R ≤ 0 e il punto non si calcola (`non_applicabile`, codice `CR_NON_DEFINITO`; decisione del 25/11/2026). Sopra, formula come pubblicata: C_R basso abbassa N₁,₆₀ e il FS (cautelativo) | Tab. 2, pag. 1562 |
| C_S | 1 + N₁,₆₀/100, tra 1,10 e 1,30, solo per campionatori con alloggiamento per il rivestimento usati senza rivestimento | Tab. 2 |
| r_d | relazione di Cetin & Seed (2004) in funzione di d, M_w, a_max, V*_s,12 | MethodsX Eq. 26–27 |
| P_L | Φ{−[N₁,₆₀(1 + θ₁FC) − θ₆ ln CSR − θ₂ ln M_w − θ₃ ln(σ'_v/P_a) + θ₄FC + θ₅]/σ_ε} | SDEE Eq. 10 |
| CRR (P_L = 50 %) | exp{[N₁,₆₀(1 + θ₁FC) − θ₂ ln M_w − θ₃ ln(σ'_v/P_a) + θ₄FC + θ₅]/θ₆} | SDEE Eq. 11 |
| K_σ nel termine di tensione | −θ₃ ln(σ'_v/P_a) = θ₆ ln K_σ, con K_σ = (σ'_v/P_a)^(−θ₃/θ₆) limitato a 0,8–1,6: equivale al percorso «per parti» degli autori (Eq. 13–15) | SDEE Eq. 14, pag. 706 |
| Coefficienti | θ₁ 0,00167; θ₂ 27,352; θ₃ 3,958; θ₄ 0,089; θ₅ 16,084; θ₆ 11,771; σ_ε 2,95 | SDEE Tab. 7 |

FS = CRR/CSR corrisponde a P_L = 50 %. Limiti dichiarati: FC 5–35 %; K_σ 0,8–1,6, applicato nel calcolo di CRR e P_L con avviso `KSIGMA_LIMITATO` (relazione valida per σ'_v 0,25–1,8 atm, avviso `SVE_FUORI_CAMPO`); M_w 5,5–8,4; V*_s,12 ≤ 230 m/s nelle analisi di progetto.

## Kayen et al. (2013) — V_s (solo confronto)

| Grandezza | Formula | Fonte |
|---|---|---|
| V_s1 | V_s·(P_a/σ'_v)^0,25, con C_Vs ≤ 1,5 e P_a = 100 kPa | Eq. 2 |
| r_d | Cetin et al. (2004) | Eq. 4 |
| P_L | Φ{−[(0,0073·V_s1)^2,8011 − 1,946 ln CSR − 2,6168 ln M_w − 0,0099 ln σ'_v0 + 0,0028·FC]/0,4809}, σ'_v0 in kPa | Eq. 13 |
| CRR (P_L) | exp{[(0,0073·V_s1)^2,8011 − 2,6168 ln M_w − 0,0099 ln σ'_v0 + 0,0028·FC **+** 0,4809·Φ⁻¹(P_L)]/1,946} | Eq. 14 (segno corretto, vedi refusi) |
| FS | CRR(P_L = 15 %)/CSR | Eq. 16 |

**Tensione efficace oltre 180 kPa.** Le Eq. 13–14 contengono sempre il termine −0,0099·ln σ'_v0. Gli autori presentano CSR* con K_σ fissato a 1 (Eq. 15) perché la banca dati (siti entro 22 m e 180 kPa, media 60,2 kPa) non permette di valutare K_σ oltre 200 kPa (pag. 413–414). Il motore applica le Eq. 13–14 senza modifiche e segnala σ'_v0 > 180 kPa come fuori dalla banca dati.

**Oltre il campo della correlazione per addensamento** (audit v1.0.0, B1.c; scelta di LiquiSite approvata il 25/11/2026). Con V_s1 > 277 m/s (dopo C_Vs ≤ 1,5) il punto si dichiara non liquefacibile per addensamento: stato `non_applicabile`, codice `OLTRE_CAMPO_ADDENSAMENTO`, CRR, FS e P_L non calcolati; V_s1, r_d e CSR restano in tabella e nei grafici. Indice IL: F = 0, con spessore riportato a parte. La soglia corrisponde a CRR7,5 ≈ 2,0 (CRR a P_L 15 %, M_w 7,5, σ'_v0 100 kPa, FC 0: 2,02) ed è una scelta applicativa di LiquiSite, non un limite pubblicato dagli autori. Stato al 25/11/2026: il campo dei casi della banca dati degli autori (Tab. S1) non è riportato nel repository e non si cita, né a memoria né da altre fonti, come giustificazione della soglia; il confronto con la banca dati si rifà solo quando la tabella è disponibile e documentata nel repository. Il confronto è stretto: 277,00 si calcola, 277,01 no. FC e σ'_v0 spostano la soglia di circa 1 m/s. Non è un'esclusione ai sensi del §7.11.3.4.2.

## Refusi delle fonti e scelte adottate

- **Kayen et al. (2013), Eq. 14**: la versione editoriale stampa «− 0,4809·Φ⁻¹(P_L)». Invertendo l'Eq. 13 si ottiene «+», che è coerente con la Fig. 6 degli autori (V_s1 150 → CRR ≈ 0,10; 200 → ≈ 0,22, per P_L 15 %, M_w 7,5, σ'_v0 100 kPa, FC 0). Si usa «+».
- **Cetin et al. (2018), Tab. 2**: per aste di 10–30 m è stampato «C_R = 0,48»; si usa 1,0 (continuità con il primo ramo a 10 m; esempio degli autori, Tab. 3; valore di Youd et al. 2001). Nella stessa tabella la correzione dell'energia è stampata come «C_R = ER/60»: si intende C_E.
- **Boulanger & Idriss (2014), MSF**: si usa la forma esatta (Eq. 2.18); l'Eq. 2.19 ne è la versione con i termini fissi arrotondati. MSF_max è il valore massimo che l'MSF può assumere per un terremoto di piccola magnitudo, dominato da un solo impulso (App. A, pag. 126; §2.5, pag. 12) ed è assegnato a M = 5,25 (pag. 117 e 127, Eq. A.7); le curve della Fig. 2.6 (pag. 14) e A.17 (pag. 128) sono costanti sotto M = 5,25: sotto M = 5,25 l'MSF resta MSF_max (MSF ≤ MSF_max). Vale per CPT e SPT.

## Unità

Profondità in m dal piano campagna; tensioni in kPa (γ_w = 9,81 kN/m³, pressione idrostatica); q_c in MPa; f_s e u₂ in kPa; V_s in m/s; a_max in g; FC in %. P_a = 101,325 kPa per Boulanger & Idriss, 101,3 kPa per Cetin et al. (come negli autori), 100 kPa per Kayen et al.

## Altri moduli

- [Indice IL](indice-il.md) (Iwasaki, Tokida e Tatsuoka 1981): `motore/indici.js`.
- [Cedimento post-sismico](cedimenti.md) (Zhang et al. 2002): `motore/cedimenti.js`.
- Carta di comportamento del terreno: zone 2–7 da I_c secondo Robertson & Wride (1998), Tab. 1, pag. 450; le zone 1, 8 e 9 non sono rappresentate perché I_c non vi si applica. È uno strumento di lettura e non entra nel calcolo.

La validazione è descritta in [Validazione](validazione.md).

## Esclusione della verifica (NTC 2018 §7.11.3.4.2)

Basta un criterio soddisfatto. L'app scrive «verifica omessa ai sensi del §7.11.3.4.2, criterio n», mai «terreno non liquefacibile», e mostra il margine con cui ogni criterio è soddisfatto.

| # | Criterio | Calcolo |
|---|---|---|
| 1 | a_max in campo libero < 0,1 g | confronto diretto; se non soddisfatto, la Circolare (C7.11.3.4) chiede di approfondire le indagini per gli altri tre criteri |
| 2 | falda media stagionale > 15 m, p.c. sub-orizzontale, fondazioni superficiali | le tre condizioni insieme |
| 3 | sabbie pulite con (N₁)₆₀ > 30 o q_c1N > 180 | normalizzazione del metodo scelto riportata a 100 kPa solo per questo criterio (vedi sotto), dichiarata in stampa; avviso se il valore supera la soglia di meno del 10 % (scelta di LiquiSite). Copertura e «sabbia pulita» (decisione D5 del 25/11/2026, scelte applicative di LiquiSite, non prescrizioni delle NTC): tolleranza fissa tra prove di 1,5 m (SPT) o 0,25 m (CPT), tra tetto saturo e prima prova, tra prove consecutive e tra ultima prova e letto; un intervallo oltre tolleranza rende il criterio non soddisfatto e i tratti scoperti non sono considerati sicuri. «Sabbia pulita» contraddetta dai dati (FC > 5 %; CPT senza FC misurato: Ic > 1,775, FC ≈ 5 % da B&I 2014 Eq. 2.30 con C_FC = 0, valore centrale, incertezza di ±0,29 su Ic non considerata) → non soddisfatto, senza deroga |
| 4 | curva granulometrica esterna ai fusi della Fig. 7.11.1 ((a) U_c < 3,5; (b) U_c > 3,5) | vedi sotto |

### Criterio 3: rinormalizzazione a 100 kPa (dalla 1.3, scelta di LiquiSite)

Le NTC indicano la normalizzazione a 100 kPa. Solo per il confronto del criterio 3, con lo stesso esponente m del punto (FS, CRR, IL e cedimenti non cambiano):

- SPT: (N₁)₆₀,₁₀₀ = (N₁)₆₀ · C_N,100 / C_N;
- CPT: q_c1N,100 = q_c1N · (P_a/100) · C_N,100 / C_N;
- C_N,100 = min((100/σ'_v)^m; C_max). Boulanger & Idriss: m dalle Eq. 2.15b/c con il valore a convergenza, C_max = 1,7; Cetin et al.: m = 0,5, C_max = 2,0, C_S invariato.

Con P_a = 101,325 kPa la rinormalizzazione a 100 kPa di tutta la formula aumenta q_c1N di circa 0,3–1,0 % dove C_N non è limitato (circa 0,85–0,9 % vicino alla soglia 180) e fino a 1,3 % dove C_N è al limite 1,7; l'esclusione diventa quindi leggermente più facile per la CPT. Per la SPT lo stesso criterio riduce (N₁)₆₀ di circa 0,3–1,0 % dove C_N non è limitato. È una scelta del software, applicata con la stessa definizione a CPT e SPT.

### Soglie che escludono punti e soglia di «sabbia pulita»

- q_c1Ncs > 211, (N₁)₆₀cs > 37 e V_s1 > 277 m/s come esclusioni dal calcolo (F(z) = 0, ε_v = 0; DP convertita: «non valutato») sono scelte di LiquiSite: in Boulanger & Idriss (2014) 211 e 37 limitano solo C_σ; 277 non compare in Kayen et al. (2013).
- I_c = 1,775 (FC = 5 %, Boulanger & Idriss 2014, C_FC = 0) è meno cautelativa di I_c = 1,64 (Robertson & Wride 1998, Eq. 6–7). La soglia non cambia con il C_FC dello scenario.

### Ipotesi dichiarate (dalla 1.3)

- K_α = 1,0: valido per campo libero e p.c. sub-orizzontale; non per pendii, rilevati o terreni con tensioni tangenziali statiche significative.
- a_max/g: con provenienza «pericolosità di base» l'app avvisa, senza bloccare, se |a_max − (a_g/g)·S_S·S_T| supera max(0,002; 2 %) o se i due valori stanno ai lati opposti di 0,1 g.
- Strati liquefacibili (almeno un punto con FS minore del FS di riferimento, scelta di LiquiSite): avviso di confermare la categoria di sottosuolo (NTC 2018, §3.2.2, Tab. 3.2.II; v. anche Circolare C3.2.2).

### Fusi della Fig. 7.11.1

Il testo ufficiale (D.M. 17/01/2018, S.O. n. 8 alla G.U. n. 42 del 20/02/2018, pag. 280) riporta i fusi solo come immagini (605 × 395 e 605 × 405 pixel). Le coordinate in `dati/fusi-ntc2018.json` sono ricavate con `strumenti/digitalizza_fusi.py`:
- calibrazione sugli assi della figura (decadi del diametro ogni 95 pixel circa; passante dallo 0 al 100 %);
- inseguimento di ciascuna curva dal basso verso l'alto e campionamento a passante intero dal 2 al 98 %;
- risoluzione: 1 pixel ≈ 0,0105 decadi di d e ≈ 0,35 % di passante; spessore delle curve ≈ 3 pixel.

Curva granulometrica: coppie [d mm, passante %] con d > 0, passante tra 0 e 100, almeno 2 punti, nessun diametro ripetuto, passante non decrescente al crescere di d. I dati errati sono rifiutati (`input_non_valido`), mai scartati in silenzio.

Confronto: nel tratto comune di passante (2–98 %) curva e limiti sono spezzate nel piano (passante, log d); si valutano tutti i vertici della curva e tutti i vertici dei limiti che cadono nel tratto, quindi il confronto è esatto. Un punto è «dentro» o «fuori» dal fuso solo se dista dal limite più della **tolleranza di 0,03 decadi** di d (circa lo spessore della curva nella figura); altrimenti è «sul bordo». Il passaggio da «fuori lato fine» a «fuori lato grosso» è un attraversamento del fuso.
- tutti i punti fuori, dallo stesso lato → l'app propone «criterio soddisfatto», ma solo se la curva copre il passante **almeno dal 10 % al 90 %** (scelta prudenziale di LiquiSite, non requisito normativo); con copertura minore lo stato è `dati_insufficienti` e non si propone l'esclusione;
- almeno un confronto interamente dentro → propone «non soddisfatto»;
- altrimenti la curva tocca o interseca il fuso → **nessuna proposta**.

In ogni caso l'app disegna la curva sui fusi e il geologo **conferma o corregge** l'esito con motivazione. U_c = D₆₀/D₁₀ è interpolato su scala logaritmica; se non è determinabile o vale esattamente 3,5 la curva si confronta con entrambi i fusi e la proposta «soddisfatto» richiede che sia esterna a tutti e due.

## Convenzione dei risultati del motore

Ogni funzione restituisce un oggetto con `stato`; FS, CRR, CSR e P_L sono utilizzabili solo con `calcolato`.

| Stato | Significato |
|---|---|
| `calcolato` | calcolo riuscito, eventualmente con avvisi |
| `input_non_valido` | dato impossibile o di tipo errato; `errori: [{campo, codice, motivo}]` |
| `dati_insufficienti` | manca un dato necessario (es. u₂ di una CPTU, f_s nullo) o la copertura della curva non basta |
| `non_applicabile` | il metodo o LiquiSite non si applicano al punto: `AMAX_NULLA`, `OLTRE_LIMITE_APP` (z > 20 m), `NON_SATURO` (u = 0, grandezze in `diagnostica`), `IC_OLTRE_SOGLIA`, `OLTRE_CAMPO_ADDENSAMENTO` (B&I 2014: q_c1Ncs > 211 o (N₁)₆₀cs > 37, grandezze di normalizzazione nel risultato) |
| `non_convergente` | iterazione non convergente; dettagli in `convergenza` e `diagnostica` |
| `errore_numerico` | una grandezza calcolata non è un numero finito |

Distinzione tra dato impossibile e dato fuori dal campo di calibrazione: il primo dà `input_non_valido`; il secondo prosegue il calcolo con un avviso `fuori_campo` (es. M_w fuori 5,5–8,4 per Cetin, FC limitato a 5–35 %, σ'_v0 oltre la banca dati di Kayen).

Avvisi: `{codice, tipo, messaggio}` con tipo `fuori_campo` (limite del metodo), `limite_app` (scelta di LiquiSite), `assunzione` (valore predefinito), `nota`.

Profondità: il limite di 20 m è di LiquiSite. L'avviso sull'incertezza di r_d oltre circa 10 m è solo di Boulanger & Idriss (2014, pag. 9) e si applica solo ai due metodi B&I.

Precondizione di saturazione: il punto deve essere sotto la falda di verifica. La posizione rispetto alla falda la stabilisce il profilo (`app/profilo.js`) con le tensioni del motore; il motore controlla inoltre che u = σ_v − σ'_v sia positiva.

Iterazioni (B&I SPT e CPT, Cetin con campionatore senza rivestimento): arresto quando la variazione assoluta tra due passi è < 10⁻⁹; massimo 100, 200 e 50 passi (modificabile con `opz.maxIterazioni`). Il risultato riporta `convergenza: {convergente, numeroIterazioni, residuoFinale, tolleranza, maxIterazioni}`.

- **Strati esclusi motivatamente (IL e cedimento)**: F = 0 dichiarato nello strato (anche dove ci sono prove) e εv = 0; IL_min e IL_max non cambiano per quei tratti; spessore escluso distinto dai tratti senza risultato. Convenzione applicativa di GeoHub, non un'esclusione ai sensi del §7.11.3.4.2. Con SPT lo strato è escluso per intero.
