# Moduli di SoilSite 1.0.0 (copia invariata)

Copia byte per byte di cinque moduli di GeoHub-SoilSite v1.0.0 (repository fabio-duronio/geohub-soilsite,
commit 8bfc8c6, tag v1.0.0). Stesso autore e stessa licenza (AGPL-3.0 con i termini aggiuntivi del file NOTICE).

LiquiSite li usa solo per ricalcolare N60,E dal file `.soilsite.json` di una prova DP
(importazione «Importa da SoilSite (DP)», app/importa-soilsite.js). Non si modificano: un aggiornamento
si fa copiando i file di una nuova versione di SoilSite e aggiornando le impronte nella verifica
`verifiche/verifica_soilsite.mjs`.

| File | SHA-256 |
|---|---|
| modello/strati.js | ff22f262437fd1e9999deb3babc5b39812d915dd9b52ff4f5b431a644ec22d30 |
| moduli/rpd.js | dba9e80d9268b4eb82f06285438639c5fa5c5bdfd702d47d9257ad7a4603157d |
| moduli/beta.js | 35e0e1346a9aacdb02e7d7a220c98f77af65ff2a96265aecc445f39421bc66e0 |
| moduli/nspteq.js | 5308c8462e380b83df5e0d9ffd17eff462b19df8aa6a0b9333b0b297bc538b8c |
| moduli/n60e.js | d6f438bceac89ce333a86bd66f75ba0bbf80bda9e468f454027d991c33ad51ef |

`package.json` dichiara la cartella come moduli ES per Node.js (verifiche); nel browser i moduli sono caricati
da `app/soilsite-ponte.js`.
