#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verifica_dpeq.py — seconda implementazione della catena «prova DP di SoilSite → N60,E → B&I 2014»
(LiquiSite 1.2, scheda approvata il 15/12/2026), scritta dalle formule citate e non dal codice JavaScript.

Per il file di esempio e per casi casuali (E_R, strumento, falda, strati, Mw, a_max, FC) calcola:
  β = [m·g·h/(A·δ)]_DP / [m·g·h/(A·δ)]_SPT      EN ISO 22476-2, All. E, eq. E.3, m′ = 0 (convenzione C1);
                                                 SPT di riferimento AGI 1977, §8.1 (63,5 kg; 0,76 m; Ø 51 mm; 0,30 m)
  N60,E = β · N · E_R / 60                       Skempton (1986), eq. 8
  σv, u0 = γw·(z − zw), σ′v                      γ sopra la falda, γsat sotto, γw = 9,81 kN/m³
  B&I 2014 SPT con N60 = N60,E: C_N iterativo (Eq. 2.15a, 2.15c), ΔN (Eq. 2.23), rd (Eq. 2.14), Kσ (Eq. 2.16),
  MSF (Eq. 2.18, 2.21), CRR (Eq. 2.25, 2.7); oltre (N1)60cs = 37 «non valutato» (scelta di LiquiSite per la DP convertita).
  FC dallo strato che contiene il tratto contato: intervallo (da, a].
e confronta FS e (N1)60cs con il calcolo dell'app (importazione, progetto e profilo, via Node).

Uso: python3 verifiche/verifica_dpeq.py [--casi 300] [--seme 12]
"""
import argparse
import json
import math
import os
import random
import subprocess
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.abspath(os.path.join(QUI, '..'))
G, GW, PA = 9.81, 9.81, 101.325

RUNNER = r"""
import { createRequire } from 'node:module';
import fs from 'node:fs';
const radice = process.argv[1];
const require = createRequire(radice + '/verifiche/x.js');
const L = require(radice + '/motore/liquisite.js'), P = require(radice + '/app/progetto.js');
const F = require(radice + '/app/profilo.js'), LS = require(radice + '/app/importa-soilsite.js');
const calc = await import(radice + '/vendor/soilsite-1.0.0/moduli/n60e.js');
const casi = JSON.parse(fs.readFileSync(0, 'utf8'));
const out = casi.map(c => {
  const e = LS.leggiFile(JSON.stringify(c.file), 'caso.json', calc, P.sha256, new Date('2026-12-15T00:00:00Z'));
  if (!e.ok) return { ok: false, errori: e.errori };
  const pv = P.nuovaProva('DPEQ', 'caso'); pv.dati = e.dati; pv.soilsite = e.soilsite;
  const sc = P.nuovoScenario(pv, 's', 0);
  Object.assign(sc, { Mw: c.Mw, amax: c.amax, zFalda: c.zw, strati: c.strati });
  const r = F.calcolaScenario(pv, sc, L, { adesso: '2026-12-15T00:00:00.000Z' });
  return { ok: r.stato === 'calcolato', righe: r.righe.map(x => ({ z: x.z, N60E: x.ingresso.N, stato: x.stato, codice: x.codice || null,
    FS: x.valori && x.stato === 'calcolato' ? x.valori.FS : null, N160cs: x.valori ? x.valori.N160cs ?? null : null })) };
});
process.stdout.write(JSON.stringify(out));
"""


def beta(st):
    dp = st['m_maglio_kg'] * G * st['h_caduta_m'] / (st['A_punta_m2'] * st['passo_m'])
    spt = 63.5 * G * 0.76 / (math.pi / 4 * 0.051 ** 2 * 0.30)
    return dp / spt


def tensioni(strati, zw, z):
    sv = 0.0
    for s in sorted(strati, key=lambda x: x['da']):
        top, bot = s['da'], min(s['a'], z)
        if bot <= top:
            continue
        asciutto = max(0.0, min(bot, zw) - top)
        sv += asciutto * s['gamma'] + (bot - top - asciutto) * s['gammaSat']
    u = max(0.0, z - zw) * GW
    return sv, u, sv - u


def strato(strati, z):
    # z = fondo del tratto contato: strato che contiene il tratto, intervallo (da, a] (tetto del primo strato incluso)
    ordinati = sorted(strati, key=lambda x: x['da'])
    for i, s in enumerate(ordinati):
        if (z > s['da'] or (i == 0 and z == s['da'])) and z <= s['a']:
            return s
    return None


def rd(z, M):
    return math.exp(-1.012 - 1.126 * math.sin(z / 11.73 + 5.133) + (0.106 + 0.118 * math.sin(z / 11.28 + 5.142)) * M)


def msf(M, mmax):
    e = math.exp
    return min(mmax, 1 + (mmax - 1) * (e(-M / 4) - e(-7.5 / 4)) / (e(-5.25 / 4) - e(-7.5 / 4)))


def bi_n60(N60, FC, z, sv, sve, Mw, amax):
    dN = math.exp(1.63 + 9.7 / (FC + 0.01) - (15.7 / (FC + 0.01)) ** 2)
    x = N60 + dN
    for _ in range(1000):
        m = 0.784 - 0.0768 * math.sqrt(min(max(x, 0.0), 46.0))
        nuovo = min((PA / sve) ** m, 1.7) * N60 + dN
        if abs(nuovo - x) < 1e-12:
            x = nuovo
            break
        x = nuovo
    if x > 37:
        return {'stato': 'non_applicabile', 'N160cs': x}
    csr = 0.65 * sv / sve * amax * rd(z, Mw)
    cs = min(1 / (18.9 - 2.55 * math.sqrt(min(max(x, 0.0), 37.0))), 0.3)
    ks = min(1 - cs * math.log(sve / PA), 1.1)
    crr75 = math.exp(x / 14.1 + (x / 126) ** 2 - (x / 23.6) ** 3 + (x / 25.4) ** 4 - 2.8)
    return {'stato': 'calcolato', 'N160cs': x, 'FS': crr75 * msf(Mw, min(1.09 + (x / 31.5) ** 2, 2.2)) * ks / csr}


def caso_casuale(rnd):
    passo = rnd.choice([0.1, 0.2, 0.3])
    st = {'m_maglio_kg': rnd.choice([10, 30, 50, 63.5]), 'h_caduta_m': rnd.choice([0.5, 0.75]), 'A_punta_m2': rnd.choice([0.001, 0.0015, 0.002]),
          'passo_m': passo, 'E_R_percento': round(rnd.uniform(40, 95), 1), 'E_R_origine': rnd.choice(['misurato', 'dichiarato']), 'E_R_motivazione': 'caso casuale'}
    n = rnd.randint(10, 60)
    letture, npre = [], rnd.randint(0, 3)  # preforo solo in testa, come in sito
    for i in range(n):
        z = round((i + 1) * passo, 3)
        stato = 'preforo' if i < npre else ('valida' if rnd.random() > 0.08 else 'mancante')
        letture.append({'z_m': z, 'N': rnd.randint(0, 25) if stato == 'valida' else None, 'Nr': 0 if stato == 'valida' else None, 'stato': stato})
    zmax = letture[-1]['z_m']
    cut = round(rnd.uniform(0.3, 0.7) * zmax, 2)
    strati = [{'id': 'a', 'da': 0, 'a': cut, 'gamma': round(rnd.uniform(16, 19), 1), 'gammaSat': round(rnd.uniform(19, 21), 1), 'FC': round(rnd.uniform(0, 40), 1), 'descrizione': ''},
              {'id': 'b', 'da': cut, 'a': round(zmax + 0.5, 2), 'gamma': round(rnd.uniform(16, 19), 1), 'gammaSat': round(rnd.uniform(19, 21), 1), 'FC': round(rnd.uniform(0, 40), 1), 'descrizione': ''}]
    return {'file': {'versione_schema': 1, 'id': 'R', 'strumento': st, 'letture': letture, 'strati': [], 'falda': {}},
            'Mw': round(rnd.uniform(5.0, 7.5), 2), 'amax': round(rnd.uniform(0.05, 0.45), 3), 'zw': round(rnd.uniform(0, 0.5 * zmax), 2), 'strati': strati}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--casi', type=int, default=300)
    ap.add_argument('--seme', type=int, default=12)
    a = ap.parse_args()
    rnd = random.Random(a.seme)
    with open(os.path.join(QUI, 'dati', 'soilsite-dp-esempio.soilsite.json'), encoding='utf-8') as f:
        esempio = json.load(f)
    strati_es = [{'id': 's1', 'da': 0, 'a': 1.2, 'gamma': 18, 'gammaSat': 19, 'FC': 20, 'descrizione': ''},
                 {'id': 's2', 'da': 1.2, 'a': 6, 'gamma': 18.5, 'gammaSat': 19.5, 'FC': 25, 'descrizione': ''},
                 {'id': 's3', 'da': 6, 'a': 8, 'gamma': 19, 'gammaSat': 20, 'FC': 5, 'descrizione': ''}]
    casi = [{'file': esempio, 'Mw': 6.2, 'amax': 0.25, 'zw': 2.0, 'strati': strati_es}] + [caso_casuale(rnd) for _ in range(a.casi)]
    res = subprocess.run(['node', '--input-type=module', '-e', RUNNER, RADICE], input=json.dumps(casi), capture_output=True, text=True, check=True)
    out = json.loads(res.stdout)
    errori, punti, calcolati = 0, 0, 0
    for c, o in zip(casi, out):
        if not o['ok']:
            errori += 1
            print('  ERRORE caso non calcolato:', o.get('errori'))
            continue
        b, st = beta(c['file']['strumento']), c['file']['strumento']
        attese = [(r['z_m'], b * r['N'] * st['E_R_percento'] / 60) for r in c['file']['letture'] if r['stato'] == 'valida' and r['N'] is not None]
        if len(attese) != len(o['righe']):
            errori += 1
            print('  ERRORE numero di punti', len(attese), len(o['righe']))
            continue
        for (z, n60), r in zip(attese, o['righe']):
            punti += 1
            if r['z'] != z or abs(r['N60E'] - n60) > 1e-9 * max(1.0, n60):
                errori += 1
                print('  ERRORE N60,E a z =', z, r['N60E'], n60)
                continue
            sv, u, sve = tensioni(c['strati'], c['zw'], z)
            if sv - sve < 1e-9:
                if r['stato'] != 'non_applicabile':
                    errori += 1
                    print('  ERRORE sopra falda a z =', z, r['stato'])
                continue
            s = strato(c['strati'], z)
            p = bi_n60(n60, s['FC'], z, sv, sve, c['Mw'], c['amax'])
            if p['stato'] == 'non_applicabile':
                if r['codice'] != 'OLTRE_CAMPO_DP_CONVERTITA':
                    errori += 1
                    print('  ERRORE addensamento a z =', z, r['codice'], p['N160cs'])
                continue
            calcolati += 1
            if r['stato'] != 'calcolato' or abs(r['FS'] - p['FS']) > 1e-9 * max(1.0, p['FS']) or abs(r['N160cs'] - p['N160cs']) > 1e-9 * max(1.0, p['N160cs']):
                errori += 1
                print('  ERRORE FS a z =', z, r['stato'], r['FS'], p['FS'], r['N160cs'], p['N160cs'])
    if calcolati < 100:
        errori += 1
        print('  ERRORE troppo pochi punti calcolati:', calcolati)
    if errori:
        print('Risultato: %d differenze su %d punti' % (errori, punti))
        sys.exit(1)
    print('Risultato: tutti i casi coincidono (%d casi, %d punti, %d con FS)' % (len(casi), punti, calcolati))


if __name__ == '__main__':
    main()
