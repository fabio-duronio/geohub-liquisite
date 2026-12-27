# LiquiSite

**Verifica a liquefazione del sito secondo le NTC 2018**, direttamente nel browser.

**[Apri l'app →](https://fabio-duronio.github.io/geohub-liquisite/)**

![LiquiSite](assets/og-image.png)

Applicazione web per geologi e ingegneri della famiglia GeoHub. A partire dalle prove in sito (CPT/CPTU, CPT a punta meccanica, SPT, misure di V_s) esegue la verifica preliminare di esclusione e la verifica a liquefazione con i metodi semplificati, secondo il **D.M. 17/01/2018 (NTC 2018)** e la **Circolare n. 7/2019**. Non richiede installazione né registrazione: i calcoli avvengono nel browser, i dati delle prove non vengono inviati a server e l'app non contatta servizi esterni: la libreria dei grafici (Chart.js) e i caratteri sono inclusi.

LiquiSite è uno strumento di supporto preliminare: la maturità delle verifiche esterne è diversa per ciascun metodo (tabella sotto). L'indice IL e il cedimento sono confrontati solo su figure digitalizzate.

## Cosa fa

- **Verifica preliminare (§7.11.3.4.2)**: i quattro criteri di esclusione.
  - I criteri 1 e 2 si valutano sul sito.
  - I criteri 3 e 4 si valutano per strato, con la curva granulometrica disegnata sui fusi della Fig. 7.11.1. L'esito del criterio 4 è proposto dall'app e confermato dal geologo con motivazione.
- **Fattore di sicurezza punto per punto** con metodi letti sulle pubblicazioni originali:

  | Prova | Metodo | Ruolo |
  |---|---|---|
  | CPT/CPTU | Boulanger & Idriss (2014) | principale; verifica esterna parziale (1 caso da fonte secondaria) |
  | CPT a punta meccanica | Boulanger & Idriss (2014) con la correzione di Facciorusso et al. (2017) | con banda ±1σ sul FS; non validata indipendentemente, da riscontrare con altro metodo |
  | SPT | Boulanger & Idriss (2014) | principale o controllo; controllato su valori e figure degli autori, nessun caso esterno completo |
  | SPT | Cetin et al. (2018) | solo confronto; verificato sull'esempio degli autori, nessuna validazione indipendente |
  | DP da SoilSite (N60,E) | Boulanger & Idriss (2014) con N60 = N60,E | solo stima di confronto, in bozza |
  | V_s | Kayen et al. (2013) | solo confronto; verificato solo su figure |

  Sono riportate anche le grandezze intermedie (CSR, CRR, r_d, K_σ, MSF, resistenze normalizzate) e, dove il metodo la prevede, la probabilità di liquefazione P_L (non calcolata per la CPT a punta meccanica).
- **FS di riferimento** scelto dal progettista: predefinito 1,25 (EN 1998-5, §4.1.4), mostrato nei grafici e nel riepilogo. Le NTC non fissano un valore minimo.
- **Indice del potenziale di liquefazione IL** (Iwasaki, Tokida e Tatsuoka 1981, Eq. 5), senza classi. Se la verticale non è indagata per intero fino a 20 m, l'indice è dato come intervallo minimo–massimo: sono limiti convenzionali del modello, non un intervallo di confidenza.
- **Cedimento post-sismico** da CPT, con le equazioni originali di Zhang et al. (2002). Anche qui i tratti non indagati sono dati come intervalli, cioè limiti convenzionali del modello e non massimi fisici garantiti.
- **Carta di comportamento del terreno** (Robertson & Wride 1998) con i punti della CPT.
- **Magnitudo M_w proposta dalle zone sismogenetiche ZS9** a partire dalle coordinate del sito (Linee guida LQ, Tab. A1.1 e procedura di pag. 30). Per i siti esterni alle zone c'è la tabella completa delle 36 zone. Il geologo può adottare un altro valore; la motivazione è sempre obbligatoria.
- **Confronto tra scenari**: fino a 6, con falda, metodo, magnitudo o accelerazione diversi.
- **Importazione** da foglio elettronico o CSV, con scelta esplicita di separatori, colonne e unità. Gli errori sono segnalati con riga e colonna.
- **Prova DP da SoilSite** (dalla 1.2): si apre il file `.soilsite.json` di una prova DP; N60,E (riferito a E_R = 60 %, con l'E_R dichiarato in SoilSite) entra nel solo metodo di Boulanger & Idriss (2014). FS e IL sono in bozza, con dichiarazione e provenienza in stampa; PL non calcolata; criterio 3 non applicabile.
- **Stampa A4 verticale come allegato alla relazione**:
  - dati;
  - verifica preliminare;
  - riepilogo;
  - profili;
  - carta di comportamento;
  - avvisi e assunzioni.
- **Esportazioni**: CSV dei risultati (separatore «;», virgola decimale), PNG dei grafici, progetto in JSON da riaprire.

I tratti non indagati o non calcolati non sono mai considerati sicuri.

## Come si usa

1. Premi **Esempio dimostrativo** per provare il percorso con dati inventati, oppure **Nuovo** per iniziare.
2. In **Progetto** inserisci le coordinate del sito (gradi decimali, WGS84) per la proposta di M_w; in **Prove** inserisci o incolla i dati della prova; in **Scenario** scegli il metodo, conferma o modifica la M_w e inserisci l'accelerazione a_max al sito.
3. In **Stratigrafia** indica la falda e gli strati (pesi di volume, contenuto di fini se disponibile).
4. Premi **Calcola** e consulta la verifica preliminare, i profili, le tabelle e gli avvisi.
5. Per allegare i risultati alla relazione usa **Stampa / PDF** (consigliati i browser basati su Chromium). Salva il progetto in JSON per riprenderlo.

## Perimetro d'uso

È uno strumento di supporto per il professionista e **non** sostituisce la relazione geologica e geotecnica.

**Cosa non fa:**
- non sceglie a_max; per M_w propone il valore delle zone ZS9, che il geologo conferma o modifica con motivazione;
- non calcola la disaggregazione della pericolosità sismica;
- non impone un fattore di sicurezza minimo;
- non usa classi o zone della microzonazione sismica;
- non calcola gli spostamenti laterali né l'indice LSN;
- non converte da sé le prove DP: accetta solo N60,E calcolato da SoilSite con l'E_R dichiarato, come stima di confronto in bozza; le CPT a punta meccanica si usano solo con la correzione empirica di Facciorusso et al. (2017), con i limiti descritti nella documentazione.

Le scelte di progetto e l'impiego dei risultati restano a carico del professionista. Dettagli in [Uso e limiti](docs/app.md#limiti).

## Documentazione

- [Metodo di calcolo](docs/metodo.md): equazioni, fonti, refusi delle fonti, criteri di esclusione
- [Indice IL](docs/indice-il.md) e [Cedimenti](docs/cedimenti.md)
- [Uso e limiti dell'applicazione](docs/app.md)
- [Validazione](docs/validazione.md): verifiche automatiche, seconda implementazione indipendente, confronto con un calcolo pubblicato
- [Sviluppo](docs/sviluppo.md): struttura del repository, avvio in locale, formato del progetto
- [Novità delle versioni](CHANGELOG.md)
- Per segnalare una discrepanza di calcolo o proporre una funzione usa la scheda [Issues](https://github.com/fabio-duronio/geohub-liquisite/issues/new/choose)

## Licenza e citazione

Copyright © 2026 Fabio Duronio, geologo. Licenza **GNU AGPL-3.0** con termini aggiuntivi ([LICENSE](LICENSE), [NOTICE](NOTICE)):

- **Uso libero**, anche professionale, per relazioni, progetti e studi.
- **Chi modifica o ridistribuisce** il codice, anche come servizio web, deve rilasciarlo con la stessa licenza e renderne disponibile il sorgente.
- **Attribuzione obbligatoria**: le versioni derivate riportano nell'interfaccia "Basato su LiquiSite di Fabio Duronio, geologo" con il link a questo repository.
- **Nomi**: "LiquiSite" e "GeoHub" non sono concessi in licenza; le versioni modificate usano un nome diverso.
- **Licenze commerciali** diverse dalla AGPL sono disponibili su richiesta.

Per citare lo strumento: *Duronio F., LiquiSite (GeoHub-LiquiSite), verifica a liquefazione del sito secondo NTC 2018, versione X.Y.Z, https://github.com/fabio-duronio/geohub-liquisite*.
