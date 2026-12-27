# Changelog

La versione dell'app e quella del motore di calcolo sono distinte: l'app è indicata in alto e nel piè di pagina della stampa insieme al motore.

## App 1.3.0 — 2026-12-25

Maturità dichiarata per metodo, avvisi sulle ipotesi e criterio 3 a 100 kPa (specifica approvata da Fabio il 25/12/2026). Motore invariato: FS, CRR, IL e cedimenti non cambiano.

- **Maturità per metodo** in cima alla pagina e in stampa; avviso fisso per la correzione CPTM, che nel README non è più indicata come metodo principale.
- **Criterio 3**: confronto con le soglie dopo rinormalizzazione a 100 kPa, solo per questo criterio. L'esito può cambiare per valori molto vicini a (N₁)₆₀ = 30 o q_c1N = 180.
- **Avvisi**: K_α = 1,0; coerenza di a_max/g con (a_g/g)·S_S·S_T; falda media stagionale più superficiale della falda di verifica; categoria di sottosuolo con strati liquefacibili.
- **Dati di sito facoltativi** (F₀, T*_C, categorie): formato del progetto 5 (letti 1–5). Senza compilarli la firma del rapporto non cambia; riga CSV nuova in coda all'intestazione.
- **Avvisi CPTM** a video e in stampa: I_c a 3 decimali e q_c1Ncs a 1 decimale (solo il testo mostrato; il calcolo e il CSV non cambiano).
- **Testi**: soglie di esclusione dei punti dichiarate come scelte di LiquiSite; I_c = 1,775 dichiarata meno cautelativa di 1,64; etichetta a_max/g; rimossi i nomi commerciali nei testi toccati.

### Dopo la 1.2.0, già in main (e1dc91e)
- Correzione di stile della casella di spunta nella tabella della stratigrafia.

## App 1.2.0 — 2026-12-15

Ingresso di N60,E da SoilSite (scheda LiquiSite 1.2, approvata da Fabio il 15/12/2026; correzioni dell'audit indipendente decise da Fabio lo stesso giorno). Motore di innesco 0.5.0 → 0.6.0 (ingresso N60 diretto in Boulanger & Idriss 2014 SPT): le formule non cambiano. La firma degli input comprende la versione del motore: i risultati calcolati con la 1.1.x risultano «non aggiornati» e vanno ricalcolati. Moduli IL (0.3.1), cedimenti (0.3.0) e ZS9 (1.2.1) invariati. Formato del progetto 3 → 4; `schema_version` del CSV invariato (2). Controlli al rilascio: 2087 (1762 JavaScript + 325 nel browser), tutti superati.

- **Importa da SoilSite (DP)**: si apre il file `.soilsite.json` di una prova DP; N60,E = N_SPT,eq · E_R/60 (Skempton 1986, eq. 8), con N_SPT,eq = β · N (EN ISO 22476-2, Allegato E, eq. E.3, convenzione C1), ricalcolato con il codice di SoilSite 1.0.0 copiato invariato in `vendor/soilsite-1.0.0` (impronte SHA-256 nelle verifiche). Si accetta solo una prova DP con E_R, origine e motivazione; CPTM, schemi diversi, file malformati o oltre 10 MB si rifiutano con il motivo; N negativo esclude la lettura con motivo esplicito. Anteprima con dichiarazione, provenienza, letture escluse con il motivo e prime letture; avviso se si reimporta una prova con un altro id.
- **Tipo di prova DPEQ** («DP convertita da SoilSite (N60,E, bozza)»): colonna N = N60,E, FC solo dagli strati dello scenario; provenienza salvata nel progetto (file, prova, strumento DP, β, N grezzo di ogni lettura, moduli, convenzione C1, E_R con origine e motivazione, data, impronta del file, letture escluse); si aggiorna solo reimportando il file. Nome del file e data dell'importazione non entrano nella firma: reimportare lo stesso file lascia i risultati aggiornati. Non disponibile nell'importazione CSV.
- **Calcolo**: solo Boulanger & Idriss (2014) da SPT con N60 = N60,E; C_E, C_B, C_R e C_S non applicati; restano C_N iterativo, Δ(N1)60, r_d, K_σ, MSF e CRR. Avviso «N60_DA_DP_CONVERTITA» su ogni punto, anche sopra falda; tensioni e falda dallo scenario. PL non calcolata; Cetin 2018 non ammesso.
- **Punti oltre il campo con la DP convertita** ((N1)60cs > 37): «non valutati», non «non liquefacibili»; scelta di rappresentazione legata alla conversione, non giudizio di sicurezza. In IL contano 0 nel minimo e come liquefacibili nel massimo; nota di sensibilità «se trattati come liquefacibili, IL cambierebbe di +X» nei risultati e in stampa.
- **Strato di una lettura SPT e DPEQ: intervallo (da, a]** (vale per entrambi i tipi): la z è il fondo del tratto contato, quindi una lettura sul confine appartiene allo strato sopra, in cui cade il suo tratto (prima allo strato sotto). Vale per FC, limiti di strato in IL, criterio 3 ed esclusioni motivate; il tetto del primo strato resta del primo strato. **Con la SPT cambiano FS e IL solo per le prove esattamente su un confine di strato**; l'esempio dimostrativo non cambia. CPT e V_s invariati ([da, a)).
- **Criterio 3** non applicabile alla prova DP convertita (la soglia (N1)60 > 30 riguarda la SPT misurata).
- **Dichiarazione** (con l'attrito laterale sulle aste, non cautelativo, e la misura della coppia prevista dalla EN ISO 22476-2) nel pannello della prova, sotto profili e tabelle, nel riepilogo, nei PNG e nel confronto (versione breve, scenari segnati «DP convertita, bozza»), in stampa (riquadro «Provenienza della prova (SoilSite)» con strumento, β, letture N grezzo → N60,E e letture escluse; FS minimo e IL marcati «bozza»; nota breve in ogni tavola; assunzione IL propria della DP) e nel CSV (riga in coda all'intestazione e colonna «N60,E (da SoilSite, bozza)»). Grandezze con i pedici nell'interfaccia e in stampa.
- **Stampa, assunzioni su FC** (difetto della 1.1.x, anche con la SPT): le assunzioni si raggruppano per codice e descrizione, quindi FC diversi per strato restano voci distinte (prima compariva solo il primo strato).
- **Verifiche**: nuove `verifica_soilsite.mjs` (impronte, importazione, file sporchi, formato 4, calcolo, confini di strato, punti non valutati e sensibilità di IL, criterio 3, CSV), `verifica_dpeq.py` (seconda implementazione indipendente della catena β → N60,E → tensioni → B&I 2014 su 301 casi) e, nel browser, `verifica_soilsite_browser.mjs` (dialogo, calcolo, profili, PNG, tabelle, confronto, stampa, CSV, salvataggio, riapertura e reimportazione); `verifica_formato.mjs`, `verifica_cptm_banda.mjs`, `verifica_il.mjs`, `verifica_casuale.mjs` e, nel browser, `verifica_cptm.mjs` aggiornate (formato 4, strato secondo il tipo di prova).
- **Testi**: «sintetico» sostituito da «dimostrativo» (pulsante in alto, schermata iniziale, avvisi, etichetta accanto alla prova, stampa e CSV, titolo e provenienza dell'esempio, README e documenti; già in main dopo la 1.1.1); nel README il confronto tra scenari è «fino a 6» (come dalla 1.1.1).
- **Versione**: app 1.2.0 e parametri `?v=` di `index.html` portati a 1.2.0.

### Correzioni dell'audit finale (15/12/2026; solo testi, messaggi e controlli di coerenza, nessuna formula cambiata)

Correzioni di testo:
- **Criterio 3 con la DP convertita**: «non applicabile», con il motivo, in interfaccia e in stampa (prima la stampa scriveva «non pertinente», che si riferisce a strati sopra falda o oltre 20 m).
- **Quota della SPT**: la guida all'importazione (avviso quando si sceglie il tipo SPT, con esempio «SPT 6,00–6,45 m» → z = 6,45 m) e l'assunzione su IL dichiarano che z è la quota di fine prova, cioè il fondo dei 30 cm contati, condizione della regola (da, a].
- **Guida all'importazione**: la sezione sulle prove DP indica «Importa da SoilSite (DP)» al posto di «percorso DPSH non supportato».

Migliorie:
- Stampa: pedici anche negli avvisi, nelle assunzioni, nelle etichette della provenienza e nei motivi delle letture escluse; FC degli strati con la virgola decimale (anche per gli altri tipi di prova); nelle tavole un rimando al §1 al posto di «Dichiarazione completa in stampa».
- Reimportazione da un file con un altro nome: «Provenienza dei dati» si aggiorna, salvo un testo scritto dal geologo.
- Apertura del progetto: ogni N60,E salvato deve essere uguale a β · N · E_R/60 con i valori della provenienza; un file modificato a mano si rifiuta con l'indicazione di reimportare la prova.
- File di SoilSite con un campo «tipo_prova» inatteso: messaggio chiaro, non più contraddittorio.

Rinviata (decisione di Fabio): **avviso per tratto contato a cavallo di un confine di strato** (miglioria 8). Serve una soglia che tenga conto della precisione delle quote; criterio da decidere in `docs/sviluppo.md`, «Rinvii decisi».

## App 1.1.1 — 2026-12-09

Correzioni e rifiniture di interfaccia. **Nessuna formula cambia e nessun risultato cambia**: motore di innesco (0.5.0), moduli IL (0.3.1), cedimenti (0.3.0) e ZS9 (1.2.1) invariati; la firma degli input non cambia, i risultati calcolati con la 1.1.0 restano «aggiornati». Formato del progetto (3) e `schema_version` del CSV (2) invariati. Controlli al rilascio: 1932 (1653 JavaScript + 279 nel browser), tutti superati.

- **Origine della M_w**: se con origine «proposta dalle zone ZS9» si scrive a mano una M_w diversa dalla proposta, l'origine passa a «Inserimento manuale» (prima restava «proposta ZS9» con un altro valore). La motivazione resta obbligatoria.
- **Provenienza di a_max in stampa e CSV**: cifre decimali minime (a_g/g 3, S_S e S_T 2), con zeri finali e senza togliere cifre inserite (es. «ag 0,200 g; SS 1,30; ST 1,00»).
- **Pannello Scenario**: a_max, spiegazione e provenienza nello stesso blocco, nell'ordine valore → origine → dati dell'origine a coppie (stato limite e T_R; S_S e S_T; app e versione) → nota.
- **Nota su FC**: FC è il passante al setaccio da 0,075 mm; se il certificato riporta il passante a un altro diametro (per esempio 0,063 mm) va letto sulla curva a 0,075 mm. Nel pannello Stratigrafia, nella guida all'importazione e in stampa sotto la tabella degli strati.
- **Confronto** fino a 6 scenari (prima 3): oltre i 4 colori le serie si distinguono per simbolo e tratteggio.
- **Filtro in «Tabelle»**: righe con FS < 1, FS sotto il riferimento o non calcolate, ed eventualmente un intervallo di profondità; solo a video, non salvato nel progetto; CSV e stampa restano completi.
- **Barra delle schede su schermo stretto**: sotto 720 px le schede vanno a capo invece di scorrere nascoste.
- **Intestazioni HTTP** (audit §4 punto 12): controllate sul sito pubblicato e documentate in `docs/sviluppo.md`; aggiunto `<meta name="referrer" content="no-referrer">`.
- **Verifiche**: nuovo, nel browser, `verifica_rifiniture.mjs` (23 controlli, 18 falliscono sulla 1.1.0); `verifica_amax.mjs` (4 nuovi controlli, 3 falliscono sulla 1.1.0, e testi attesi con gli zeri finali) e, nel browser, `verifica_applica_mw.mjs` (5 nuovi controlli sulla M_w scritta a mano); in `verifica_browser.mjs` il controllo dell'origine dopo una M_w scritta a mano segue il nuovo comportamento e Chromium ha il percorso alternativo degli altri test nel browser.
- **Versione**: app 1.1.1 e parametri `?v=` di `index.html` portati a 1.1.1.

## App 1.1.0 — 2026-12-01

CPT a punta meccanica con la correzione di Facciorusso, Madiai, Vannucchi (2017). Motore di innesco 0.4.0 → 0.5.0 (nuovo tipo di prova CPTM); i risultati dei tipi CPTE, CPTU, SPT e Vs non cambiano. La firma degli input comprende la versione del motore: i risultati calcolati con la 1.0.2 risultano «non aggiornati» e vanno ricalcolati. Moduli IL (0.3.1), cedimenti (0.3.0) e ZS9 (1.2.1) invariati. Controlli al rilascio: 1900 (1649 JavaScript + 251 nel browser), tutti superati.

- **Tipo di prova CPTM**: qc1Ncs e soglia di Ic corretti (Eq. 2 e 3); avvisi sulla correzione, sulla taratura e sulla classificazione incerta; PL non calcolata; criterio 3 non valutato; colonne «qc1Ncs misurato» e «Ic corretto» nelle tabelle.
- **Banda ±1σ sul FS** (solo CPTM): qc1Ncs corretto ∓ 10 con ricalcolo a cascata di Cσ/Kσ, MSFmax/MSF e CRR, CSR invariato; colonne «FS −1σ» e «FS +1σ» in tabella e CSV, riga al FS minimo in stampa, con la dicitura «effetto di ±1σ della sola correzione CPTM; non è un intervallo di confidenza del FS». FS(+1σ) «oltre il campo» se qc1Ncs + 10 supera 211. FS centrale, IL, cedimento ed esito invariati.
- **Soglia di addensamento 211 sul qc1Ncs corretto** per la CPTM; i punti oltre il campo riportano qc1Ncs misurato e Ic corretto.
- **Formato del progetto 3**: il writer scrive 3 (tipo CPTM); si leggono i formati 1–3. Una versione precedente che apre un file nuovo risponde «aggiorna l'app».
- **CSV**: riga «# CPT a punta meccanica» ultima dell'intestazione e colonne «qc1Ncs misurato», «Ic corretto», «FS −1σ», «FS +1σ» in fondo alla tabella; `schema_version` resta 2.
- **Guida all'importazione e documentazione** aggiornate: la CPT meccanica non è più «non supportata».
- **Verifiche**: nuovi `verifica_cptm.mjs`, `verifica_cptm_banda.mjs` (scritta prima del codice: falliva sulla 1.0.2) e `verifica_cptm.py` (controllo indipendente); `verifica_formato.mjs` aggiornata al formato 3; aggiornato un controllo di `verifica_robustezza.mjs`.
- **Versione**: app 1.1.0, motore 0.5.0 e parametri `?v=` di `index.html` portati a 1.1.0.

## App 1.0.2 — 2026-12-01

Metadati di a_max, formato del progetto 2, «Applica Mw», copia dei dati di sito tra scenari, evidenza dei punti CPT con f_s = 0 e correzioni di interfaccia e testi (PR #28–#35). **Nessuna formula cambia e nessun risultato cambia**: motore di innesco (0.4.0) e modulo cedimenti (0.3.0) invariati; modulo IL 0.3.0 → 0.3.1 e modulo ZS9 1.2.0 → 1.2.1 solo nei testi. La firma degli input dipende solo dal motore: i risultati calcolati con la 1.0.1 restano «aggiornati». Cambia la firma del rapporto, che comprende le versioni dei moduli e, se compilata, la provenienza di a_max. Controlli al rilascio: 1754 (1526 JavaScript + 228 nel browser), tutti superati.

- **Formato del progetto 2** (PR #29): `versioneFormato` sale a 2 e chi scrive scrive sempre 2. I file di formato 1 (1.0.0–1.0.1) si aprono come sono e al salvataggio successivo diventano formato 2. Un file di formato più recente si rifiuta con «aggiorna l'app» (cancello già presente nella 1.0.1); il progetto corrente non viene toccato. Nuovo `verifica_formato.mjs` (36 controlli; 12 falliscono sulla 1.0.1).
- **CSV con `schema_version`** (PR #29): la seconda riga del CSV è `# schema_version;2`; i CSV della 1.0.0–1.0.1 non hanno la riga e valgono «versione 1». Regola in `docs/sviluppo.md`: righe e colonne si aggiungono solo in coda all'intestazione, prima della tabella; ogni cambio di significato o di ordine incrementa la versione. In `verifica_profilo.mjs` due controlli cercano la riga «# Progetto» per intestazione e non per posizione.
- **Provenienza di a_max** (PR #30): nel pannello «Scenario» si dichiara da dove viene a_max: origine (inserita dall'utente, pericolosità di base con amplificazione di sito, risposta sismica locale, altro), stato limite, T_R, a_g/g su suolo A, S_S e S_T (per la risposta sismica locale: metodo e riferimento), app e versione GeoHub se il valore viene da lì, nota. Ogni origine tranne «altro» richiede tutti i suoi campi; «altro» richiede solo la nota. Se manca un campo, stampa e CSV riportano «altro – provenienza non documentata» (con l'eventuale nota), senza bloccare le uscite e senza toccare i dati inseriti. Nel CSV la riga `# Provenienza di a_max` segue le righe di intestazione della 1.0.1. Facoltativa nel file (`amaxMeta`, scritta solo se compilata); non entra nella firma degli input, entra nella firma del rapporto. LiquiSite non controlla la coerenza tra a_max e i dati di provenienza: va verificata dal geologo (`docs/app.md`). Nuovi `verifica_amax.mjs` (107 controlli) e, nel browser, `verifica_amax.mjs` (15).
- **Pulsante «Applica Mw»** nella scheda «Magnitudo M_w» (PR #33): assegna la proposta ZS9 allo scenario attivo (origine «proposta dalle zone ZS9»), con la stessa funzione del pannello «Scenario». È disattivato se la proposta non è disponibile. Con la motivazione dello scenario vuota non applica il valore e rimanda al pannello «Scenario», senza un secondo campo. Il controllo vale solo per questo pulsante: «Usa la proposta» e i nuovi scenari non cambiano; stampa e CSV restano bloccati senza motivazione. Nuovo, nel browser, `verifica_applica_mw.mjs` (19 controlli).
- **Copia dei dati di sito tra scenari** (PR #34): nel pannello «Scenario», «Copia dati di sito da…» copia da un altro scenario, anche di un'altra prova, stratigrafia, falda di verifica, esclusioni motivate degli strati e dati della verifica preliminare (falda media stagionale, piano campagna sub-orizzontale, fondazioni superficiali, curve, campioni e giudizi per strato). Non copia metodo, M_w, a_max con la provenienza, opzioni e note. Se lo scenario ha già strati, l'app chiede conferma indicando quanti ne sostituisce. Nel campo «Note e fonti dei parametri» si aggiunge la riga «Stratigrafia, falda ed esclusioni copiate dallo scenario «…» il gg/mm/aaaa». La copia è istantanea (le modifiche successive non si propagano) e lascia i risultati «non aggiornati», da ricalcolare. Nuovi `verifica_copia_scenari.mjs` (31 controlli) e, nel browser, `verifica_copia_scenari.mjs` (22).
- **Punti CPT con f_s = 0 kPa** (PR #35, decisione D6): il punto resta non calcolato (I_c non calcolabile; nessuna soglia minima di F_r, perché non ha fonte), ma i punti sotto falda in questa condizione sono contati e messi in evidenza sotto il FS minimo, che non li comprende; intervalli di profondità separati se non contigui. In stampa una riga dopo «FS minimo calcolato» («nessuno» se non ce ne sono); nel CSV la riga `# Punti con fs = 0 kPa non calcolati`, sempre presente con le CPT, ultima dell'intestazione (schema 2). I punti sopra falda non sono contati. Motore invariato. Nuovi `verifica_fs_zero.mjs` (19 controlli) e, nel browser, `verifica_fs_zero.mjs` (9); `verifica_amax.mjs` aggiornato alla nuova ultima riga dell'intestazione del CSV.
- **Pagina ferma sotto le viste a tutto schermo** (PR #28): con Progetto, Prove, Scenario, Stratigrafia o il dialogo di importazione aperti, la pagina sotto non scorre più con la rotella (prima la sua barra laterale si muoveva mentre il contenuto restava fermo); alla chiusura la posizione della pagina è intatta. Solo CSS (`html:has(dialog[open])`), con la classe `.vista-aperta` come ripiego per i browser senza `:has` (`app/ui.js`). Nuovo, nel browser, `verifica_scorrimento.mjs` (30 controlli; 8 falliscono sulla 1.0.1).
- **Modulo ZS9 1.2.1** da GeoHub-SismaSite v1.11.1 (PR #31): solo testi (tolta la data della decisione interna dal commento e dal testo del criterio per i siti esterni, resta «criterio applicativo di GeoHub»). Proposta della M_w invariata. Impronte dei file copiati aggiornate in `verifica_magnitudo.mjs`, versioni in `verifica_zs9.mjs`, `verifica_zs9.py` e `verifica_firma.mjs`.
- **Testi senza date interne** (PR #32): in `docs/app.md` e nell'assunzione `IL_LIMITE_STRATO` dell'indice IL tolte le date delle decisioni interne, mantenuta l'attribuzione a GeoHub («scelta di GeoHub»). Modulo IL 0.3.1, solo testo; controllo di `verifica_il.mjs` aggiornato.
- **Versione**: app 1.0.2 e parametri `?v=` di `index.html` portati a 1.0.2.

## App 1.0.1 — 2026-11-26

Correzioni dall'audit pre-rilascio (mandato del 24/11/2026). **I risultati cambiano in alcuni casi**: motore di innesco 0.3.0 → 0.4.0 (MSF di B&I 2014 limitato a MSFmax, Kσ di Cetin limitato a 0,8–1,6, C_R non definito con aste ≤ 0,118 m, punti oltre il campo per addensamento «non applicabili»); modulo IL 0.2.1 → 0.3.0 (tratti SPT ripartiti dentro lo strato, esclusione motivata di uno strato); modulo cedimenti 0.2.0 → 0.3.0 (εv = 0 oltre il campo per addensamento e negli strati esclusi). La versione dei moduli entra nelle firme: i risultati calcolati con la 1.0.0 risultano «non aggiornati» e vanno ricalcolati. Le correzioni di robustezza (stampa, bozza, controllo dei dati) non cambiano formule. Verifica dei rilievi in `docs/audit-liquisite-1.0.0.md`. Controlli al rilascio: 1466 (1333 JavaScript + 133 nel browser), tutti superati.

- **Stampa** (rilievi B6.1–B6.3): stampando dal browser (Ctrl+P / Cmd+P o menu) il rapporto si prepara ogni volta (`beforeprint`); prima la pagina era bianca. Con risultati assenti, non aggiornati o con dati da correggere (FS di riferimento, motivazione della Mw) si stampa un foglio «STAMPA NON VALIDA» con il motivo, mai il rapporto. Il rapporto si svuota dopo ogni stampa (`afterprint`), a ogni modifica degli input e a ogni ricalcolo: prima restava in pagina quello dell'ultima stampa e Ctrl+P poteva stampare risultati vecchi. Le tavole dei profili sono sempre le stesse per metodo (verifica, PL, IL e, con CPT, cedimenti), qualunque pannello sia aperto a video; il pulsante «Stampa / PDF» non cambia più scheda. Nuovo controllo nel browser `verifiche/browser/verifica_stampa.mjs` (23 controlli); `verifiche/esegui.mjs --browser` esegue tutti i file `verifiche/browser/verifica_*.mjs`; `npm run test:browser` (usato dal workflow) li esegue tutti con `--solo-browser`.
- **Bozza automatica e avviso in uscita** (rilievo B7): con modifiche non salvate in un file, chiudere o ricaricare la pagina chiede conferma; gli input del progetto (mai i risultati) si copiano nella memoria locale del browser e alla riapertura un riquadro propone di ripristinarli o eliminarli. La bozza passa dalla stessa validazione di un file, si cancella quando il progetto è salvato e non viene sovrascritta finché non si sceglie. Una scheda cancella solo la bozza scritta da lei. Nessun invio in rete. Nuovo controllo nel browser `verifiche/browser/verifica_bozza.mjs` (28 controlli).
- **Controllo dei dati dello scenario** (rilievi B5.1–B5.4): γ_sat minore di γ, o non maggiore di γ_w = 9,81 kN/m³, è ora un errore che impedisce il calcolo; prima era accettato. Con γ_sat > γ_w in ogni strato la tensione efficace è positiva a ogni profondità (controllo prima eseguito solo alla base della stratigrafia). Avvisi di unità, non bloccanti, per γ o γ_sat fuori da 11–27 kN/m³ e per a_max oltre 1 g: accanto ai campi, in «Avvisi e assunzioni», in stampa e nel CSV. Esempio: γ 1,85 e γ_sat 1,98 (g/cm³) con stratigrafia fino a 8 m davano FS 1,99 invece di 1,02 senza alcun messaggio; ora il calcolo è bloccato. Soglie operative dell'app, non normative.
- **File di progetto con profondità ripetute o non crescenti** (audit §4 punto 1): non vengono aperti, come già nell'importazione. Prima si aprivano e indice IL e cedimento risultavano non calcolabili.
- Nuove verifiche: `verifica_validazione.mjs` (31 controlli) e, nel browser, `verifica_dati.mjs` (11 controlli).
- **Identificativo stabile degli strati** (rilievo B4.3): i dati della verifica preliminare (curva granulometrica, campione, giudizio e motivazione del geologo) si collegano allo strato con `stratoId`, non più con le quote da–a. Prima bastava cambiare un confine (1,20 → 1,25 m) per farli sparire da interfaccia e stampa, lasciandoli orfani nel file. I file salvati in precedenza si aprono e si collegano per quote una sola volta, all'apertura. Una voce di uno strato eliminato non si riaggancia a uno strato nuovo con le stesse quote. L'identificativo non entra nel calcolo né nella firma degli input (la firma resta quella della 1.0.0). Formato del file compatibile: campi `id` degli strati e `stratoId` delle voci facoltativi. Nuove verifiche: `verifica_strati.mjs` (27 controlli) e, nel browser, `verifica_strati.mjs` (4); in `verifica_sicurezza.mjs` la motivazione della M_w è riconosciuta come testo libero (mostrata sempre con escape), come la motivazione del criterio 4.

### Correzioni conformi alla fonte (onda 2)

- **MSF di Boulanger & Idriss 2014 limitato a MSF_max** (rilievo B3.1, motore): l'Eq. 2.18 era applicata senza limite e sotto M_w = 5,25 superava MSF_max (M_w 4,5 e MSF_max 2,2: 2,776 invece di 2,2). Il rapporto definisce MSF_max come il valore massimo che l'MSF può assumere per un terremoto di piccola magnitudo, assegnato a M = 5,25 (App. A, pag. 117, 126 e 127; §2.5, pag. 12); le curve della Fig. 2.6 (pag. 14) sono costanti sotto M = 5,25. Effetto: per M_w < 5,25 FS e CRR al sito scendono (cautelativo), fino a −21 % a seconda di M_w e MSF_max (con MSF_max 1,1 / 1,8 / 2,2: M_w 5,0 −1,3 % / −6,2 % / −7,6 %; M_w 4,5 −4,2 % / −17,6 % / −20,7 %). Per M_w ≥ 5,25 nessun cambiamento. Corretta anche `verifiche/verifica_indipendente.py`, che replicava l'errore e quindi non poteva intercettarlo; i suoi casi casuali B&I ora comprendono M_w 4,0–7,8. Nuovi controlli in `verifica_motore.mjs` (7), che falliscono sul motore precedente.
- **Punti oltre il campo della correlazione per addensamento** (rilievi B1.a, B1.b, B1.d, B1.e; classe C, nessuna formula modificata): con Boulanger & Idriss 2014, q_c1Ncs > 211 (CPT) o (N1)60cs > 37 (SPT), il punto è dichiarato non liquefacibile per addensamento (`non_applicabile`, codice `OLTRE_CAMPO_ADDENSAMENTO`): niente CRR, FS e P_L; F = 0 nell'indice IL ed ε_v = 0 nel cedimento, con spessore e assunzione dichiarati. Soglie scelte da LiquiSite (approvate il 25/11/2026), non indicate dagli autori: sono i valori a cui gli autori limitano C_σ (Eq. 2.16); alla soglia CRR7,5 = 3,72 (CPT) e 1,75 (SPT). Prima: FS fino a 10²¹² in tabella e nel grafico (asse fino a 1,5·10¹⁰) e, al rifiuto, overflow numerico che rendeva il livello più addensato «senza risultato» (F = 1 nell'IL massimo, ε_v 5,80 % nel cedimento massimo). La resistenza normalizzata di questi punti resta in tabella, nei grafici e nel criterio 3 della verifica preliminare. Pannello «Domanda e resistenza» con asse fino a 1,0 e nota dei valori fuori scala. `verifica_riferimento.mjs` controlla anche che nelle 9 righe dell'esempio pubblicato con q_c1Ncs > 211 il CRR7,5 sia al tetto di 2,0 usato dagli estensori; `verifica_indipendente.py` applica la stessa soglia. Nuova verifica `verifica_addensamento.mjs` (30 controlli).
- **Kayen et al. (2013), V_s: soglia di addensamento** (rilievo B1.c, motore; classe C, nessuna formula modificata). Introdotta la soglia V_s1 > 277 m/s (dopo C_Vs ≤ 1,5): il punto è dichiarato non liquefacibile per addensamento (`non_applicabile`, codice `OLTRE_CAMPO_ADDENSAMENTO`, stesso stato di Boulanger & Idriss 2014), senza CRR, FS e P_L; F = 0 nell'indice IL, dichiarato e con spessore a parte. La soglia corrisponde a CRR7,5 ≈ 2,0 ed è una scelta applicativa di LiquiSite, non un limite pubblicato dagli autori. Il campo dei casi della banca dati degli autori (Tabella S1) non è documentato nel repository e non è citato come giustificazione: la soglia resta una scelta applicativa, da rivedere quando la tabella sarà disponibile. Prima: V_s 800 m/s dava CRR ≈ 8,4·10²⁹ e FS senza alcun avviso. Confronto stretto (277,00 si calcola, 277,01 no); FC e σ'_v0 spostano la soglia di circa 1 m/s. Nuovi controlli in `verifica_addensamento.mjs` (12; 42 in tutto); `verifica_indipendente.py` allineata.
- **K_σ di Cetin et al. 2018 limitato a 0,8–1,6** (rilievo B3.2, motore): il limite dell'Eq. 14 (SDEE, pag. 706, letto sull'immagine della pagina) era solo segnalato con un avviso; nel CRR e nella P_L (Eq. 10–11) il termine −θ₃ ln(σ'_v/P_a), pari a θ₆ ln K_σ, restava libero. Ora si usa K_σ limitato, come nel percorso «per parti» degli autori (Eq. 13–15), con l'avviso `KSIGMA_LIMITATO`. Effetto: nei primi metri sotto la falda (σ'_v < 0,247 atm, circa 25 kPa) CRR e FS scendono, cautelativo (a 0,5 m con falda al p.c. K_σ passa da 2,83 a 1,6: FS −43 %); oltre σ'_v ≈ 1,94 atm (circa 197 kPa) K_σ sale a 0,8, come prescritto dagli autori. Corretta anche `verifica_indipendente.py`, che replicava l'errore. Nuovi controlli in `verifica_motore.mjs` (7).
- **C_R di Cetin et al. 2018 con aste troppo corte** (rilievo B3.3, motore; classe C, decisione D4 del 25/11/2026): la Tab. 2 di MethodsX (pag. 1562, letta sull'immagine) dà C_R = 0,48 + 0,225·ln(d) senza lunghezza minima delle aste. Per d ≤ 0,118 m la formula dà C_R ≤ 0 e il motore restituiva N1,60 negativo come «calcolato»; ora il punto è «non applicabile» (codice `CR_NON_DEFINITO`) con un motivo che chiede la sporgenza delle aste. Nessuna altra soglia: sopra 0,118 m la formula resta come pubblicata (C_R basso abbassa N1,60 e il FS, effetto cautelativo). Il limite «aste ≥ 0,5 m, C_R ≥ 0,50» proposto dall'audit non è nella fonte. Nuovi controlli in `verifica_motore.mjs` (5); `verifica_indipendente.py` allineata.
- **Verifica preliminare, criterio 3: copertura delle prove e «sabbia pulita»** (rilievi B4.1–B4.2, `app/esclusione.js`; classe A, decisione D5 del 25/11/2026). Sono criteri di screening applicativi di LiquiSite, non tolleranze né prescrizioni delle NTC 2018. **Copertura:** prima la tolleranza era 1,5 volte il passo mediano della prova (strato saturo 0–20 m con SPT a 2 e 10 m: tolleranza 12 m, esito «verifica omessa ai sensi del §7.11.3.4.2, criteri 3–4» con 10 m non indagati). Ora è fissa e indipendente dal passo: 1,5 m per le SPT e 0,25 m per le CPT, tra il tetto saturo dello strato e la prima prova, tra ogni coppia di prove consecutive e tra l'ultima prova e il letto (o 20 m). Basta un intervallo strettamente oltre tolleranza perché il criterio 3 non sia soddisfatto per lo strato; i tratti scoperti sono identificati (nell'esempio: 0–2, 2–10 e 10–20 m) e riportati a parte in verifica preliminare, stampa e CSV, senza essere considerati sicuri. Prima il criterio restava «dati insufficienti»: ora è «non soddisfatto». **Sabbia pulita:** se la dichiarazione è contraddetta dai dati il criterio 3 non è soddisfatto, senza deroga, con un messaggio che suggerisce di dividere lo strato: con FC noto (dato della prova o della stratigrafia) FC > 5 % non è ammessa; con CPT senza FC misurato non è ammessa se Ic > 1,775 in almeno un punto saturo (FC ≈ 5 % da B&I 2014, Eq. 2.30 con C_FC = 0; valore centrale della stima di FC da Ic, l'incertezza di ±0,29 su Ic non è considerata); con CPT e FC misurato prevale il FC misurato; con SPT senza FC misurato nessun controllo. Prima: «sabbia pulita» con FC 35 % dava «verifica omessa» senza alcun avviso. Il criterio 4 e gli altri criteri non cambiano; l'esito della verifica preliminare non modifica FS, IL e cedimento. Nuova verifica `verifica_copertura.mjs` (46 controlli); in `verifica_preliminare.mjs` due controlli aggiornati alla nuova regola (prima «dati insufficienti»).
- **Demo sintetica e salvataggio della prova: comportamento coerente** (audit §4 punti 6 e 9, `app/ui.js`, `index.html`). «Demo sintetica» e «Esplora l'esempio» sono lo stesso comando e calcolano subito lo scenario attivo (prima la demo apriva il progetto senza risultati); gli altri scenari dell'esempio si calcolano quando si aprono (cambio di scenario o di prova), solo per le prove dichiarate di esempio. Dopo «Salva la prova» (o «Salva le modifiche») il dialogo di importazione si chiude e compare un avviso con il pulsante «Vai allo scenario», che apre la sezione Scenario come il pulsante «Scenario»; prima il dialogo restava aperto. Nessuna funzione nuova: «Applica Mw» e la copia di stratigrafia e falda tra scenari (punto 5) restano fuori, rinviate. Nuovo `browser/verifica_flusso.mjs` (9 controlli, falliscono sul codice precedente). Punto 4 (cedimento oltre 20 m): non riprodotto, il calcolo si ferma già a 20,00 m; aggiunti 3 controlli di non regressione in `verifica_cedimenti.mjs` (51).
- **Confronto tra scenari: nota sui FS non omogenei** (audit §3.1 punto 4, `app/ui.js`). Quando il confronto mette insieme metodi diversi, la nota sotto il grafico dichiara che i FS non sono omogenei (ogni metodo ha la propria definizione di FS, riportata nella nota) e che il confronto è puntuale, non un giudizio di sicurezza. Solo testo: nessun calcolo nuovo (il CRR di Cetin a PL 15 % resterebbe una funzione nuova e non è aggiunto).
- **Controlli: dipendenze Python fissate** (`verifiche/requirements.txt`: numpy 2.5.3, pyproj 3.8.0, shapely 2.2.0). `verifica_zs9.py` (13 località e 150 punti casuali, confronto con il modulo ZS9 di SismaSite) si esegue con `pip install -r verifiche/requirements.txt`; il 25/11/2026: superata.
- **Grafici e interfaccia** (rilievi §4 punto 10 e accessibilità, `app/grafici.js`, `app/ui.js`, `css/liquisite.css`, `index.html`). Nel confronto, «FS = 1» e «FS rif 1,10» non si sovrappongono più: con riferimenti più vicini di 16 px la seconda etichetta passa sull'altro lato della linea. «falda» è allineata al bordo destro del grafico, sotto la linea se questa è vicina al bordo superiore. Nel grafico dei fusi granulometrici i nomi delle classi (compreso «GHIAIA») sono disegnati dopo i fusi, su fondo bianco, e omessi se la banda è troppo stretta. Il campo di testo della curva granulometrica mostra 10 righe (l'ottava era tagliata). Il numero d'ordine dei grafici (`.track-no`) passa da #8294a9 a #5b6b80: contrasto 5,0:1 su #f3f6fa, prima 2,9:1 (soglia AA 4,5:1). FC è indicato come «passante a 0,075 mm» nella tabella degli strati e nei suggerimenti. Nuovo `verifica_grafici.mjs` (8 controlli, contesto simulato, senza browser). Non riprodotti o non confermati, nessuna modifica: «falda» tagliata a 1440×900, tab nel dialog, intestazione fissa.
- **Cancello di versione del file di progetto**: un file con `versioneFormato` maggiore di quello che l'app legge (1) non si apre e il messaggio dice «File creato con una versione più recente di LiquiSite: aggiorna l'app». Prima il messaggio era un generico «dati non validi». Serve perché le versioni successive aggiungeranno campi: una versione che non li conosce li perderebbe in silenzio al salvataggio successivo. Il progetto corrente non viene modificato. Test in `verifica_profilo.mjs` (6 controlli nuovi; più 1 sulla coincidenza di ?v= con la versione dell'app: 146 in tutto).
- **Firma del rapporto e versioni dei moduli in stampa e CSV** (rilievo 13.a, `app/progetto.js`, `app/ui.js`, `app/esporta.js`). La firma degli input (di calcolo) non cambia con il FS di riferimento e con la Verifica preliminare, perché non cambiano i risultati. Le due firme sono ora impronte SHA-256 (prima FNV-1a a 32 bit, 8 cifre): in stampa e nei margini le prime 16 cifre, con la dicitura «SHA-256: primi 16 caratteri di 64; firma completa nel CSV», nel CSV la firma intera. Le firme non sono salvate nei file di progetto, che si ricalcolano all'apertura: nessun file precedente è toccato. Si aggiunge una firma del rapporto, distinta, che comprende la firma di calcolo, il FS di riferimento, i dati della Verifica preliminare e le versioni di motore, indici, cedimenti e ZS9. Compare nel piè di pagina della stampa, nei margini di pagina e nel CSV, insieme alle versioni dei moduli (prima assenti). Nuovo `verifica_firma.mjs` (20 controlli, tra cui i vettori NIST di SHA-256 e il confronto con Node su 13 lunghezze di testo).
- **NOTICE e testo della Mw** (rilievo 13.a): tolte le voci dell'indice LSN (non calcolato dalla 1.0); la fonte dell'indice IL è ora Iwasaki, Tokida e Tatsuoka (1981), Eq. 5, pag. 210, con Tatsuoka et al. (1980), Eq. 29a, pag. 107, e le Linee guida LQ e CNR-CentroMS (2024) come fonti che lo riportano; Tonkin & Taylor (2015) resta per l'uso delle curve di Zhang et al. con B&I 2014. Nel testo del criterio della Mw (`app/magnitudo.js`) tolto il riferimento interno «decisione del 12/11/2026»: resta «criteri applicativi di GeoHub».
- **Verifica preliminare, criterio 3: prova al letto dell'ultimo strato** (audit §4 punto 3, `app/esclusione.js`; classe A). Una prova a z = letto dell'ultimo strato (per esempio a 20,00 m) era scartata dal criterio 3 perché il filtro usava z < a; con una sola prova a quella quota lo strato risultava «nessun punto» e il criterio non valutabile. Ora il letto dell'ultimo strato appartiene all'ultimo strato, come nell'assegnazione delle prove agli strati per l'IL; per gli strati intermedi z = a resta dello strato sotto. Nessuna formula cambia. Tre controlli in `verifica_copertura.mjs` (49).
- **Esclusione motivata di uno strato da IL e cedimento** (rilievo B2.3, `app/esclusione.js`, `app/profilo.js`, `motore/indici.js`, `motore/cedimenti.js`; decisione D3 del 25/11/2026). Funzione nuova, opzionale, spenta nei file precedenti (strato non escluso, stessa firma degli input). Per ogni strato si può dichiarare `escluso_motivatamente` con un criterio (criterio 4 di Fig. 7.11.1 confermato nella Verifica preliminare per quello strato; substrato lapideo; terreno coesivo, giudizio del geologo con i parametri di plasticità in motivazione; altro) e una motivazione non vuota. Nello strato escluso F = 0 è dichiarato nell'IL, anche dove ci sono prove (IL_min e IL_max non cambiano per questi tratti, nuova categoria distinta dai tratti senza risultato), εv = 0 nel cedimento, e lo spessore escluso è riportato a parte (schermata, stampa, CSV). Con le prove SPT lo strato è escluso per intero (tutti i tratti della partizione D2). Il FS resta calcolato ma è mostrato come «non considerato»; con FS < 1 compare un avviso non bloccante («metodi tarati su terreni granulari»). Senza criterio, senza motivazione o con il criterio 4 non confermato lo strato resta incluso, con avviso. È una convenzione applicativa di GeoHub, non un'esclusione «ai sensi del §7.11.3.4.2»; nessun autore/data; il controllo di completezza verifica solo la presenza. Esempio «S1 SPT» con i limi argillosi esclusi (coesivo): non più IL 1,24–26,51. Nuovo `verifica_esclusione_strati.mjs` (45 controlli; sul codice precedente non si esegue: manca la funzione).
- **Indice IL con prove SPT: tratto rappresentato da ogni prova** (rilievi B2.1–B2.2, `motore/indici.js`; classe A, decisione D2 del 25/11/2026). **Cambia l'IL di tutti i sondaggi SPT.** Prima l'intervallo di ogni prova era metà del passo mediano di tutta la verticale, tagliato ai limiti dello strato: con una sola prova nello strato l'intervallo era nullo (lente 4–6 m con FS 0,36: IL_min 0,00, spessore 0,00 m) e l'intervallo di una prova cambiava aggiungendo prove in altri strati (prova a 4 m: 3,00–5,00 m con 2 prove, 3,50–4,50 m con 2 prove in più a 15 e 17 m). Ora le prove dello stesso strato si dividono lo strato a metà distanza tra prove consecutive (o alla falda, se cade tra due prove), dal tetto al letto; con una sola prova l'intervallo è lo strato intero; le prove di altri strati non contano. Stessi casi: IL_min 9,67 e spessore 2,00 m; prova a 4 m sempre 3,00–5,00 m. Esempio «S1 SPT»: IL da 1,24–26,58 a 1,24–26,51 (la prova a 18,5 m, FS 1,54, copre ora fino al letto dello strato a 20 m; tratti senza risultato da 4,30 a 3,80 m). Prove CPT e V_s invariate. Nuovi controlli in `verifica_il.mjs` (13; un controllo della regola precedente sostituito); in `verifica_casuale.mjs` il punto reso ignoto conserva i limiti dello strato.

## App 1.0.0 — 2026-11-22

Prima versione stabile. Comprende tutto quanto rilasciato fino alla 0.4.2; nessuna funzione nuova. Chiude i punti rimasti incerti con le decisioni di Fabio del 22/11/2026. Motore di innesco invariato (0.3.0): FS, IL e cedimento non cambiano. Formato del file di progetto invariato: i progetti salvati con le versioni precedenti si aprono.

- **Indice LSN tolto**: non è più calcolato né mostrato (riepilogo, tavola, tabelle, stampa, CSV). La definizione originale (van Ballegooy et al. 2014) non è stata letta. Modulo cedimenti 0.2.0: resta il cedimento post-sismico di Zhang et al. (2002). La tavola «Cedimenti e LSN» si chiama ora «Cedimenti»; `docs/cedimenti-lsn.md` diventa `docs/cedimenti.md`.
- **Indice IL, fonte**: si cita Iwasaki, Tokida e Tatsuoka (1981), Eq. 5, pag. 210, letta per intero, con la formula identica in Tatsuoka et al. (1980), Eq. 29a. L'indice è stato proposto dagli stessi autori nel 1978. Modulo IL 0.2.1 (solo il testo della fonte).
- **Cedimento di Zhang et al. (2002)**: chiuso. Equazioni implementate come pubblicate; convenzioni (interpolazione in FS, (qc1N)cs ricondotto a 33–200, tratti non indagati come intervallo) decise e dichiarate.
- **Limiti dei metodi** descritti in `docs/app.md` (Limiti): incertezza di r_d oltre circa 10 m e sensibilità dell'IL alla soglia di Ic, entrambe già segnalate dagli avvisi dell'app; motivazione dell'assenza di classi per l'IL.
- **Documentazione**: prova d'uso del 22/11/2026 in `docs/validazione.md` (10 CPT dell'Emilia 2012, Geyin & Maurer 2021); README senza LSN.
- **Verifiche**: 1067 controlli JavaScript, 3 confronti Python, 54 controlli nel browser.

## App 0.4.2 — 2026-11-22

Correzioni emerse dalla prova d'uso su casi reali (CPT dell'Emilia 2012): punto a profondità 0, controllo di plausibilità delle unità e riconoscimento delle unità nelle intestazioni all'importazione. Motore di innesco (0.3.0), modulo IL (0.2.0) e modulo cedimenti (0.1.1) invariati: FS, IL, cedimenti e LSN non cambiano. La 0.4.1 (PR #17) non è stata pubblicata come rilascio a sé: è compresa nella 0.4.2. Parametri ?v= di `index.html` portati a 0.4.2.

- **Punto a profondità 0**: una riga con z = 0 (piano campagna) compariva come «input non valido», perché il motore richiede tensioni maggiori di zero. È un punto sopra la falda di verifica: ora è «non applicabile» con codice NON_SATURO, come gli altri punti sopra falda, senza errore e senza FS. La correzione è nel livello applicativo (`app/profilo.js`); le altre righe, FS, IL, cedimenti e LSN non cambiano. Una profondità negativa resta un errore di input.
- **Avvisi sulle unità**: dopo la lettura, qc, fs, u2, profondità, N, Vs e FC sono confrontati (valore tipico, in unità interna) con soglie operative dell'app; il rapporto fs/qc mediano segnala unità di qc e fs scambiate fra loro. Avviso giallo al passaggio 2 (accanto alla scelta delle unità) e al passaggio 3. Non blocca il salvataggio, non converte nulla, non entra nel file del progetto. Le soglie non sono limiti normativi (`PLAUSIBILITA` in `app/importa.js`, descritte in `docs/app.md`).
- **Unità nelle intestazioni**: `z_m`, `z_cm`, `qc_kPa`, `fs_kPa`, `u2_kPa`, `FC_%` e le unità tra parentesi (`qc [kPa]`, `fs (kPa)`, `Vs [m/s]`) sono lette e proposte nel passaggio «Colonne e unità», con la nota «unità letta dall'intestazione»; maiuscole indifferenti. Prima `qc_kPa` non era associata a nessuna colonna e `qc [kPa]` veniva letta come MPa (valori 1000 volte troppo grandi), segnalata solo dal controllo di plausibilità. Un'unità nota ma non ammessa per la grandezza (`z_kPa`, `qc [m]`) esclude la colonna, da associare a mano; un testo tra parentesi che non è un'unità dell'app (`qc [kg/cm2]`) lascia l'unità predefinita. Una scelta manuale dell'unità resta; se l'unità sparisce dall'intestazione si torna a quella predefinita. Il controllo di plausibilità lavora sull'unità così letta.
- **Verifiche**: nuova sezione 10 in `verifica_profilo.mjs` (6 controlli), nuovo `verifica_unita.mjs` (23 controlli, anche l'assenza di avvisi sull'esempio) e 17 nuovi controlli sulle intestazioni con unità in `verifica_profilo.mjs` (sezione 6); 1071 controlli JavaScript in totale.

## App 0.4.1 — 2026-11-21

Correzione di un'etichetta e completamento dell'esempio sintetico. Motore di innesco (0.3.0), modulo IL (0.2.0) e modulo cedimenti (0.1.1) invariati: FS, IL, cedimenti e LSN non cambiano.

- **Sopra falda con Ic oltre soglia**: i punti CPT sopra la falda di verifica con Ic oltre la soglia sono ora indicati «sopra falda» in tabella, intervalli non calcolati, grafici, stampa e CSV, come già nell'indice IL che li classifica per profondità. Prima comparivano come «Ic oltre soglia» (nell'esempio, il tratto 1,2–1,8 m). Il motore controlla Ic prima della saturazione e resta invariato: la nuova etichetta si assegna nel livello applicativo (`app/profilo.js`). Ic resta nel motivo e nella carta di comportamento.
- **Esempio, verifica preliminare**: dati per tutti gli strati saturi entro 20 m. Limi argillosi 1,2–3,4 m e 12,4–13,2 m con curva granulometrica esterna ai fusi (proposta confermata: criterio 4 soddisfatto); alternanze 7,2–8,6 m con curva che tocca il fuso e scelta motivata del geologo (criterio 4 non soddisfatto); riporto senza analisi. Campioni numerati per profondità (S1-C1 … S1-C6). I dati della verifica preliminare valgono anche per il terzo scenario (falda 1,0 m). Esito dell'esempio: due strati esclusi, verifica necessaria per il sito.
- **Verifiche**: nuovi controlli in `verifica_profilo.mjs` (sezione 9) e `verifica_preliminare.mjs`, conteggi aggiornati in `docs/validazione.md` (1025 controlli JavaScript); parametri ?v= di `index.html` portati a 0.4.1.

## App 0.4.0 — 2026-11-21

Decisioni di Fabio del 21/11/2026 per la stabilità. Motore di innesco invariato (0.3.0); modulo IL 0.2.0, modulo cedimenti 0.1.1.

- **Indice IL con prove SPT**: la rappresentatività di ogni prova è limitata allo strato che la contiene; nessuna estensione automatica ad altri strati. Le parti di strati senza prova restano senza risultato (IL come intervallo IL_min–IL_max). Assunzione dichiarata nei risultati. Le CPT non cambiano.
- **Motivazione della M_w sempre obbligatoria**, anche se coincide con la proposta ZS9: finché manca, stampa e CSV sono bloccati. I progetti salvati senza motivazione si aprono, ma vanno completati prima di stampare. L'esempio sintetico ha una motivazione illustrativa.
- **Stampa, sezione 1.1** (e scheda «Magnitudo M_w»): avvertenza su datum ZS9 non dichiarato e appartenenza geometrica indicativa.
- **LSN sperimentale** fino a una validazione indipendente: indicato nell'app, in stampa, nel CSV e nelle assunzioni. Il cedimento di Zhang et al. (2002) non cambia.
- **Documenti**: classi di Youd (2001) e delle Linee guida LQ escluse dalla 1.0; attività aperte: originale di Iwasaki e caso pubblicato con IL, replica di Marina District o Treasure Island per Zhang.
- **Fonti**: formula dell'IL verificata su Iwasaki et al. (1981) e Tatsuoka et al. (1980); l'originale del 1978 non è reperibile. Nuovi confronti indicativi su figure digitalizzate: IL (Iwasaki 1981, Fig. 2 e 3, Tab. 1) e cedimento (Zhang 2002, Fig. 5).
- **Verifiche**: 995 controlli JavaScript, 3 confronti Python, 54 nel browser.

## App 0.3.1 — 2026-11-16

Solo testi dell'interfaccia; calcoli e formato del progetto invariati.

- **Pannello Scenario**: riscritta la nota sotto M_w e a_max. Spiega che a_max è l'accelerazione massima attesa in superficie, in campo libero, nel sito, e non la a_g della mappa di pericolosità (suolo rigido e pianeggiante); con l'approccio semplificato a_max = S·a_g, con S = S_S·S_T (NTC 2018, §3.2.3.2.1; relazione esplicita per a_max nel Cap. 7, per esempio §7.11.3.5.2 [7.11.5] e §7.11.6.2.1 [7.11.8]), altrimenti da risposta sismica locale. Dice che cosa indicare nelle note.
- **Disaggregazione**: la nota cita la disaggregazione accanto al collegamento alle mappe INGV MPS04-S1 (esse1-gis), già presente. Lo stesso collegamento compare ora nel messaggio «disaggregazione richiesta» (pannello Progetto, pannello Scenario, scheda «Magnitudo M_w»). Nessun calcolo automatico (decisione del 16/11/2026).

## App 0.3.0 — 2026-11-16

**Magnitudo M_w proposta dalle zone sismogenetiche ZS9.** Motore di calcolo invariato (0.3.0): la M_w entra nel calcolo come prima.

- **Coordinate del sito** nel pannello Progetto, in gradi decimali WGS84, con controllo di valori non numerici, intervallo, ordine lat/lon e punti fuori dall'Italia. Non entrano nel calcolo del FS se non attraverso la M_w.
- **Proposta di M_w** dal modulo ZS9 v1.2.0 di GeoHub-SismaSite (PR #31), copiato senza modifiche con i dati delle 36 zone (stessa impronta SHA-256) e le sue verifiche. Sito interno: M_w,max della zona (Linee guida LQ, Tab. A1.1). Sito esterno: tabella completa delle 36 zone (R_i, M_s,i, M_i, esito), comprese le zone escluse, in app e in stampa. Nessuna zona con M_s,i < M_i: «disaggregazione richiesta», con inserimento manuale (la disaggregazione non è implementata).
- **Scenario**: M_w proposta oppure inserita a mano, sempre modificabile; motivazione obbligatoria se diversa dalla proposta, altrimenti stampa e CSV sono bloccati. Avvisi per M_w < 5 (condizioni delle Linee guida LQ) e < 5,5 (campo di Cetin 2018).
- **Scheda «Magnitudo M_w»** e **sezione 1.1 della stampa**: esito, M_w adottata e origine, motivazione, segnalazioni del geologo, fonte, criterio («interpretazione della regola delle Linee guida LQ, pag. 30»), datum non dichiarato del file ZS9 e criticità delle Linee guida (pag. 31–32).
- **CSV**: riga con l'origine della M_w.
- **Formato del progetto**: nuovi campi facoltativi `progetto.lat`, `progetto.lon`, `progetto.noteZS9` e `scenari[].magnitudo`. I file precedenti si aprono con M_w «inserimento manuale».
- **Verifiche**: `verifica_zs9.mjs` e `verifica_zs9.py` di SismaSite (invariati), nuovo `verifica_magnitudo.mjs` (91 controlli), 17 nuovi controlli nel browser. Il workflow installa pyproj, shapely e numpy per la verifica Python.

## App 0.2.3 — compresa nella 0.3.0

Nessuna release dedicata: le modifiche sotto sono state pubblicate con la 0.3.0.

Revisione completa dei testi mostrati dall'app (tutte le schede, il confronto, le impostazioni, la stampa e il CSV) e correzione degli errori trovati. Formule invariate.

**Errore di calcolo corretto**
- **Indice IL e cedimento.** Con la falda di verifica esattamente su una lettura della prova, il punto non saturo si estendeva per metà passo sotto la falda. Il risultato era un tratto «senza risultato» fittizio di 1 cm, che trasformava IL e cedimento in intervalli (es. IL «tra 9,4 e 9,5» invece di 9,39).
  - Ora la falda fa da confine tra i due punti consecutivi.
  - Lo scenario principale dell'esempio non cambia (IL 7,14).
  - Aggiornate allo stesso criterio anche le implementazioni indipendenti usate nelle verifiche.

**Confronto**
- **Avviso sul «dominio dei punti calcolati».**
  - Ora compare solo tra scenari della stessa prova; tra prove diverse le profondità non coincidono per costruzione.
  - Indica per nome lo scenario con le profondità in più. Prima scriveva «nel primo» o «nel secondo» con riferimenti invertiti rispetto all'ordine dei nomi, e suggeriva sempre «la falda diversa».
- **Avviso sui metodi diversi.** Elenca solo le basi dei metodi presenti.
- **Nota delle falde.** I nomi degli scenari sono ora tra virgolette.

**Testi e coerenza**
- **Intervalli non calcolati.** Il motivo vale per tutto il tratto e riporta l'intervallo di Ic (es. «Ic 2,61–2,95 > soglia 2,6 … in questo tratto»), non più il valore del primo punto. Il motivo breve non dice più «escluso», per non confonderlo con l'esclusione del §7.11.3.4.2.
- **Numeri con la virgola decimale** nei messaggi del motore e dell'indice IL (prima, ad esempio, «Ic = 2.62», «3.19 m»). Nel motore cambiano solo i testi: i valori calcolati sono identici.
- **Riepilogo.** Il numero di intervalli non calcolati è indicato sotto «Punti calcolati», non più sotto «Avvisi».
- **Criterio 3.** I punti con Ic oltre la soglia sono distinti dai dati mancanti (prima «78 senza valore»).
- **Tabelle.** «1 ≤ FS < 1,25» invece di «FS < 1,25» per il margine inferiore al riferimento.
- **Stampa.**
  - Motivi in chiaro al posto dei codici interni negli intervalli non calcolati.
  - Didascalie delle tavole con i soli elementi presenti.
  - Nome dell'app uniforme nei margini di pagina.
  - Nessuna maiuscola dopo i due punti nelle assunzioni.
- **Unità e suggerimenti.**
  - L'unità in metri non viene più resa «M» dal maiuscoletto.
  - Unità di γsat nella tabella degli strati.
  - Suggerimento su CE riscritto.
- **CSV.** Versione dell'app nella prima riga.

## App 0.2.2 — 2026-11-14

Esempio sintetico più realistico e omogeneo. Motore, formule e interfaccia invariati.
- **Strato argilloso a metà profilo.** Al posto dell'argilla limosa di 3,4 m (12,4–15,8 m, dove il metodo CPT non si applica), un limo argilloso di 0,8 m (12,4–13,2 m).
- **Strato profondo.** Al posto della ghiaia sabbiosa, poco credibile con la CPT e fuori dalla taratura del metodo, una sabbia da media a densa (13,2–20 m). La CPTU arriva a 20 m: IL e cedimento risultano completi, non più intervalli.
- **Densità coerenti con le descrizioni.**
  - Sabbia media mediamente addensata: qc1Ncs circa 120–140.
  - Sabbia da media a densa: qc1Ncs circa 130–150.
  - Nessun FS oltre la scala del grafico, né nel profilo né nel Confronto (prima 24 valori oltre 3).
- **SPT** coerenti con la CPTU.
- **Verifica preliminare.**
  - Tre curve granulometriche, tutte interne ai fusi, come è proprio delle sabbie; nessuno strato escluso.
  - L'esclusione con il criterio 4 resta verificata nei test con una variante dedicata.
- **Verifiche aggiornate.** I casi di prova interrotta usano una copia dell'esempio troncata a 18,4 m. Nuovo controllo: nessun FS fuori scala nell'esempio.

## App 0.2.1 — 2026-11-14

Consolidamento dopo un audit del codice. Motore e formule invariati: a parità di input nessun risultato cambia.

**Apertura dei progetti**
- Il file JSON è trattato come dato non attendibile e ricostruito con i soli campi noti:
  - ogni campo è controllato per tipo;
  - tipi di prova, metodi e unità si confrontano con le sole chiavi proprie delle tabelle;
  - ID e colori hanno un formato fisso; gli ID degli scenari sono univoci;
  - le unità sono obbligatorie dove ne esiste più di una.
- Errori elencati con campo e motivo, senza eccezioni. Il progetto corrente viene sostituito solo dopo la validazione completa.
- I risultati non sono più salvati nel file né ricaricati: si ricalcolano con «Calcola», e l'app lo segnala all'apertura.
- Conferma prima di sostituire un progetto con modifiche non salvate (Nuovo, Demo sintetica, Apri).
- Escape di tutti i valori inseriti nell'HTML, attributi compresi. Corretti più percorsi di iniezione: opzioni e parametri nei campi, conteggi e testi dei risultati, nomi degli scenari nel Confronto.

**FS di riferimento**
- Un valore esplicito non valido (es. 4, oppure testo) non viene più sostituito con 1,25: l'errore compare sotto il campo e nel riepilogo, e stampa ed esportazione restano bloccate fino alla correzione.
- 1,25 si applica solo con il campo vuoto o per i progetti precedenti senza il campo.

**Stampa e testi**
- Intestazione e piè di pagina su ogni pagina (Chrome, Edge): titolo, progetto, scenario, versioni, firma degli input, numero di pagina. A4 verticale.
- Chiarito che gli intervalli di IL, cedimento e LSN sono limiti convenzionali del modello, non intervalli di confidenza né massimi fisici garantiti.

**Tecnica**
- Chart.js 4.4.4 e caratteri IBM Plex inclusi in `vendor/` con le licenze: nessuna richiesta a servizi esterni, l'app funziona anche senza rete.
- Content Security Policy come difesa aggiuntiva.
- CSS: un solo `@page` e un solo blocco di stampa; tolte regole obsolete e sovrascritte (interfaccia invariata, verificata pixel per pixel).
- Verifiche:
  - `verifica_sicurezza.mjs` e controllo nel browser con Playwright;
  - `verifiche/esegui.mjs` esegue tutto con un solo comando;
  - workflow GitHub Actions a ogni push e pull request.

## App 0.2.0 — 2026-11-14

Motore invariato (0.3.0): nessun FS cambia rispetto alla 0.1.0 a parità di input.

**Verifica preliminare (NTC 2018 §7.11.3.4.2)**
- Nuova scheda iniziale con i dati del sito (falda media stagionale, piano campagna sub-orizzontale, fondazioni superficiali), l'albero dei criteri e il dettaglio per strato.
- Criterio 3 per strato: solo per gli strati dichiarati «sabbia pulita», con tutti i punti saturi sopra soglia e senza lacune di indagine.
- Criterio 4 per strato: curva granulometrica disegnata sui fusi della Fig. 7.11.1, esito proposto dall'app e confermato dal geologo, con motivazione se diverso.
- Il sito è escluso con i criteri 3–4 solo se lo sono tutti gli strati saturi entro 20 m e la stratigrafia descrive l'intero tratto. L'esito è riportato in stampa e nel CSV e non modifica i FS.

**Nuovi risultati**
- FS di riferimento di scenario, predefinito 1,25 (EN 1998-5, §4.1.4), modificabile tra 1 e 3.
  - Compare come linea e fascia nel grafico FS, nel riepilogo, nelle tabelle, in stampa e nel CSV, con il testo del criterio di verifica.
  - Non entra nella firma degli input.
- Indice IL (Iwasaki et al. 1978), senza classi. Con copertura incompleta di 0–20 m è dato come intervallo IL_min–IL_max.
- Cedimento post-sismico e LSN da CPT con le equazioni originali di Zhang et al. (2002). I tratti non indagati sono dati come intervalli; l'LSN è riportato anche su 0–10 m.
- Carta di comportamento del terreno (Robertson & Wride 1998) nella scheda Profili e in stampa.

**Interfaccia e stampa**
- Risultati a tutta larghezza e tavole preimpostate (Verifica; Dati e interpretazione; Tensioni e coefficienti; FS, PL e IL; Cedimenti e LSN).
- Impostazioni in viste a tutto schermo con accessi diretti a Progetto, Prove, Scenario e Stratigrafia.
- Importazione in tre passaggi con guida per tipo di prova e modello vuoto.
- Virgola decimale nei campi.
- Stampa A4 verticale come allegato alla relazione, con versione dell'app e del motore nel piè di pagina.
- Nuovo esempio sintetico realistico: successione alluvionale con CPTU interrotta per rifiuto, sondaggio con SPT e curve granulometriche, tre scenari.
- La guida all'importazione spiega perché CPT a punta meccanica e prove DPSH non sono calcolate.

**Validazione**
- Confronto con un calcolo pubblicato completo (National Academies 2024, App. G): 58 righe entro l'arrotondamento della tabella.
- Seconda implementazione Python per cedimento e LSN.
- Prove casuali ripetibili.
- In totale 737 controlli JavaScript.

**Repository**
- README riscritto; nuovi documenti `docs/validazione.md` e `docs/sviluppo.md`.
- Immagine di anteprima per i social, logo e icone in `assets/`.
- Modelli per le segnalazioni in `.github/`.
- NOTICE con le fonti dei nuovi moduli.

## App 0.1.0 — 2026-11-11

Prima applicazione web.
- Prova, scenario e calcolo del profilo, con stati espliciti per sopra falda, dati mancanti, profondità fuori stratigrafia e profondità non indagate.
- Profili affiancati e tabelle delle grandezze originali, intermedie e finali.
- Confronto di 2–3 scenari.
- Esportazioni JSON, CSV e PNG; stampa HTML/PDF.

## Motore 0.3.0 — 2026-11-11

- Validazione centralizzata degli input, senza conversioni implicite né eccezioni per dati errati.
- Stati di esito comuni e avvisi strutturati `{codice, tipo, messaggio}`.
- Criterio 4: confronto esatto sui vertici della curva e copertura minima 10–90 % per proporre l'esclusione.
- CPT: tipo CPTE/CPTU obbligatorio. Profondità massima 20 m. Convergenza esposta nei risultati.
- Kayen et al. (2013): l'avviso oltre 180 kPa è stato riallineato al testo (pag. 413–414); prima diceva, impropriamente, «K_σ assunto pari a 1». La formula non cambia.

**Migrazione da 0.2.0** (per chi usa il motore direttamente)

- Nessuna eccezione per dati errati: controllare `stato` invece di usare try/catch (resta solo `PhiInv` e `crCetin` fuori dominio, funzioni di servizio).
- `bi2014Cpt`: `opz.tipo` obbligatorio (`'CPTE'` o `'CPTU'`); `u2` con CPTE è un errore; CPTU senza `u2` → `dati_insufficienti`. Gli stati `'escluso'` e `'non calcolabile'` diventano `non_applicabile` (`IC_OLTRE_SOGLIA`) e `dati_insufficienti` (`IC_NON_CALCOLABILE`).
- `bi2014Spt` accetta un quarto argomento `opz` (`maxIterazioni`).
- `tensioni` restituisce `{stato, sv, u, sve}` o `{stato: 'input_non_valido', errori}`; falda sopra il p.c. non supportata.
- Punti sopra falda (u = 0): `non_applicabile`, codice `NON_SATURO`, valori in `diagnostica`.
- `criterio1–4`: campo `stato` (`valutato`, `input_non_valido`, `dati_insufficienti`); con dati non validi `soddisfatto` è `null`. `criterio2` richiede booleani veri. `criterio3` accetta solo `'SPT'`, `'CPTE'`, `'CPTU'` (prima qualunque tipo diverso da `'CPT'` era trattato come SPT).
- `criterio4`, `confrontaFuso`, `coeffUniformita`: la curva viene validata; nuovi campi `copertura` e `attraversamenti`; `coeffUniformita` restituisce anche `stato`.
- Avvisi: oggetti `{codice, tipo, messaggio}` invece di stringhe.

## Motore 0.2.0 — 2026-11-09

- Criteri 1–4 del §7.11.3.4.2 con esito e margine.
- Fusi della Fig. 7.11.1 digitalizzati dall'immagine ufficiale (`dati/fusi-ntc2018.json`, `strumenti/digitalizza_fusi.py`).

## Motore 0.1.0 — 2026-11-09

- Quattro metodi semplificati, ciascuno come blocco chiuso, con equazioni lette sulle pubblicazioni originali:
  - Boulanger & Idriss (2014) da SPT e CPT;
  - Cetin et al. (2018) da SPT;
  - Kayen et al. (2013) da V_s.
- Verifiche sui valori pubblicati dagli autori e seconda implementazione indipendente in Python.
