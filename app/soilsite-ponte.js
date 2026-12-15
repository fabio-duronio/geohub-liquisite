/*
 * GeoHub-LiquiSite — ponte verso i moduli di SoilSite 1.0.0 (vendor/soilsite-1.0.0, copia invariata)
 * Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con i termini aggiuntivi del file NOTICE.
 *
 * Modulo ES caricato con <script type="module">: espone il calcolo di N60,E di SoilSite
 * (β e N_SPT,eq: EN ISO 22476-2, All. E, eq. E.3, convenzione C1; N60,E = N_SPT,eq · E_R/60,
 * Skempton 1986, eq. 8) all'importazione di app/importa-soilsite.js. Nessuna formula qui.
 */
import { n60eLetture, verificaER, ER_RIFERIMENTO } from '../vendor/soilsite-1.0.0/moduli/n60e.js';
import { calcolaBeta } from '../vendor/soilsite-1.0.0/moduli/beta.js';

window.LiquiSoilSiteCalcolo = Object.freeze({ versione: '1.0.0', n60eLetture, calcolaBeta, verificaER, ER_RIFERIMENTO });
