#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verifica_cptm.py — controllo indipendente della CPT a punta meccanica (tipo CPTM, v1.1).

Seconda implementazione, scritta dalla scheda del metodo (claude/liquisite-cpt-meccaniche-facciorusso-2016.md,
Facciorusso, Madiai, Vannucchi 2017, Bull. Earthquake Eng. 15(9), Eq. 2 e 3) e dalle equazioni di
Boulanger & Idriss (2014), non dal codice JavaScript. Genera casi casuali, li fa calcolare al motore
(motore/liquisite.js, via Node) e confronta: stato e codice, qc1Ncs misurato e corretto, Ic corretto,
FS, banda ±1σ (specifica v1.1, B e P1–P2), PL assente e avvisi della CPTM.

Uso:
    python3 verifiche/verifica_cptm.py            # 3000 casi
    python3 verifiche/verifica_cptm.py --casi 500 --seme 7

Requisiti: Python 3.8+ e Node.js (solo libreria standard).
"""
import argparse
import json
import math
import os
import random
import subprocess
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
MOTORE = os.path.join(QUI, '..', 'motore', 'liquisite.js')
PA = 101.325

# Facciorusso, Madiai, Vannucchi (2017): Eq. 2 (B&I 2014) ed Eq. 3 (Ic)
A, B, C, SIGMA_Q = 0.0260, 1.5611, 49.6590, 10.00
K_IC, SIGMA_IC = 0.9464, 0.3054
INCROCIO, TARATURA_MIN = 68.93, 55          # scelte dichiarate (decisioni del 23/11)
SOGLIA_IC, SOGLIA_ADDENSAMENTO = 2.6, 211   # B&I 2014 pag. 21; scelta di LiquiSite (audit B1)


def eq2(q):
    return A * q ** B + C


def rd(z, M):  # B&I 2014 Eq. 2.14
    a = -1.012 - 1.126 * math.sin(z / 11.73 + 5.133)
    b = 0.106 + 0.118 * math.sin(z / 11.28 + 5.142)
    return math.exp(a + b * M)


def crr_sito(q, sve, M):
    """CRR a condizioni di sito da qc1Ncs: Eq. 2.16a–b, 2.18 (con MSF <= MSFmax), 2.20, 2.24."""
    cs = min(1 / (37.3 - 8.27 * min(q, 211) ** 0.264), 0.3)
    ks = min(1 - cs * math.log(sve / PA), 1.1)
    msfmax = min(1.09 + (q / 180) ** 3, 2.2)
    e = math.exp
    msf = min(msfmax, 1 + (msfmax - 1) * (e(-M / 4) - e(-7.5 / 4)) / (e(-5.25 / 4) - e(-7.5 / 4)))
    return math.exp(q / 113 + (q / 1000) ** 2 - (q / 140) ** 3 + (q / 137) ** 4 - 2.80) * msf * ks


def atteso(p):
    qt = p['qc'] * 1000                      # CPTM: qt = qc
    net = qt - p['sv']
    F = p['fs'] / net * 100

    def ic(n):
        Q = net / PA * (PA / p['sve']) ** n
        return math.hypot(3.47 - math.log10(Q), 1.22 + math.log10(F))

    i1 = ic(1.0)                             # Robertson & Wride (1998), pag. 449
    if i1 > 2.6:
        Ic = i1
    else:
        i05 = ic(0.5)
        Ic = i05 if i05 <= 2.6 else ic(0.75)
    icc = K_IC * Ic                          # Eq. 3: solo per la soglia
    avvisi = {'CPTM_IC_INCERTO'} if abs(icc - SOGLIA_IC) <= SIGMA_IC else set()
    if icc > SOGLIA_IC:
        return {'stato': 'non_applicabile', 'codice': 'IC_OLTRE_SOGLIA', 'IcCorretto': icc, 'avvisi': avvisi}
    FC = min(max(80 * Ic - 137, 0), 100)     # Eq. 2.30 con Ic misurato, C_FC = 0
    qcN = qt / PA
    q = qcN
    for _ in range(1000):                    # Eq. 2.4, 2.10, 2.15a–b, 2.22
        m = 1.338 - 0.249 * min(max(q, 21), 254) ** 0.264
        CN = min((PA / p['sve']) ** m, 1.7)
        q1 = CN * qcN
        nuovo = q1 + (11.9 + q1 / 14.6) * math.exp(1.63 - 9.7 / (FC + 2) - (15.7 / (FC + 2)) ** 2)
        if abs(nuovo - q) < 1e-11:
            break
        q = nuovo
    mecc = nuovo
    corr = eq2(mecc)                         # Eq. 2
    avvisi |= {'CPTM_CORREZIONE'}
    if mecc < INCROCIO:
        avvisi |= {'CPTM_NON_CAUTELATIVA'}
    if mecc < TARATURA_MIN:
        avvisi |= {'CPTM_FUORI_TARATURA'}
    base = {'qc1NcsMecc': mecc, 'qc1Ncs': corr, 'IcCorretto': icc, 'avvisi': avvisi}
    if corr > SOGLIA_ADDENSAMENTO:           # P2: soglia sul valore corretto; P1: nessuna banda
        return {'stato': 'non_applicabile', 'codice': 'OLTRE_CAMPO_ADDENSAMENTO', **base}
    csr = 0.65 * p['amax'] * p['sv'] / p['sve'] * rd(p['z'], p['Mw'])
    fs = lambda qq: crr_sito(qq, p['sve'], p['Mw']) / csr
    oltre = corr + SIGMA_Q > SOGLIA_ADDENSAMENTO
    return {'stato': 'calcolato', **base, 'CSR': csr, 'FS': fs(corr), 'FSmeno1s': fs(corr - SIGMA_Q),
            'FSpiu1s': None if oltre else fs(corr + SIGMA_Q), 'FSpiu1sOltre': oltre, 'PL': None}


RUNNER = r"""
const L = require(process.argv[1]);
const casi = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const out = casi.map(p => {
  const r = L.bi2014Cpt({ z: p.z, qc: p.qc, fs: p.fs, sv: p.sv, sve: p.sve }, { amax: p.amax, Mw: p.Mw }, { tipo: 'CPTM' });
  r.avvisi = (r.avvisi || []).map(a => a.codice);
  return r;
});
process.stdout.write(JSON.stringify(out));
"""

TABELLA_EQ2 = [(30, 54.9), (50, 61.3), (55, 63.2), (69, 69.0), (100, 84.1), (150, 114.5), (200, 151.3), (250, 193.7)]


def caso(rng):
    z = rng.uniform(1.0, 19.5)
    zw = rng.uniform(0.0, min(z, 6) - 0.05)
    g, gs = rng.uniform(16, 20), rng.uniform(18, 21.5)
    sv = g * zw + gs * (z - zw)
    return dict(z=z, sv=sv, sve=sv - 9.81 * (z - zw), amax=rng.uniform(0.05, 0.5), Mw=rng.uniform(4.0, 7.8),
                qc=math.exp(rng.uniform(math.log(0.5), math.log(45))), fs=math.exp(rng.uniform(math.log(2), math.log(300))))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--casi', type=int, default=3000)
    ap.add_argument('--seme', type=int, default=2026)
    a = ap.parse_args()
    errori = 0

    # Eq. 2 contro la tabella della scheda (valori arrotondati a 0,1)
    for q, v in TABELLA_EQ2:
        if abs(eq2(q) - v) > 0.06:
            errori += 1
            print('tabella Eq. 2', q, eq2(q), v)

    rng = random.Random(a.seme)
    casi = [caso(rng) for _ in range(a.casi)]
    res = subprocess.run(['node', '-e', RUNNER, MOTORE], input=json.dumps(casi), capture_output=True, text=True, check=True)
    js = json.loads(res.stdout)
    conta, massimo = {}, 0.0
    for p, r in zip(casi, js):
        att = atteso(p)
        chiave = att['stato'] + '/' + att.get('codice', '') + ('/oltre+1σ' if att.get('FSpiu1sOltre') else '')
        conta[chiave] = conta.get(chiave, 0) + 1
        if (r.get('stato'), r.get('codice')) != (att['stato'], att.get('codice')):
            errori += 1
            if errori <= 10:
                print('stato diverso', p, att['stato'], att.get('codice'), r.get('stato'), r.get('codice'))
            continue
        if set(c for c in r['avvisi'] if c.startswith('CPTM_')) != att['avvisi']:
            errori += 1
            if errori <= 10:
                print('avvisi diversi', att['avvisi'], r['avvisi'])
        for k in ('qc1NcsMecc', 'qc1Ncs', 'IcCorretto', 'CSR', 'FS', 'FSmeno1s', 'FSpiu1s'):
            if k not in att:
                continue
            if att[k] is None or r.get(k) is None:
                if att[k] is not None or r.get(k) is not None:
                    errori += 1
                    print('null diverso', k, att[k], r.get(k))
                continue
            diff = abs(r[k] - att[k]) / max(abs(att[k]), 1e-9)
            massimo = max(massimo, diff)
            if diff > 1e-6:
                errori += 1
                if errori <= 10:
                    print('differenza', k, r[k], att[k])
        if att['stato'] == 'calcolato':
            if r.get('PL') is not None or r.get('FSpiu1sOltre') != att['FSpiu1sOltre']:
                errori += 1
                print('PL o FSpiu1sOltre', r.get('PL'), r.get('FSpiu1sOltre'))
        elif att.get('codice') == 'OLTRE_CAMPO_ADDENSAMENTO' and (r.get('FSmeno1s') is not None or r.get('FSpiu1s') is not None):
            errori += 1
            print('banda su un punto oltre il campo', r)
    for k in sorted(conta):
        print(f'{k:45s} {conta[k]:5d} casi')
    print(f'differenza relativa massima {massimo:.2e}')
    print('Risultato:', f'tutti i casi coincidono ({a.casi} casi)' if errori == 0 else f'{errori} differenze')
    sys.exit(1 if errori else 0)


if __name__ == '__main__':
    main()
