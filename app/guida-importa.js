/* GeoHub-LiquiSite — guida all'importazione. Le prove DP entrano solo da SoilSite («Importa da SoilSite (DP)», v1.2).
 * Copyright (C) 2026 Fabio Duronio — AGPL-3.0 con termini aggiuntivi NOTICE. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const diz = {
    z: ['Profondità', 'Distanza dal piano campagna, positiva verso il basso.', 'm'],
    qc: ['Resistenza alla punta', 'Resistenza misurata dal cono; non è il numero di colpi.', 'MPa'],
    fs: ['Attrito laterale locale', 'Resistenza misurata dal manicotto della punta.', 'kPa'],
    u2: ['Pressione interstiziale', 'Pressione misurata dietro la punta CPTu. Non è la profondità della falda.', 'kPa'],
    N: ['Numero di colpi SPT grezzo', 'N misurato sui 30 cm finali della prova SPT standard; non N60 e non colpi DPSH. La profondità z della riga è la quota di fine prova (fondo dei 30 cm contati), non quella di inizio.', 'colpi/30 cm'],
    Vs: ['Velocità delle onde di taglio', 'Velocità assegnata alla profondità di misura.', 'm/s'],
    FC: ['Contenuto di fini', 'Passante al setaccio da 0,075 mm, in percentuale in massa. Se il certificato riporta il passante a un altro diametro (per esempio 0,063 mm), leggere FC sulla curva granulometrica a 0,075 mm: i due valori non coincidono. Facoltativo nel file: per SPT serve nel file oppure negli strati.', '%']
  };
  const colonne = {CPTE:['z','qc','fs','FC'], CPTM:['z','qc','fs','FC'], CPTU:['z','qc','fs','u2','FC'], SPT:['z','N','FC'], VS:['z','Vs','FC']};
  function aggiorna() {
    const tipo=$('imTipo').value, keys=colonne[tipo]||colonne.CPTU;
    $('guidaImporta').innerHTML = '<h3>Quali dati devo inserire?</h3><p>Usa le misure del rapporto di prova, non risultati già normalizzati. Le sigle significano:</p><div class="table-scroll"><table class="data-table guide-table"><thead><tr><th>Sigla</th><th>Misura richiesta</th><th>Unità iniziale</th></tr></thead><tbody>'+ keys.map(k=>'<tr><td>'+k+'</td><td><b>'+diz[k][0]+'</b><br><span>'+diz[k][1]+'</span></td><td>'+diz[k][2]+'</td></tr>').join('')+'</tbody></table></div>'+ (tipo==='CPTE'?'<p class="hint">CPT a punta elettrica senza misura u2. Per una CPT a punta meccanica scegli il tipo «CPT a punta meccanica (con correzione)».</p>':'') +
      ((tipo==='CPTE'||tipo==='CPTU'||tipo==='CPTM')?'<details class="dpsh-help"><summary>Ho una CPT a punta meccanica (CPTM): posso usarla?</summary><p><b>Sì, scegliendo il tipo «CPT a punta meccanica (con correzione)».</b> I metodi CPT sono calibrati su prove con punta elettrica o piezocono: la punta meccanica misura qc e fs con una geometria e una sequenza di avanzamento diverse e, usata senza correzioni, sottostima la suscettibilità (volume CNR-CentroMS «Pratiche correnti», 2024, § 3.2.1.2).</p><p>LiquiSite applica la correzione di Facciorusso, Madiai e Vannucchi (2017, Bull. Earthquake Eng. 15(9), Eq. 2 e 3) a qc1Ncs e alla soglia di Ic. È una stima empirica, con incertezza di circa ±10 su qc1Ncs, tarata su 44 siti del Nord e Centro Italia. Inserisci qc e fs letti alla stessa quota, come da rapporto di prova.</p><p>Con la punta meccanica la PL non è calcolata e il criterio 3 non è valutato; sotto qc1Ncs circa 69 la correzione non è a favore di sicurezza (avviso nei risultati).</p></details>':'') +
      (tipo==='SPT'?'<div class="alert alert-warn" id="guidaQuotaSpt"><span class="alert-title">Profondità della SPT: quota di fine prova</span>Inserisci in z la quota di <b>fine prova</b>, cioè il fondo dei 30 cm contati, non la quota di inizio. Esempio: il certificato riporta «SPT 6,00–6,45 m, N = 5+7+9» → z = 6,45 m e N = 16 (7 + 9, i due tratti da 15 cm finali). LiquiSite attribuisce la prova allo strato che contiene il tratto contato (intervallo (da, a]): con la quota di inizio, una prova vicina a un confine di strato può prendere FC e limiti dello strato sbagliato.</div>':'')+
      '<details class="dpsh-help"><summary>Ho una DPSH (o un’altra prova DP) oppure valori N60 già corretti: come procedo?</summary><p><b>Non inserirli nella colonna N SPT.</b> I colpi DP non sono equivalenti ai colpi SPT e il motore applica a N SPT grezzo energia, aste, foro, campionatore e normalizzazione: inserire N60 come N duplicherebbe le correzioni.</p><p><b>Prova DP: dalla versione 1.2 usa «Importa da SoilSite (DP)»</b> nel pannello delle prove. Elabora prima la prova in SoilSite (strumento, E<sub>R</sub> del penetrometro con origine e motivazione) e salva il file <code>.soilsite.json</code>: LiquiSite ricalcola N<sub>60,E</sub> con il codice di SoilSite e lo usa nel solo metodo di Boulanger &amp; Idriss (2014). È una stima di confronto in bozza, non una SPT misurata: FS e IL sono marcati «bozza» e la stampa riporta dichiarazione e provenienza.</p><p>L’ingresso diretto di N60 già corretto, senza il file di SoilSite, non è supportato: non cambiare i coefficienti a tentativi per far accettare i dati.</p></details>';
    const required=LiquiProgetto.TIPI_PROVA[tipo]?.colonne||keys;
    $('imTesto').placeholder=required.join('\t')+'\nIncolla sotto le intestazioni le tue misure, una riga per profondità.\nPuoi usare virgola o punto decimale scegliendo il formato qui sotto.';
    for(const k of keys){const l=document.querySelector('label[for="imM_'+k+'"]');if(l)l.textContent=diz[k][0]+' ('+k+')'+(required.includes(k)?' *':' — facoltativo');}
    if(!$('imTesto').value.trim()) { $('imErrori').innerHTML='<p class="hint">In attesa dei dati: incolla la tabella o scegli un file. L’esempio dimostrativo non viene inserito automaticamente.</p>'; }
  }
  new MutationObserver(aggiorna).observe($('imMappa'),{childList:true});
  $('imModello').onclick=()=>{
    const keys=LiquiProgetto.TIPI_PROVA[$('imTipo').value].colonne.concat(['FC']);
    const header=[...new Set(keys)].map(k=>k+' ['+diz[k][2]+']').join(';')+'\r\n';
    const url=URL.createObjectURL(new Blob(['\ufeff'+header],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='modello-'+$('imTipo').value.toLowerCase()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('imIntestazioni').onclick=()=>{
    if($('imTesto').value.trim()&&!confirm('Sostituire il testo con le sole intestazioni? I dati presenti nel riquadro verranno rimossi.'))return;
    const keys=LiquiProgetto.TIPI_PROVA[$('imTipo').value].colonne;
    $('imSep').value=';';$('imDec').value=',';
    $('imTesto').value=keys.join(';')+'\n';$('imTesto').dispatchEvent(new Event('input',{bubbles:true}));$('imTesto').focus();
  };
})();
