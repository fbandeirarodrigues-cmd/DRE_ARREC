/*
 * perfil.js
 * Aba "Forecast e Perfil de Pagamento": meta × resultado do mês em andamento (com o forecast do fechamento),
 * o perfil de pagamento por carteira, a virada de mês (contas vencidas pagas no mês seguinte),
 * os clientes que "escorregam" o pagamento e, em sanfona, as premissas e a acurácia do forecast.
 * Dados: forecast.js (planilha Arrecadação Diária) e o perfil lido dos "Acomp. de Arrecadação" dos 3 meses mais recentes.
 */
(function (raiz) {
  "use strict";
  const G = () => raiz.Graficos;
  const FI = () => raiz.FcInicial; // forecast inicial: estado do botão e cores (painel.js)
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const MESES_L = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ok = (v) => typeof v === "number" && isFinite(v);
  const N0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }), N1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    N2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const neg = (v, txt) => (v < 0 ? `<span class="vneg">${txt}</span>` : txt);
  const mi = (v) => (ok(v) ? neg(v, `${v < 0 ? "−" : ""}R$ ${N2.format(Math.abs(v) / 1e6)} Mi`) : "—");
  const mil = (v) => (ok(v) ? neg(v, `${v < 0 ? "−" : ""}R$ ${N0.format(Math.abs(v) / 1e3)} mil`) : "—");
  const reais = (v) => (ok(v) ? neg(v, `${v < 0 ? "−" : ""}R$ ${N0.format(Math.abs(v))}`) : "—");
  const pct = (v, d = 1) => (ok(v) ? neg(v, `${(d ? N1 : N0).format(v * 100)}%`) : "—");
  const pct2 = (v) => (ok(v) ? `${v >= 0 ? "+" : "−"}${N2.format(Math.abs(v) * 100)}%` : "—");
  const pctS = (v) => (ok(v) ? neg(v, `${v >= 0 ? "+" : "−"}${N1.format(Math.abs(v) * 100)}%`) : "—");
  const dm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const mesAbr = (ym) => `${MESES[+ym.slice(5, 7) - 1]}/${ym.slice(2, 4)}`;
  const nomeCar = (c) => { const s = String(c || "").replace(/^\d+\.\s*/, "").trim(); return !s || s === "-" ? "Sem carteira" : s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); };
  const semAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
  const nomeSup = (s) => s.charAt(0) + s.slice(1).toLowerCase();

  // histograma de atraso: posição i = atraso (i − 10) dias; 71 = antes de −10; 72 = depois de 60
  function resumoAtraso(h) {
    const tot = h.reduce((a, b) => a + b, 0);
    if (!tot) return null;
    const ate = (d) => { let s = h[71]; for (let i = 0; i <= Math.min(70, d + 10); i++) s += h[i]; return s / tot; };
    const quantil = (q) => { let s = h[71]; if (s / tot >= q) return -11; for (let i = 0; i <= 70; i++) { s += h[i]; if (s / tot >= q) return i - 10; } return 61; };
    return { tot, venc: ate(0), d5: ate(5), d30: ate(30), mediana: quantil(0.5), p80: quantil(0.8) };
  }
  const prazo = (d) => (d <= -11 ? "antes do venc." : d > 60 ? "mais de 60 dias" : d <= 0 ? "até o venc." : `${d} dia${d > 1 ? "s" : ""}`);

  function render(el, ctx) {
    const { sup, fc, meta, rfMeta, perfil, executivo } = ctx;
    const P = perfil && perfil.porCarteira ? perfil : null;
    const ym = ctx.ym, mesNome = `${MESES_L[+ym.slice(5, 7) - 1]}/${ym.slice(2, 4)}`;
    const pills = ctx.sups.map((s) => `<button type="button" data-sup="${s}" class="${s === sup ? "ativo" : ""}">${nomeSup(s)}</button>`).join("");
    const anos = [...new Set((ctx.meses || [ym]).map((m) => m.slice(0, 4)))].sort().reverse();
    const meses = (ctx.meses || [ym]).filter((m) => m.startsWith(ym.slice(0, 4))).map((m) => `<option value="${m}"${m === ym ? " selected" : ""}>${MESES_L[+m.slice(5, 7) - 1]}/${m.slice(0, 4)}${m === ctx.ymAtual && fc && !fc.fechado ? " (em andamento)" : m > ctx.ymAtual ? " (previsão)" : ""}</option>`).join("");
    let h = `<div class="pf-cab"><div><h2>Forecast</h2>
      <div class="dica">${fc && fc.futuro ? `${esc(mesNome)} · previsão (${fc.n} dias úteis): forecast do ano para o mês, com o formato diário do mesmo mês do ano anterior` : !fc ? `${esc(mesNome)} · sem forecast para este mês (a base precisa de 12 meses anteriores)` : fc.fechado ? `${esc(mesNome)} · mês fechado (${fc.n} dias úteis): o que o forecast previu × realizado` : `${esc(mesNome)} em andamento · dados até ${dm(fc.data)} (${fc.du}º de ${fc.n} dias úteis)`}</div></div>
      <div class="pf-cab-ctl"><label class="pf-mes">Ano <select id="pfAno" aria-label="Ano do forecast">${anos.map((a) => `<option value="${a}"${a === ym.slice(0, 4) ? " selected" : ""}>${a}</option>`).join("")}</select></label>
      <label class="pf-mes">Mês <select id="pfMes" aria-label="Mês do forecast">${meses}</select></label>
      <div class="pilulas pf-sup" role="group" aria-label="Diretoria">${pills}</div></div></div>`;

    // ---------- 1. Meta × resultado ----------
    if (fc && fc.futuro) {
      const R = fc.reajuste, gapF = meta ? fc.total - meta : null, var1 = fc.ant ? fc.ini / fc.ant - 1 : null;
      h += `<section class="pf-bloco"><h3>Previsão do mês</h3><div class="pf-tiles pf-tiles5">
        <div class="pf-tile pf-fc" title="Forecast atual do mês: a previsão do ano corrigida pela metade do desvio do ano até agora (desvio ${pctS(fc.desvio)} em ${fc.nFech} ${fc.nFech === 1 ? "mês fechado" : "meses fechados"})."><span>Forecast atual do mês</span><b>${mi(fc.total)}</b><small>previsão ${pctS(fc.corr)} (metade do desvio do ano)</small></div>
        <div class="pf-tile pf-ini"><span>Previsão do ano para o mês</span><b>${mi(fc.ini)}</b><small>${var1 != null ? `${pctS(var1)} vs ${mesAbr(ctx.ym.replace(/^\d{4}/, String(+ctx.ym.slice(0, 4) - 1)))}` : "&nbsp;"}</small></div>
        <div class="pf-tile"><span>Mesmo mês do ano anterior</span><b>${mi(fc.ant)}</b><small>realizado</small></div>
        <div class="pf-tile"><span>Reajuste no caixa do mês</span><b>${R ? pct2(R.r * fc.rampa) : "—"}</b><small>${R ? `${pct(fc.rampa, 0)} do reajuste de ${pct2(R.r)}` : "sem reajuste cadastrado"}</small></div>
        <div class="pf-tile ${gapF == null ? "" : gapF >= 0 ? "bom" : "ruim"}"><span>Forecast vs meta${rfMeta ? ` (${esc(rfMeta)})` : ""}</span><b>${gapF == null ? "—" : mi(gapF)}</b><small>${meta ? `${pct(fc.total / meta)} da meta` : "sem meta no orçamento para o mês"}</small></div>
      </div>
      <div class="pf-graf"><canvas id="pfGraf"></canvas></div>
      <div class="dica" id="pfGrafDica">Acumulado previsto por dia útil · cinza tracejado = forecast${meta ? ` · verde = ${esc(rfMeta)}` : ""}. O formato pelos dias vem do mesmo mês do ano anterior; quando o mês começar, entra o forecast diário pelo vencimento.</div></section>`;
    } else if (fc && fc.fechado) {
      const I = fc.inicial, real = fc.realizado, gapR = meta ? real - meta : null;
      const dica = I ? `Forecast inicial: feito só com os dados do 1º dia útil (${dm(I.data)}). Acurácia = 100% − |forecast ÷ realizado − 1|.` : "";
      h += `<section class="pf-bloco"><h3>Meta × resultado do mês</h3><div class="pf-tiles${I ? " pf-tiles5" : ""}">
        <div class="pf-tile"><span>Meta do mês (${esc(rfMeta || "sem RF")})</span><b>${meta ? mi(meta) : "—"}</b><small>RF3 = meta do ano</small></div>
        <div class="pf-tile pf-real"><span>Realizado no mês</span><b>${mi(real)}</b><small>${meta ? `${pct(real / meta)} da meta` : "&nbsp;"}</small></div>
        <div class="pf-tile pf-fc" title="Forecast final: o feito no penúltimo dia útil do mês."><span>Forecast final (penúltimo DU)</span><b>${mi(fc.final)}</b><small>acurácia ${pct(1 - Math.abs(fc.eFinal))} · erro ${pctS(fc.eFinal)}</small></div>
        ${I ? `<div class="pf-tile pf-ini" title="${esc(dica)}"><span>Forecast inicial (1º DU)</span><b>${mi(I.total)}</b><small>acurácia ${pct(1 - Math.abs(I.eIniMes))}${I.diaria ? ` · diária ${pct(I.diaria.ac)}` : ""} · erro ${pctS(I.eIniMes)}</small>
          <small class="pf-ini-d">Final vs inicial: <b>${fc.final - I.total >= 0 ? "+" : ""}${mi(fc.final - I.total)}</b> (${pctS(fc.final / I.total - 1)})</small></div>` : ""}
        <div class="pf-tile ${gapR == null ? "" : gapR >= 0 ? "bom" : "ruim"}"><span>Resultado vs meta</span><b>${gapR == null ? "—" : mi(gapR)}</b><small>${meta ? `${pctS(real / meta - 1)} · ${pct(real / meta)} da meta` : "&nbsp;"}</small></div>
      </div>
      <p class="pf-frase"><b>Mês fechado:</b> realizado de <b>${mi(real)}</b>${meta ? ` (${pct(real / meta)} da meta)` : ""}.${I ? ` O forecast inicial (${dm(I.data)}) previa <b>${mi(I.total)}</b> (erro ${pctS(I.eIniMes)})` : ""} e o final, no penúltimo dia útil, <b>${mi(fc.final)}</b> (erro ${pctS(fc.eFinal)}).${I && I.diaria ? ` Acurácia diária do inicial: <b>${pct(I.diaria.ac)}</b>${I.acDiaHist != null ? ` (média dos 12 meses anteriores: ${pct(I.acDiaHist)})` : ""}.` : ""}</p>
      ${I ? `<div class="pf-graf-bar no-print"><button type="button" class="fc-ini-btn${FI() && FI().ver() ? " ativo" : ""}" id="pfIniBtn" aria-pressed="${FI() && FI().ver() ? "true" : "false"}" title="Mostrar ou esconder a linha do forecast inicial (feito com os dados do 1º dia útil do mês)">Forecast inicial</button>
        ${I.diaria ? `<span class="pilulas pf-modo" role="group" aria-label="Visão do gráfico"><button type="button" data-modo="acum" class="${verAcDia ? "" : "ativo"}">Acumulado</button><button type="button" data-modo="acdia" class="${verAcDia ? "ativo" : ""}" title="Acurácia de cada dia: quanto o forecast inicial acertou o arrecadado do dia">Acurácia diária</button></span>` : ""}</div>` : ""}
      <div class="pf-graf"><canvas id="pfGraf"></canvas></div>
      <div class="dica" id="pfGrafDica">${verAcDia ? dicaAcDia(fc) : dicaAcum(fc, rfMeta)}</div></section>`;
    } else if (fc) {
      const gap = meta ? fc.total - meta : null, rest = fc.n - fc.du;
      const precisa = meta && rest > 0 ? (meta - fc.realizado) / rest : null, projDia = rest > 0 ? fc.restante / rest : null;
      h += `<section class="pf-bloco"><h3>Meta × resultado do mês</h3><div class="pf-tiles${fc.inicial ? " pf-tiles5" : ""}">
        <div class="pf-tile"><span>Meta do mês (${esc(rfMeta || "sem RF")})</span><b>${meta ? mi(meta) : "—"}</b><small>RF3 = meta do ano</small></div>
        <div class="pf-tile"><span>Realizado até ${dm(fc.data)}</span><b>${mi(fc.realizado)}</b><small>${meta ? `${pct(fc.realizado / meta)} da meta` : "&nbsp;"}</small></div>
        <div class="pf-tile pf-fc"><span>Forecast do mês</span><b>${mi(fc.total)}</b><small>acurácia ${ok(fc.mae) ? pct(1 - fc.mae) : "—"} · faixa ${mi(fc.min)} a ${mi(fc.max)}</small></div>
        ${fc.inicial ? (() => { const I = fc.inicial, dv = fc.total - I.total;
          const dica = `Forecast inicial: a mesma conta do forecast feita só com os dados do 1º dia útil (${dm(I.data)}). Fica fixo no mês; o forecast vivo se recalibra a cada dia com o realizado.`
            + (ok(I.maeIni) ? ` Nos últimos ${I.hist.length} meses fechados, o inicial errou em média ${(Math.abs(I.maeIni) * 100).toFixed(1).replace(".", ",")}% e o vivo no fim do mês ${(Math.abs(I.maeVivo) * 100).toFixed(1).replace(".", ",")}%.` : "");
          return `<div class="pf-tile pf-ini" title="${esc(dica)}"><span>Forecast inicial (1º DU)</span><b>${mi(I.total)}</b><small>acurácia ${ok(I.maeIni) ? pct(1 - I.maeIni) : "—"}${I.diaria ? ` · diária ${pct(I.diaria.ac)}` : ""}${meta ? ` · ${pct(I.total / meta)} da meta` : ""}</small>
            <small class="pf-ini-d">Atual vs inicial: <b>${dv >= 0 ? "+" : ""}${mi(dv)}</b> (${pctS(fc.total / I.total - 1)})</small></div>`; })() : ""}
        <div class="pf-tile ${gap == null ? "" : gap >= 0 ? "bom" : "ruim"}"><span>Resultado esperado vs meta</span><b>${gap == null ? "—" : mi(gap)}</b><small>${meta ? `${pctS(fc.total / meta - 1)} · ${pct(fc.total / meta)} da meta` : "&nbsp;"}</small></div>
      </div>
      ${precisa != null && fc.realizado >= meta ? `<p class="pf-frase"><b>Meta do mês já batida:</b> ${mi(fc.realizado)} realizados, <b>${mi(fc.realizado - meta)} acima</b> da meta. O forecast projeta mais <b>${mi(fc.restante)}</b> ${rest === 1 ? "no último dia útil" : `nos ${rest} dias úteis restantes (${mi(projDia)} por dia útil)`}, fechando o mês em <b>${mi(fc.total)} (${pct(fc.total / meta)} da meta)</b>.</p>` : ""}
      ${precisa != null && fc.realizado < meta ? `<p class="pf-frase">Para bater a meta faltam <b>${mi(meta - fc.realizado)}</b> em ${rest} dias úteis: <b>${mi(precisa)}</b> por dia útil. O forecast projeta <b>${mi(projDia)}</b> por dia útil${precisa > projDia ? `, <span class="vneg">${mi(projDia - precisa)} por dia abaixo do necessário</span>` : ", acima do necessário"}.</p>` : ""}
      ${fc.inicial ? `<div class="pf-graf-bar no-print"><button type="button" class="fc-ini-btn${FI() && FI().ver() ? " ativo" : ""}" id="pfIniBtn" aria-pressed="${FI() && FI().ver() ? "true" : "false"}" title="Mostrar ou esconder a linha do forecast inicial (feito com os dados do 1º dia útil do mês)">Forecast inicial</button>
        ${fc.inicial.diaria ? `<span class="pilulas pf-modo" role="group" aria-label="Visão do gráfico"><button type="button" data-modo="acum" class="${verAcDia ? "" : "ativo"}">Acumulado</button><button type="button" data-modo="acdia" class="${verAcDia ? "ativo" : ""}" title="Acurácia de cada dia: quanto o forecast inicial acertou o arrecadado do dia">Acurácia diária</button></span>` : ""}</div>` : ""}
      <div class="pf-graf"><canvas id="pfGraf"></canvas></div>
      <div class="dica" id="pfGrafDica">${verAcDia ? dicaAcDia(fc) : dicaAcum(fc, rfMeta)}</div></section>`;
    }

    // ---------- 1a. Forecast do ano ----------
    const AN = ctx.anual;
    if (AN) {
      const R = AN.reajuste, metaT = ctx.metaAno && ctx.metaAno.every(Boolean) ? ctx.metaAno.reduce((s, x) => s + x.v, 0) : null;
      const vAnt = AN.totIni / AN.totAnt - 1, rfAno = ctx.rfAno || null, temReal = ctx.metaAno && ctx.metaAno.some((x) => x && x.real);
      h += `<section class="pf-bloco pf-ano"><h3>Forecast do ano ${AN.ano}</h3>
        <div class="pf-tiles pf-tiles5">
        <div class="pf-tile pf-ini" title="Previsão do ano: feita no começo do ano e fixa. Cada mês = média do mesmo mês de ${AN.ano - 1} e da sazonalidade de ${AN.nAnos} ${AN.nAnos === 1 ? "ano" : "anos"} × a média mensal de ${AN.ano - 1}, × (1 + reajuste × parte do reajuste que já chega ao caixa)."><span>Previsão do ano ${AN.ano}</span><b>${mi(AN.totIni)}</b><small>${pctS(vAnt)} vs ${AN.ano - 1}${R ? ` · reajuste ${pct2(R.r)}` : ""}</small></div>
        <div class="pf-tile pf-fc" title="Forecast atual do ano: realizado dos meses fechados + forecast do mês em andamento + meses futuros × (1 + metade do desvio do ano)."><span>Forecast atual ${AN.ano}</span><b>${mi(AN.totAtual)}</b><small>${pctS(AN.totAtual / AN.totIni - 1)} vs previsão do ano</small></div>
        <div class="pf-tile pf-real"><span>Realizado no ano</span><b>${AN.nFech ? mi(AN.realAno) : "—"}</b><small>${AN.nFech ? `${AN.nFech} ${AN.nFech === 1 ? "mês fechado" : "meses fechados"} · ${pctS(AN.realAno / AN.iniFech - 1)} vs previsão` : "entra quando o mês fecha"}</small></div>
        <div class="pf-tile" title="Acurácia da previsão do ano nos meses fechados (no total e na média de cada mês) e, para comparar, a do forecast inicial de cada mês (1º dia útil)."><span>Acurácia da previsão</span><b>${AN.acAte != null ? pct(AN.acAte) : "—"}</b><small>${AN.acMes != null ? `média mensal ${pct(AN.acMes)}${AN.acIniMes != null ? ` · inicial do mês ${pct(AN.acIniMes)}` : ""}` : "a partir do 1º mês fechado"}</small></div>
        <button type="button" class="pf-tile pf-tile-btn ${metaT == null ? "" : AN.totAtual >= metaT ? "bom" : "ruim"}" data-anometa="1" title="Ver o % da meta mês a mês"><span>% da meta do ano${rfAno ? ` (${esc(rfAno)}${temReal ? "*" : ""})` : ""} ›</span><b>${metaT == null ? "—" : pct(AN.totAtual / metaT)}</b><small>${metaT == null ? "sem meta do ano no orçamento · ver por mês" : `atual ${mi(AN.totAtual)} de ${mi(metaT)} · ${AN.totAtual - metaT >= 0 ? "+" : ""}${mi(AN.totAtual - metaT)}`}</small></button>
        </div>
        <div class="pf-graf-bar no-print">${(ctx.rfsAno || []).length ? `<span class="pf-rf-rot">Meta:</span><span class="pilulas pf-modo pf-rfano" role="group" aria-label="RF da meta do ano">${ctx.rfsAno.map((r) => `<button type="button" data-rfano="${r}" class="${r === rfAno ? "ativo" : ""}">${esc(r)}</button>`).join("")}</span>` : ""}${AN.meses.some((x) => x.iniMes != null) ? `<button type="button" class="fc-ini-btn pf-ini-ano${verIniAno ? " ativo" : ""}" aria-pressed="${verIniAno}"${verAno === "mensal" ? "" : " hidden"} title="Mostrar ou esconder o forecast inicial de cada mês (1º dia útil), como um traço sobre a barra laranja">Inicial do mês</button>` : ""}<span class="pilulas pf-modo pf-anom" role="group" aria-label="Visão do forecast do ano">${[["mensal", "Mensal"], ["acum", "Acumulado"], ["tri", "Trimestral"]].map(([k, n]) => `<button type="button" data-anom="${k}" class="${verAno === k ? "ativo" : ""}">${n}</button>`).join("")}</span></div>
        <div class="pf-graf pf-graf-ano"><canvas id="pfAnoGraf"></canvas></div>
        ${temReal ? `<div class="dica">* ${esc(rfAno)} sem orçado em algum mês fechado: nesse mês o realizado vale como meta.</div>` : ""}
        <div class="dica">Laranja = previsão do ano · azul = realizado · cinza = forecast atual${rfAno ? ` · verde = ${esc(rfAno)} · no topo, desvio vs meta (forecast atual − meta, em R$ Mi e %)` : ""}.</div></section>`;
    }

    // ---------- 1b. Cenários, lista para fechar a meta e proteger o forecast ----------
    const FE = ctx.fechar, listaF = FE && FE.lista ? (FE.lista[sup] || []) : [], protF = FE && FE.proteger ? (FE.proteger[sup] || []) : [];
    const T = ctx.trat, ymT = FE ? FE.mes : ym;
    let tabelaCen = null;
    const nomeX = (x) => (x.fat ? "Faturão " + x.fat : x.n || "Ligação " + x.l);
    const nomeCel = (x, lista, i) => x.fat && x.mb && x.mb.length ? `<button type="button" class="pf-fat" data-lista="${lista}" data-i="${i}" title="Ver as unidades do faturão">${esc(nomeX(x))} ›</button>` : `<b>${esc(nomeX(x))}</b>`;
    const tx = FE && FE.taxas ? FE.taxas[sup] : null;
    const ligB = (l) => `<button type="button" class="op-lig" data-lig="${l}" title="Clique para copiar o número da ligação">${l}</button>`;
    const quem = (x) => { const e = !x.fat && executivo ? executivo(x.l) : null; return e && e.txt ? ` · <span class="op-exe" title="${esc("Responsável na Carteira Executiva: " + (e.longo || e.txt))}">👤 ${esc(e.txt)}</span>` : ""; };
    // coluna Cliente no formato do One Page: nome + curva na 1ª linha; carteira (ou ligações do faturão) e executivo embaixo
    const cliCel = (x, lista, i) => `${nomeCel(x, lista, i)}${x.k && x.k !== "-" ? ` <span class="op-tag">${esc(x.k)}</span>` : ""}<small>${esc([x.c && x.c !== "-" ? x.c : "sem carteira", x.fat ? `${x.ligs} ligações` : ""].filter(Boolean).join(" · "))}${quem(x)}</small>`;
    const ligCel = (x) => `<td class="pf-ligc">${x.fat ? "—" : ligB(x.l)}</td>`;
    const pontos = (x) => `<span class="pf-pontos">${(FE.mesesPg || []).map((m) => `<i class="${x.meses.includes(m) ? "ok" : ""}" title="${mesAbr(m)}"></i>`).join("")}</span>`;
    const tratCel = (x, i, lista) => { if (!T) return ""; const inf = T.info(x.l, ymT);
      return `<button type="button" class="pf-trat" data-lista="${lista}" data-i="${i}" title="Registrar ou ver as tratativas">${inf.chip || "Tratar"}</button>`; }; // só o chip; o texto fica no popup da tratativa
    const rec = listaF.filter((x) => !x.des), des = listaF.filter((x) => x.des);
    const somaV = (L) => L.reduce((a, x) => a + x.saldo, 0);
    const vRec = somaV(rec), vDes = somaV(des), vProt = protF.reduce((a, x) => a + x.v, 0);
    if (fc && !fc.fechado && !fc.futuro && meta && FE) {
      const gap = meta - fc.total, regua = FE.regua ? FE.regua[sup] : 3000;
      const nM = (FE.mesesPg || []).length;
      const nFat = (L) => L.filter((x) => x.fat).length, nUni = (L) => L.reduce((a, x) => a + (x.ligs || 1), 0);
      const qtd = (L) => L.length ? `${N0.format(L.length)}<small>${nFat(L) ? `${nFat(L)} ${nFat(L) > 1 ? "faturões" : "faturão"} · ` : ""}${N0.format(nUni(L))} ligaç${nUni(L) > 1 ? "ões" : "ão"}</small>` : "—";
      const linhaCen = (rot, L, add, v, cls, nota) => `<tr class="${cls || ""}"><td>${rot}${nota ? `<small>${nota}</small>` : ""}</td><td>${L ? qtd(L) : "—"}</td><td>${add == null ? "—" : add < 0 ? `<span class="vneg">${mi(add)}</span>` : "+" + mi(add)}</td><td>${mi(v)}</td><td>${pct(v / meta)}</td><td>${v >= meta ? '<span class="pf-ok">meta batida</span>' : `<span class="vneg">${mi(v - meta)}</span>`}</td></tr>`;
      const natural = tx && tx.natural != null ? `Em ${mesAbr(tx.mes)}, ${pct(tx.natural, 0)} dos clientes nessa situação pagaram sozinhos depois do dia ${tx.dia} (o forecast já conta com eles) e só ${pct(tx.repete, 1)} de quem já tinha pago voltou a pagar.` : "";
      // cenários em cards-botão: o clique mostra a lista do cenário (forecast = garantir os pontuais)
      const fecha = (v) => `<b>${mi(v)}</b> · ${pct(v / meta)} da meta`;
      const falta = (v) => (v >= meta ? `<span class="pf-ok">meta batida</span>` : `falta <span class="vneg">${mi(v - meta)}</span>`);
      const ligs = (L) => `${nFat(L) ? `${nFat(L)} ${nFat(L) > 1 ? "faturões" : "faturão"} · ` : ""}${N0.format(nUni(L))} ligaç${nUni(L) > 1 ? "ões" : "ão"}`;
      const atv = (k) => (abaCen[sup] === k ? " ativo" : "");
      if (!abaCen[sup] || (abaCen[sup] === "prot" && !protF.length)) abaCen[sup] = "rec";
      h += `<section class="pf-bloco pf-cen"><div class="pf-h3"><h3>Cenários de fechamento</h3><span class="dica">clique no cenário para ver os clientes · clique no número da ligação para copiar</span></div>
        <div class="pf-cards">
          <button type="button" class="pf-card c-fc${atv("prot")}" data-cen="prot" ${protF.length ? "" : "disabled"}>
            <span class="pf-card-t">1. Forecast</span>
            <span class="pf-card-v"><b>${mi(fc.total)}</b><i>|</i><b>${pct(fc.total / meta)}</b></span>
            <span class="pf-card-d">da meta · ${falta(fc.total)}</span>
            <span class="pf-card-g"><em>Garantir o forecast</em>${protF.length ? `${protF.length} pontua${protF.length > 1 ? "is" : "l"} com ${mi(vProt)} a vencer · se escorregarem: <b>${mi(fc.total - vProt)}</b> (${pct((fc.total - vProt) / meta)})` : "nenhum pontual com conta a vencer até o fim do mês"}</span>
          </button>
          <button type="button" class="pf-card c-rec${atv("rec")}" data-cen="rec">
            <span class="pf-card-t">2. + Recuperáveis</span>
            <span class="pf-card-v"><b>${N0.format(rec.length)}</b><i>|</i><b>+${mi(vRec)}</b></span>
            <span class="pf-card-d">${rec.length ? ligs(rec) : "nenhum cliente nos critérios"} · pagam normalmente</span>
            <span class="pf-card-g"><em>Fechamento</em>${fecha(fc.total + vRec)} · ${falta(fc.total + vRec)}</span>
          </button>
          <button type="button" class="pf-card c-des${atv("des")}" data-cen="des" ${des.length ? "" : "disabled"}>
            <span class="pf-card-t">3. + Desafiadores</span>
            <span class="pf-card-v"><b>${N0.format(des.length)}</b><i>|</i><b>+${mi(vDes)}</b></span>
            <span class="pf-card-d">${des.length ? ligs(des) + " · " : ""}jurídicos, pagamento irregular ou 4 a 6 contas</span>
            <span class="pf-card-g"><em>Fechamento com recuperáveis</em>${fecha(fc.total + vRec + vDes)} · ${falta(fc.total + vRec + vDes)}</span>
          </button>
        </div>
        <p class="dica">Faturão conta como 1 cliente: se a secretaria paga o faturão, recebemos a referência de todas as unidades. Cenários 2 e 3 = potencial se o saldo vencido for recebido no mês (Saldo de contas${ctx.sdcData ? ` de ${esc(ctx.sdcData)}` : ""}). ${natural}</p></section>`;

      // listas: top 10 na tela; "ver todos" abre o popup com a lista inteira; Excel em cada lista
      const topN = 5;
      const linhaRec = (x, i, s) => `<tr><td>${i + 1}</td><td>${cliCel(x, "rec", i)}</td>${ligCel(x)}<td>${pontos(x)}</td>
          <td>${N0.format(x.contas)}</td><td><span class="vneg">${reais(x.saldo)}</span></td>${gap > 0 ? `<td>${pct(s / gap, 0)}</td>` : ""}${T ? `<td class="pf-tcel">${tratCel(x, i, "rec")}</td>` : ""}</tr>`;
      const linhaDes = (x, i) => `<tr><td>${i + 1}</td><td>${cliCel(x, "des", i)}</td>${ligCel(x)}
          <td>${x.des.map((m) => `<span class="pf-tag ${m === "jurídico" ? "jur" : ""}">${esc(m)}</span>`).join(" ")}${x.dp != null ? `<small>atraso médio ${x.dp} dias</small>` : ""}</td>
          <td>${pontos(x)}</td><td>${N0.format(x.contas)}</td><td><span class="vneg">${reais(x.saldo)}</span>${x.multa + x.juros > 0 ? `<small>multa ${reais(x.multa)} · juros ${reais(x.juros)}</small>` : ""}</td>
          ${T ? `<td class="pf-tcel">${tratCel(x, i, "des")}</td>` : ""}</tr>`;
      const linhaProt = (x, i) => `<tr><td>${i + 1}</td><td>${cliCel(x, "prot", i)}</td>${ligCel(x)}
          <td>${dm(x.venc)}</td><td>${x.dp <= 0 ? "em dia" : `${x.dp} dia${x.dp > 1 ? "s" : ""}`}</td><td>${reais(x.v)}</td>${T ? `<td class="pf-tcel">${tratCel(x, i, "prot")}</td>` : ""}</tr>`;
      const cabs = {
        rec: `<th>#</th><th>Cliente</th><th>Nº ligação</th><th>Pagou em</th><th>Contas</th><th>Saldo vencido</th>${gap > 0 ? "<th>% do gap</th>" : ""}${T ? "<th>Tratativa</th>" : ""}`,
        des: `<th>#</th><th>Cliente</th><th>Nº ligação</th><th>Por que é desafiador</th><th>Pagou em</th><th>Contas</th><th>Saldo vencido</th>${T ? "<th>Tratativa</th>" : ""}`,
        prot: `<th>#</th><th>Cliente</th><th>Nº ligação</th><th>Vencimento</th><th>Atraso médio</th><th>Conta do mês</th>${T ? "<th>Tratativa</th>" : ""}`,
      };
      tabelaCen = (tipo, n) => {
        const L = tipo === "rec" ? rec : tipo === "des" ? des : protF; let s = 0;
        const rows = L.slice(0, n).map((x, i) => (tipo === "rec" ? linhaRec(x, i, (s += x.saldo)) : tipo === "des" ? linhaDes(x, i) : linhaProt(x, i))).join("");
        return `<table class="pf-tab pf-esc pf-l-${tipo}"><thead><tr>${cabs[tipo]}</tr></thead><tbody>${rows}</tbody></table>`;
      };
      const rodape = (tipo, L) => L.length > topN ? `<button type="button" class="pf-todos" data-todos="${tipo}">Ver todos os ${N0.format(L.length)} clientes ›</button>` : "";
      const xls = (tipo, L) => L.length ? `<button type="button" class="btn-op pf-xls" data-xls="${tipo}">⬇ Excel (${N0.format(L.length)})</button>` : "";

      h += `<section class="pf-bloco pf-fechar pf-lcen" data-lista-cen="rec"${abaCen[sup] === "rec" ? "" : " hidden"}><div class="pf-h3"><h3>${gap > 0 ? "Para fechar a meta: clientes recuperáveis" : "Reforço: clientes recuperáveis"}</h3>${xls("rec", rec)}</div>
        ${!FE.temMes ? `<p class="dica">Falta o "Acomp. de Arrecadação" do mês para saber quem ainda não pagou.</p>` : `
        <p class="pf-frase">${gap > 0 ? `Gap de <b class="vneg">${mi(-gap)}</b> para o ${esc(rfMeta)}. Recuperáveis cobrem <b>${pct(vRec / gap, 0)}</b>; com os desafiadores, <b>${pct((vRec + vDes) / gap, 0)}</b>.` : `O forecast já cobre o ${esc(rfMeta)}; estes clientes ampliam a margem.`}
        Critério: não pagaram nada em ${mesAbr(FE.mes)}, pagaram em pelo menos 1 dos ${nM} meses anteriores, têm de 1 a 6 contas vencidas por ligação e ${reais(regua)} ou mais (faturão entra inteiro).</p>
        ${rec.length ? tabelaCen("rec", topN) + rodape("rec", rec) : `<p class="dica">Nenhum cliente recuperável nos critérios.</p>`}`}</section>`;

      if (des.length) h += `<section class="pf-bloco pf-des pf-lcen" data-lista-cen="des"${abaCen[sup] === "des" ? "" : " hidden"}><div class="pf-h3"><h3>Desafiadores: análise cliente a cliente</h3>${xls("des", des)}</div>
        <p class="pf-frase">Débitos mais difíceis de recuperar: <b>${des.length}</b> clientes com <b>${mi(vDes)}</b> vencidos. Dependem de negociação dedicada e não entram no cenário 2.</p>
        ${tabelaCen("des", topN)}${rodape("des", des)}</section>`;

      if (protF.length) h += `<section class="pf-bloco pf-prot pf-lcen" data-lista-cen="prot"${abaCen[sup] === "prot" ? "" : " hidden"}><div class="pf-h3"><h3>Proteger o forecast: pontuais com conta a vencer</h3>${xls("prot", protF)}</div>
        <p class="pf-frase">O forecast conta com estes <b>${protF.length}</b> clientes que costumam pagar em dia: <b>${mi(vProt)}</b> em contas que vencem até o fim do mês e ainda sem pagamento. Um lembrete antes do vencimento evita que escorreguem para o mês seguinte.</p>
        ${tabelaCen("prot", topN)}${rodape("prot", protF)}</section>`;
    }

    // ---------- 2. Perfil de pagamento por carteira ----------
    const linhasCar = [];
    if (P) {
      let totSup = 0;
      for (const [k, hh] of Object.entries(P.porCarteira)) if (k.startsWith(sup + "|")) totSup += hh.reduce((a, b) => a + b, 0);
      for (const [k, hh] of Object.entries(P.porCarteira)) {
        if (!k.startsWith(sup + "|")) continue;
        const r = resumoAtraso(hh); if (!r || r.tot / totSup < 0.002) continue;
        const car = k.slice(sup.length + 1), chaveFc = fc && fc.porCarteira ? Object.keys(fc.porCarteira).find((c) => semAcento(c) === semAcento(car)) : null, pc = chaveFc ? fc.porCarteira[chaveFc] : null;
        const hq = P.qtdCarteira && P.qtdCarteira[k] ? P.qtdCarteira[k] : null;
        const hl = P.ligCarteira && P.ligCarteira[k] ? P.ligCarteira[k] : null;
        linhasCar.push(Object.assign(r, { car, h: hh, q: hq, lg: hl, qtot: hq ? hq.reduce((a, b) => a + b, 0) : 0, peso: r.tot / totSup, restante: pc ? pc.restante : null }));
      }
      linhasCar.sort((a, b) => b.peso - a.peso);
    }
    if (linhasCar.length) {
      // barra: cada cor tem o próprio balão (data-*), mostrado pelo .pf-tip ao passar o mouse
      const nM = Math.max(1, P.meses.length);
      const qFx = (q, a, b) => { if (!q) return null; let s = 0; for (let i = a; i <= b; i++) s += q[i]; return s; };
      const barra = (x) => { const q = x.q, fx = [["b1", "Até o vencimento", x.venc, q ? q[71] + qFx(q, 0, 10) : null], ["b2", "1 a 5 dias depois do vencimento", x.d5 - x.venc, qFx(q, 11, 15)],
          ["b3", "6 a 30 dias depois do vencimento", x.d30 - x.d5, qFx(q, 16, 40)], ["b4", "Mais de 30 dias depois do vencimento", 1 - x.d30, q ? qFx(q, 41, 70) + q[72] : null]];
        return `<div class="pf-barra">${fx.map(([c, t, v, n], j) => `<i class="${c}" style="width:${v * 100}%" data-tip-t="${esc(t)}" data-tip-v="${esc(`${pct(v)} do valor pago · média de ${mi(x.tot * v / nM)} por mês${n != null && x.qtot ? ` · ${N0.format(Math.round(n / nM))} faturas${x.lg ? ` de ${N0.format(Math.round(x.lg[8 + j] / nM))} ligações` : ""} por mês` : ""}`)}"></i>`).join("")}</div>`; };
      // quadro enxuto (3.29.4): barra + em dia + atraso típico + quanto ainda entra; "Sem carteira" vai para a nota
      const semCar = linhasCar.filter((x) => nomeCar(x.car) === "Sem carteira"), visiveis = linhasCar.filter((x) => nomeCar(x.car) !== "Sem carteira");
      const princ = visiveis[0], relevantes = visiveis.filter((x) => x.peso >= 0.03);
      const rapidas = relevantes.filter((x) => x !== princ && x.p80 <= 5).map((x) => esc(nomeCar(x.car)));
      const maisLenta = relevantes.slice().sort((a, b) => b.p80 - a.p80)[0];
      const lista = (a) => a.length > 1 ? a.slice(0, -1).join(", ") + " e " + a[a.length - 1] : a[0];
      const frase = princ ? `<b>${esc(nomeCar(princ.car))}</b> é ${pct(princ.peso, 0)} da arrecadação: paga ${pct(princ.venc, 0)} até o vencimento e leva <b>${prazo(princ.p80)}</b> para chegar a 80% do valor.`
        + (rapidas.length ? ` Pagam rápido (80% em até 5 dias): ${lista(rapidas)}.` : "")
        + (maisLenta && maisLenta !== princ && maisLenta.p80 > princ.p80 ? ` A mais lenta é <b>${esc(nomeCar(maisLenta.car))}</b> (${pct(maisLenta.peso, 0)} da arrecadação): <b>${prazo(maisLenta.p80)}</b>.` : "") : "";
      h += `<section class="pf-bloco"><h3>Perfil de pagamento por carteira</h3>
        <p class="pf-frase">${frase}</p>
        <table class="pf-tab pf-perfil"><thead><tr><th>Carteira</th><th>Peso</th><th class="pf-col-barra">Quando paga (de cada R$ 100 pagos)</th><th title="Parte do valor paga até o dia do vencimento">Paga em dia</th><th title="Dias depois do vencimento até a carteira chegar a 80% do valor pago">Atraso típico</th>${fc ? `<th title="Quanto o forecast ainda espera receber desta carteira até o fim do mês">Ainda entra em ${mesAbr(ym)}</th>` : ""}</tr></thead><tbody>
        ${visiveis.map((x) => `<tr><td><button type="button" class="pf-car" data-car="${esc(x.car)}" title="Ver o detalhe do perfil de pagamento">${esc(nomeCar(x.car))} ›</button></td><td>${pct(x.peso)}</td><td class="pf-col-barra">${barra(x)}</td><td>${pct(x.venc, 0)}</td><td>${prazo(x.p80)}</td>${fc ? `<td>${x.restante != null ? mi(x.restante) : "—"}</td>` : ""}</tr>`).join("")}
        </tbody></table>
        <div class="pf-leg"><span><i class="b1"></i>até o vencimento</span><span><i class="b2"></i>1 a 5 dias</span><span><i class="b3"></i>6 a 30 dias</span><span><i class="b4"></i>mais de 30 dias</span>
        <span class="dica">Atraso típico = dias até chegar a 80% do valor. Pagamentos com crédito em ${P.meses.map(mesAbr).join(", ")}${semCar.length ? ` · Sem carteira (${pct(semCar[0].peso)} da arrecadação) fora do quadro` : ""} · clique na carteira para ver o detalhe</span></div></section>`;
    } else {
      h += `<section class="pf-bloco"><h3>Perfil de pagamento por carteira</h3><p class="dica">${ctx.clientesMsg || "Conecte a pasta com os arquivos \"Acomp. de Arrecadação\" dos últimos meses para ver o perfil de pagamento."}</p></section>`;
    }

    // ---------- 3. Virada de mês e clientes que escorregam ----------
    let tabEsc = null, escLista = [];
    if (P && P.meses.length) {
      const col = P.meses.map((m) => {
        const V = P.virada[m] || {}, E = (P.escStats && P.escStats[m]) || {};
        let noMes = 0, antes = 0, nE = 0, vE = 0;
        for (const [k, v] of Object.entries(V)) if (k.startsWith(sup + "|")) { noMes += v[0]; antes += v[1]; }
        for (const [k, v] of Object.entries(E)) if (k.startsWith(sup + "|")) { nE += v[0]; vE += v[1]; }
        return { m, noMes, antes, nE, vE, tot: noMes + antes };
      });
      h += `<section class="pf-bloco"><h3>Virada de mês: o que se paga atrasado</h3>
        <p class="pf-frase">Parte do que entra em cada mês é conta vencida em meses anteriores. Quando o cliente "escorrega" a conta para o mês seguinte e paga duas de uma vez, o mês em que ela venceu perde arrecadação e o mês seguinte ganha.</p>
        <table class="pf-tab pf-virada"><thead><tr><th></th>${col.map((c) => `<th>${mesAbr(c.m)}</th>`).join("")}</tr></thead><tbody>
        <tr><td>Arrecadado no mês (contas com vencimento)</td>${col.map((c) => `<td>${mi(c.tot)}</td>`).join("")}</tr>
        <tr><td>… de contas vencidas em meses anteriores</td>${col.map((c) => `<td>${mi(c.antes)} <small>${c.tot ? pct(c.antes / c.tot) : ""}</small></td>`).join("")}</tr>
        <tr><td>Clientes que pagaram 2 contas ou mais no mês</td>${col.map((c) => `<td>${N0.format(c.nE)}</td>`).join("")}</tr>
        <tr><td>… valor atrasado pago junto com a conta do mês</td>${col.map((c) => `<td>${mi(c.vE)}</td>`).join("")}</tr>
        </tbody></table></section>`;

      const lista = (P.escorregam || []).filter((x) => x.s === sup);
      if (lista.length) {
        const nM = P.meses.length;
        tabEsc = (n) => `<table class="pf-tab pf-esc"><thead><tr><th>Cliente</th><th>Carteira</th><th>Meses (de ${nM})</th><th>Atrasado pago junto</th><th>Contas atrasadas</th></tr></thead><tbody>
          ${lista.slice(0, n).map((x) => { const e = executivo ? executivo(x.l) : null;
            return `<tr><td><b>${esc(x.n || "—")}</b><small>${x.l}${e && e.txt ? " · 👤 " + esc(e.txt) : ""}</small></td><td>${esc(nomeCar(x.c))}</td>
            <td><span class="pf-pontos">${P.meses.map((m) => `<i class="${x.meses.includes(m) ? "on" : ""}" title="${mesAbr(m)}"></i>`).join("")}</span> ${x.meses.length}</td><td>${reais(x.at)}</td><td>${N0.format(x.contas)}</td></tr>`; }).join("")}
          </tbody></table>`;
        escLista = lista;
        h += `<section class="pf-bloco"><div class="pf-h3"><h3>Clientes que escorregam o pagamento</h3><button type="button" class="btn-op" id="pfExcel">⬇ Excel (${lista.length})</button></div>
          <p class="dica">Pagaram no mesmo mês uma conta vencida em mês anterior e a conta do mês (R$ 1 mil ou mais atrasado). Ordem: meses em que repetiu, depois valor.</p>
          ${tabEsc(5)}${lista.length > 5 ? `<button type="button" class="pf-todos" data-esc="1">Ver todos os ${N0.format(lista.length)} clientes ›</button>` : ""}</section>`;
      }
    }

    // ---------- 4. Sanfonas: premissas, acurácia, histórico ----------
    const ac = fc && fc.acuracia;
    h += `<section class="pf-bloco pf-sanfonas">
      <details><summary>Premissas do forecast</summary><ul class="pf-ul">
        <li><b>Base:</b> planilha Arrecadação Diária (arrecadação e vencimento arrecadável por carteira e dia útil) desde 2024; os últimos 12 meses entram no ajuste.</li>
        <li><b>1. Vencimento × % pago, por carteira:</b> a arrecadação de cada dia útil é explicada pelo que venceu de 0 a 22 dias úteis antes, com o % de pagamento e o prazo aprendidos de cada carteira. Nem tudo que vence é pago: o modelo aprende a adimplência de cada carteira.</li>
        <li><b>2. Curva de participação:</b> quanto do mês costuma estar arrecadado até o dia útil de hoje (40% o mesmo mês do ano anterior, 60% a média dos 3 meses anteriores).</li>
        <li><b>3. Combinação:</b> peso do vencimento de 75% até o 5º dia útil, 50% até o 10º e 35% depois (no fim do mês a curva fica mais confiável).</li>
        <li><b>4. Distribuição pelos dias, por carteira:</b> o total de cada carteira vem do passo 1; o jeito de espalhar esse total pelos dias úteis é o formato que menos errou os dias dos 12 meses anteriores (escolhido de novo a cada mês, sem mudar o total). Formatos: <i>vencimento</i> (a curva do passo 1); <i>vencimento ajustado</i> (o mesmo, corrigido pelo dia da semana, pelos dias corridos acumulados no crédito, como segunda-feira e dia após feriado, e pela posição no mês: 1º, 2º, penúltimo e último dia útil); <i>histórico</i> (participação de cada dia útil nos 3 meses anteriores e no mesmo mês do ano anterior); <i>igual nos dias</i> (para carteiras que pagam em bloco, como o faturão do Público, em que não dá para prever o dia); <i>misto</i> (metade vencimento, metade histórico).${fc && fc.porCarteira ? ` Neste mês: ${Object.entries(fc.porCarteira).filter(([c]) => nomeCar(c) !== "Sem carteira").sort(([a], [b]) => a.localeCompare(b)).map(([c, x]) => `${esc(nomeCar(c))} = ${({ venc: "vencimento", ajuste: "vencimento ajustado", hist: "histórico", plano: "igual nos dias", meio: "misto" })[x.forma] || "vencimento"}`).join(" · ")}.` : ""}</li>
        <li><b>Vencimento atípico:</b> um dia com vencimento acima de 2× o percentil 98 da carteira é limitado (ex.: lançamentos que nunca são pagos).</li>
        <li><b>Créditos já lançados</b> com data futura na planilha são o mínimo de cada dia.</li>
        <li><b>Não entram:</b> repasse e desconto SAC (o forecast é da arrecadação comercial).</li>
        <li class="pf-li-tit"><b>Métricas</b></li>
        <li><b>Previsão do ano</b> (barras laranja, feita no começo do ano e fixa): cada mês = média de (a) o mesmo mês do ano anterior e (b) a sazonalidade média dos anos completos da base (mês ÷ média mensal do ano) × a média mensal do ano anterior, tudo à mesma tarifa; depois × (1 + reajuste × parte do reajuste que já chega ao caixa no mês). O mês do ano anterior ainda em andamento entra pelo forecast dele. Teste em 2025 e 2026, feito só com os dados do fim do ano anterior: erro médio por mês de 3,2% (contra 3,4% usando só o mesmo mês do ano anterior). <b>Forecast inicial do mês</b> (traço sobre a barra laranja) = o do 1º dia útil, pelas faturas: é outra previsão, feita já dentro do mês, por isso acerta mais. <b>Forecast atual</b> = realizado dos meses fechados + forecast do mês em andamento + meses futuros × (1 + metade do desvio do ano): no teste, corrigir pela metade errou menos (3,0% por mês) que pelo desvio inteiro (3,5%) ou sem correção (3,1%). Acurácia da previsão = 100% − |Σ previsão ÷ Σ realizado − 1| nos meses fechados; média mensal = média de 100% − |previsão ÷ realizado − 1|. Meta do ano: escolhida nos botões "Meta" (os RFs com orçamento no ano); abre no RF3 do ano anterior (para 2027, o RF3T26), que é a meta do ano. Mês sem orçado no RF escolhido: fechado usa o realizado como meta (marcado com *); em aberto fica sem meta e o ano fica sem total. % da meta = forecast atual ÷ meta; no popup, mês a mês. <b>Desvio vs meta</b> (faixa no topo do gráfico do ano) = forecast atual − meta de cada coluna, em R$ milhões e em % da meta (no Acumulado, somas até o mês; no Trimestral, do trimestre); nos meses fechados o forecast atual é o realizado.</li>
        <li><b>Reajuste</b>: 2026 = 9,8% a partir da referência 12/25 (na base aparece como 9,7% na Leste e 9,8% no Interior). 2027: Bloco 1 (matrícula começa com 1) +5,2684% e Bloco 4 (começa com 4; na Leste só Paquetá, ~0,3% das ligações) +6,6113%, a partir da referência 12/26. A 12/26 traz o reajuste pro rata dos dias (de +0,4% no grupo 401 a +4,8% no 420, ≈ 47% do reajuste); cheio a partir da 01/27. Parte que chega ao caixa: o caixa de um mês vem 17% da referência do mês, 45% da anterior, 30% de 2 meses antes e 8% de mais antigas (Acomp out e nov/26) → jan/27 38%, fev 77%, mar 96%, abr 98%, depois 100%.</li>
        <li><b>Mês futuro</b> (seletor "Mês", marcado "previsão"): total = forecast atual do ano para o mês; formato pelos dias úteis = participação de cada dia no mesmo mês do ano anterior. Quando o mês começa, vale o forecast diário pelo vencimento.</li>
        <li><b>Mês fechado</b> (seletor "Mês" no topo, últimos 13 meses): forecast final = a projeção feita no penúltimo dia útil; forecast inicial = a feita só com o 1º dia útil. Acurácia = 100% − |forecast ÷ realizado − 1|; acurácia diária do inicial com todos os dias do mês. As listas para fechar a meta só aparecem no mês em andamento.</li>
        <li><b>Forecast do mês (vivo):</b> realizado até a data + previsão dos dias úteis que faltam; recalculado a cada atualização da planilha.</li>
        <li><b>Acurácia do forecast (card):</b> 1 − erro médio do modelo neste mesmo ponto do mês (faixa de dias úteis), simulando cada dia útil dos últimos 12 meses fechados. Erro de um mês = (forecast do mês − realizado do mês) ÷ realizado do mês.</li>
        <li><b>Faixa:</b> forecast ± o erro que cobre 80% dos casos nesse mesmo ponto do mês, nos últimos 12 meses fechados.</li>
        <li><b>Forecast inicial:</b> a mesma conta feita só com os dados do 1º dia útil, sem usar os créditos dos dias seguintes; fica fixo no mês. Acurácia do inicial = 1 − erro médio do forecast feito no 1º dia útil, nos últimos 12 meses fechados.</li>
        <li><b>Atual vs inicial:</b> forecast vivo − forecast inicial (R$ e %): quanto a previsão do mês mudou desde o 1º dia útil.</li>
        <li><b>Acurácia diária:</b> mede se o forecast inicial acertou cada dia, não só o total. Acurácia de um dia = 1 − |previsto do dia − arrecadado do dia| ÷ arrecadado do dia (mínimo 0%). Acurácia diária do mês = 1 − soma dos erros de cada dia ÷ soma do arrecadado nesses dias (dias com mais valor pesam mais), do 2º dia útil até a data da atualização; o 1º dia útil é a base do inicial e fica de fora. A média dos meses fechados é ponderada pelo realizado de cada mês.</li>
        <li><b>Cores das barras de acurácia diária:</b> azul 90% ou mais · lilás 75% a 90% · laranja abaixo de 75%.</li></ul></details>
      ${ac ? `<details><summary>Acurácia do forecast (últimos 12 meses, simulando cada dia útil)</summary>
        <table class="pf-tab"><thead><tr><th>Ponto do mês</th><th>Erro médio</th><th>80% dos casos até</th><th>Viés</th></tr></thead><tbody>
        ${ac.faixas.filter((f) => f.n).map((f) => `<tr class="${fc.du >= f.de && fc.du <= f.ate ? "pf-agora" : ""}"><td>${esc(f.rot)}${fc.du >= f.de && fc.du <= f.ate ? " (hoje)" : ""}</td><td>${pct(f.mae)}</td><td>${pct(f.p80)}</td><td>${pctS(f.vies)}</td></tr>`).join("")}
        </tbody></table>
        <table class="pf-tab pf-meses"><thead><tr><th>Mês</th><th>Realizado</th><th>Forecast no 5º DU</th><th>Erro</th><th>Forecast no 10º DU</th><th>Erro</th></tr></thead><tbody>
        ${ac.meses.slice().reverse().map((m) => { const p5 = m.pts.find((p) => p.k === 5), p10 = m.pts.find((p) => p.k === 10);
          return `<tr><td>${mesAbr(m.ym)}</td><td>${mi(m.total)}</td><td>${p5 ? mi(m.total * (1 + p5.e)) : "—"}</td><td>${p5 ? pctS(p5.e) : "—"}</td><td>${p10 ? mi(m.total * (1 + p10.e)) : "—"}</td><td>${p10 ? pctS(p10.e) : "—"}</td></tr>`; }).join("")}
        </tbody></table>
        <p class="dica">Erro = (forecast − realizado) ÷ realizado. ${ac.maeRF != null ? `Para comparar: "realizado + RF restante" erra em média ${pct(ac.maeRF)} no mesmo teste (forecast: ${pct(ac.mae)}).` : ""}</p></details>` : ""}
      ${fc && fc.inicial && fc.inicial.hist.length ? `<details><summary>Forecast inicial × vivo nos meses fechados</summary>
        <table class="pf-tab pf-meses"><thead><tr><th>Mês</th><th>Realizado</th><th>Inicial (1º DU)</th><th>Erro</th><th>Vivo (penúltimo DU)</th><th>Erro</th><th title="1 − soma dos erros de cada dia ÷ arrecadado (forecast inicial)">Acurácia diária</th></tr></thead><tbody>
        ${fc.inicial.hist.slice().reverse().map((x) => `<tr><td>${mesAbr(x.ym)}</td><td>${mi(x.real)}</td><td>${mi(x.ini)}</td><td>${pctS(x.eIni)}</td><td>${mi(x.vivo)}</td><td>${pctS(x.eVivo)}</td><td>${x.acDia != null ? pct(x.acDia) : "—"}</td></tr>`).join("")}
        </tbody><tfoot><tr><td>Erro médio</td><td></td><td></td><td>${pct(fc.inicial.maeIni)}</td><td></td><td>${pct(fc.inicial.maeVivo)}</td><td>${fc.inicial.acDiaHist != null ? pct(fc.inicial.acDiaHist) : "—"}</td></tr></tfoot></table>
        <p class="dica">Erro = (forecast − realizado) ÷ realizado. Acurácia diária = 1 − soma dos erros de cada dia ÷ arrecadado (rodapé: média ponderada pelo realizado). Este mês: inicial ${mi(fc.inicial.total)}, vivo ${mi(fc.total)}; quando o mês fechar, entra nesta tabela.</p></details>` : ""}
      ${ctx.hist && ctx.hist.length ? `<details><summary>Histórico do forecast deste mês (${ctx.hist.length} dia${ctx.hist.length > 1 ? "s" : ""})</summary>
        <table class="pf-tab"><thead><tr><th>Dados até</th><th>Forecast do mês</th>${meta ? `<th>vs ${esc(rfMeta)}</th>` : ""}</tr></thead><tbody>
        ${ctx.hist.map(([d, v]) => `<tr><td>${dm(d)}</td><td>${mi(v)}</td>${meta ? `<td>${pctS(v / meta - 1)}</td>` : ""}</tr>`).join("")}</tbody></table>
        <p class="dica">Gravado neste navegador a cada atualização. Quando o mês fechar, o erro de cada dia fica visível aqui.</p></details>` : ""}
      <details><summary>Como ler o perfil de pagamento</summary><ul class="pf-ul">
        <li>Fonte: arquivos "Acomp. de Arrecadação" dos 3 meses mais recentes (situações de pagamento válidas), cruzados com a Base_Mat para a diretoria e a carteira.</li>
        <li>Atraso = data do crédito − vencimento da conta, pesado pelo valor pago.</li>
        <li>"80% pago em": prazo em que a carteira chega a 80% do valor pago.</li>
        <li>Virada de mês: valor pago no mês de contas com vencimento em meses anteriores.</li>
        <li>Cliente que escorrega: no mesmo mês pagou conta vencida em mês anterior e a conta do mês.</li></ul></details>
    </section>`;

    el.innerHTML = `<div class="pf">${h}</div>`;
    el.querySelectorAll(".pf-sup button").forEach((b) => b.addEventListener("click", () => ctx.aoMudar("sup", b.dataset.sup)));
    const sm = el.querySelector("#pfMes"); if (sm) sm.addEventListener("change", () => ctx.aoMudar("ym", sm.value));
    const sa = el.querySelector("#pfAno"); if (sa) sa.addEventListener("change", () => ctx.aoMudar("ano", sa.value));
    const bx = el.querySelector("#pfExcel");
    if (bx) bx.addEventListener("click", () => baixarEscorregam(P, sup, executivo));
    el.querySelectorAll(".pf-card").forEach((b) => b.addEventListener("click", () => {
      abaCen[sup] = b.dataset.cen;
      el.querySelectorAll(".pf-card").forEach((c) => c.classList.toggle("ativo", c === b));
      el.querySelectorAll(".pf-lcen").forEach((s) => { s.hidden = s.dataset.listaCen !== b.dataset.cen; });
    }));
    // popups (lista inteira, faturão, tratativa) e botões das listas, por delegação: valem também dentro do popup
    const pfEl = el.querySelector(".pf");
    const dlg = document.createElement("dialog"); dlg.className = "op-dlg op-trat-dlg no-print"; dlg.id = "pfTratDlg"; pfEl.appendChild(dlg);
    const dlgL = document.createElement("dialog"); dlgL.className = "op-dlg pf-lista-dlg no-print"; dlgL.id = "pfListaDlg"; pfEl.appendChild(dlgL);
    const fontes = { rec: FE && FE.lista ? (FE.lista[sup] || []).filter((x) => !x.des) : [], des: FE && FE.lista ? (FE.lista[sup] || []).filter((x) => x.des) : [], prot: FE && FE.proteger ? (FE.proteger[sup] || []) : [] };
    const titulos = { rec: "Clientes recuperáveis", des: "Desafiadores", prot: "Proteger o forecast: pontuais com conta a vencer" };
    // balão das cores da barra
    const tip = document.createElement("div"); tip.className = "pf-tip"; tip.hidden = true; pfEl.appendChild(tip);
    pfEl.addEventListener("mousemove", (ev) => {
      const s = ev.target.closest(".pf-barra i[data-tip-t]");
      if (!s) { tip.hidden = true; return; }
      tip.innerHTML = `<b>${esc(s.dataset.tipT)}</b><span>${esc(s.dataset.tipV)}</span>`; tip.className = "pf-tip t-" + s.className; tip.hidden = false;
      const w = tip.offsetWidth, x = Math.min(ev.clientX + 14, window.innerWidth - w - 8);
      tip.style.left = x + "px"; tip.style.top = (ev.clientY + 16) + "px";
    });
    pfEl.addEventListener("mouseleave", () => { tip.hidden = true; });
    pfEl.addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b || !pfEl.contains(b)) return;
      if (b.classList.contains("pf-car")) { const x = linhasCar.find((y) => y.car === b.dataset.car); if (x) abrirCarteira(dlgL, x, linhasCar, P, sup, fc, ym); return; }
      if (b.dataset.lig) { copiarLig(b); return; }
      if (b.dataset.anometa && ctx.anual) {
        dlgL.innerHTML = tabMetaAno(ctx); dlgL.querySelector(".op-fechar").addEventListener("click", () => dlgL.close()); dlgL.showModal(); return;
      }
      if (b.dataset.esc && tabEsc) {
        if (b.dataset.esc === "xls") return baixarEscorregam(P, sup, executivo);
        dlgL.innerHTML = `<div class="op-dlg-c"><div class="op-dlg-t"><div><h2>Clientes que escorregam o pagamento</h2><p>${nomeSup(sup)} · ${N0.format(escLista.length)} clientes · atrasado pago junto <b>${reais(escLista.reduce((a, x) => a + (x.at || 0), 0))}</b></p></div>
          <div class="op-dlg-b"><button type="button" class="btn-op" data-esc="xls">⬇ Excel</button><button type="button" class="op-fechar" aria-label="Fechar">✕</button></div></div>
          <div class="op-dlg-s pf-lista-s">${tabEsc(escLista.length)}</div></div>`;
        dlgL.querySelector(".op-fechar").addEventListener("click", () => dlgL.close());
        dlgL.showModal(); return;
      }
      if (b.dataset.xls) return baixarLista(b.dataset.xls, fontes[b.dataset.xls], FE, sup, executivo, ctx.sdcData);
      if (b.dataset.todos && tabelaCen) {
        const tipo = b.dataset.todos, L = fontes[tipo];
        dlgL.innerHTML = `<div class="op-dlg-c"><div class="op-dlg-t"><div><h2>${esc(titulos[tipo])}</h2><p>${nomeSup(sup)} · ${N0.format(L.length)} clientes · ${tipo === "prot" ? "conta do mês" : "saldo vencido"} <b>${reais(L.reduce((a, x) => a + (tipo === "prot" ? x.v : x.saldo), 0))}</b> · clique no número da ligação para copiar</p></div>
          <div class="op-dlg-b"><button type="button" class="btn-op pf-xls" data-xls="${tipo}">⬇ Excel</button><button type="button" class="op-fechar" aria-label="Fechar">✕</button></div></div>
          <div class="op-dlg-s pf-lista-s">${tabelaCen(tipo, L.length)}</div></div>`;
        dlgL.querySelector(".op-fechar").addEventListener("click", () => dlgL.close());
        dlgL.showModal(); return;
      }
      if (b.classList.contains("pf-fat")) return abrirFaturao(dlg, fontes[b.dataset.lista][+b.dataset.i], b.dataset.lista === "prot");
      if (b.classList.contains("pf-trat") && T) {
        const x = fontes[b.dataset.lista][+b.dataset.i]; if (!x) return;
        T.abrir(dlg, { l: x.l, n: nomeX(x), c: nomeCar(x.c), v: x.saldo != null ? x.saldo : x.v }, sup, ymT, () => { dlgL.close(); ctx.aoMudar("redesenhar"); });
      }
    });
    if (fc) grafico(fc, ctx);
    if (AN) graficoAno(ctx);
    el.querySelectorAll(".pf-rfano button").forEach((b) => b.addEventListener("click", () => ctx.aoMudar("rfano", b.dataset.rfano)));
    el.querySelectorAll(".pf-anom button").forEach((b) => b.addEventListener("click", () => {
      verAno = b.dataset.anom; el.querySelectorAll(".pf-anom button").forEach((x) => x.classList.toggle("ativo", x === b));
      const bt = el.querySelector(".pf-ini-ano"); if (bt) bt.hidden = verAno !== "mensal"; graficoAno(ctx); }));
    const bia = el.querySelector(".pf-ini-ano");
    if (bia) bia.addEventListener("click", () => { verIniAno = !verIniAno; bia.classList.toggle("ativo", verIniAno); bia.setAttribute("aria-pressed", String(verIniAno)); graficoAno(ctx); });
    const bi = el.querySelector("#pfIniBtn");
    const modo = (acdia) => {
      verAcDia = acdia;
      el.querySelectorAll(".pf-modo:not(.pf-anom):not(.pf-rfano) button").forEach((x) => x.classList.toggle("ativo", (x.dataset.modo === "acdia") === acdia));
      const d = el.querySelector("#pfGrafDica");
      if (d) d.innerHTML = verAcDia ? dicaAcDia(fc) : dicaAcum(fc, ctx.rfMeta);
      grafico(fc, ctx);
    };
    // o botão do forecast inicial continua sempre visível; na visão de acurácia, ele volta ao acumulado já com a linha
    if (bi) bi.onclick = () => {
      if (verAcDia) { if (!FI().ver()) FI().alternar(); }
      else FI().alternar();
      const v = FI().ver(); bi.classList.toggle("ativo", v); bi.setAttribute("aria-pressed", v ? "true" : "false");
      if (verAcDia) modo(false); else grafico(fc, ctx);
    };
    el.querySelectorAll(".pf-modo:not(.pf-anom):not(.pf-rfano) button").forEach((b) => b.addEventListener("click", () => modo(b.dataset.modo === "acdia")));
  }

  // popup do % da meta do ano: mês a mês, meta × forecast inicial × atual (realizado nos meses fechados)
  function tabMetaAno(ctx) {
    const AN = ctx.anual, MA = ctx.metaAno || [], rf = ctx.rfAno || null;
    const pm = (v, m) => (m ? pct(v / m) : "—"), gap = (v, m) => (m ? mi(v - m) : "—");
    let sM = 0, sI = 0, sA = 0, temM = MA.length === 12 && MA.every(Boolean);
    const dReal = (v, x) => (v != null && x.fechado ? `${mi(v - x.real)} <small>(${pctS(v / x.real - 1)})</small>` : "—");
    const linhas = AN.meses.map((x, i) => { const m = MA[i] ? MA[i].v : null; sM += m || 0; sI += x.ini; sA += x.atual;
      const sit = x.fechado ? "realizado" : x.andamento ? "em andamento" : "previsão";
      return `<tr><td>${mesAbr(x.ym)}</td><td>${m ? mi(m) + (MA[i].real ? "*" : "") : "—"}</td><td>${mi(x.ini)}</td><td>${x.iniMes != null ? mi(x.iniMes) : "—"}</td><td>${mi(x.atual)} <small class="pf-sit">${sit}</small></td>
        <td class="num"><b>${pm(x.atual, m)}</b></td><td class="num">${gap(x.atual, m)}</td><td class="num">${dReal(x.ini, x)}</td><td class="num">${dReal(x.iniMes, x)}</td></tr>`; }).join("");
    const fe = AN.meses.filter((x) => x.fechado), sR = fe.reduce((s, x) => s + x.real, 0), sPF = fe.reduce((s, x) => s + x.ini, 0);
    const fm = fe.filter((x) => x.iniMes != null), sIM = fm.reduce((s, x) => s + x.iniMes, 0), sRM = fm.reduce((s, x) => s + x.real, 0);
    return `<div class="op-dlg-c"><div class="op-dlg-t"><div><h2>% da meta · ${AN.ano}</h2><p>${nomeSup(AN.sup)} · ${rf ? `meta = ${esc(rf)}${MA.some((x) => x && x.real) ? " (* realizado como meta no mês sem orçado)" : ""}` : "sem meta do ano no orçamento"} · atual = realizado nos meses fechados, forecast no mês em andamento e previsão do ano + metade do desvio nos meses em aberto · deltas só nos meses fechados</p></div>
      <div class="op-dlg-b"><button type="button" class="op-fechar" aria-label="Fechar">✕</button></div></div>
      <div class="op-dlg-s"><table class="pf-tab pf-meta-ano"><thead><tr><th>Mês</th><th>Meta</th><th>Previsão do ano</th><th>Forecast inicial do mês</th><th>Atual</th><th>% da meta (atual)</th><th>Atual − meta</th><th>Previsão − realizado</th><th>Inicial do mês − realizado</th></tr></thead>
      <tbody>${linhas}</tbody><tfoot><tr><td>Ano</td><td>${temM ? mi(sM) : "—"}</td><td>${mi(sI)}</td><td>—</td><td>${mi(sA)}</td><td class="num"><b>${temM ? pct(sA / sM) : "—"}</b></td><td class="num">${temM ? mi(sA - sM) : "—"}</td>
        <td class="num">${fe.length ? `${mi(sPF - sR)} <small>(${pctS(sPF / sR - 1)})</small>` : "—"}</td><td class="num">${fm.length ? `${mi(sIM - sRM)} <small>(${pctS(sIM / sRM - 1)})</small>` : "—"}</td></tr></tfoot></table></div></div>`;
  }

  // visão do gráfico da aba Forecast: acumulado (padrão) ou acurácia diária do forecast inicial; começa sempre no acumulado
  let verAcDia = false, verAno = "mensal", verIniAno = false; // traço do inicial do mês: começa escondido
  // forecast do ano em barras: laranja = inicial, azul = realizado, cinza = atual dos meses em aberto; mensal, acumulado ou trimestral
  function graficoAno(ctx) {
    const g = G(), cv = document.getElementById("pfAnoGraf"); if (!g || !cv) return;
    const AN = ctx.anual, M = AN.meses, MA = ctx.metaAno || [];
    const fmt = (v) => N2.format(v);
    let rot = M.map((x) => mesAbr(x.ym)), ini = M.map((x) => x.ini), real = M.map((x) => (x.fechado ? x.real : null)),
      atual = M.map((x) => (x.fechado || Math.abs(x.atual / x.ini - 1) < 0.005 ? null : x.atual)), meta = MA.map((x) => (x ? x.v : null));
    if (verAno === "acum") {
      const run = (a, ate) => { let s = 0; return a.map((v, i) => { s += v || 0; return ate && !ate(i) ? null : s; }); };
      const nF = M.filter((x) => x.fechado).length;
      ini = run(ini); real = run(M.map((x) => x.real), (i) => i < nF); atual = run(M.map((x) => x.atual), (i) => i >= nF); // cinza: soma corrida a partir do primeiro mês em aberto
      // sem informação nova (atual = previsão do ano), a barra cinza não aparece
      atual = atual.map((v, i) => (v == null || Math.abs(v / ini[i] - 1) < 0.005 ? null : v));
      meta = meta.every((v) => v != null) ? run(meta) : meta.map(() => null);
    } else if (verAno === "tri") {
      const tri = (a, todo) => [0, 1, 2, 3].map((q) => { const p = a.slice(q * 3, q * 3 + 3); return todo && p.some((v) => v == null) ? null : p.reduce((s, v) => s + (v || 0), 0) || null; });
      rot = ["1º tri", "2º tri", "3º tri", "4º tri"];
      const fechTri = [0, 1, 2, 3].map((q) => M.slice(q * 3, q * 3 + 3).every((x) => x.fechado));
      ini = tri(ini); real = tri(real, true);
      const iniT = ini;
      atual = tri(M.map((x) => x.atual)).map((v, q) => (fechTri[q] || Math.abs(v / iniT[q] - 1) < 0.005 ? null : v)); meta = tri(meta, true);
    }
    // desvio previsto contra a meta em cada coluna: forecast atual (realizado nos meses fechados) − meta
    const prevCol = (() => { const a = M.map((x) => x.atual);
      if (verAno === "acum") { let s = 0; return a.map((v) => (s += v)); }
      if (verAno === "tri") return [0, 1, 2, 3].map((q) => a.slice(q * 3, q * 3 + 3).reduce((s, v) => s + v, 0));
      return a; })();
    const gapCol = prevCol.map((v, i) => (meta[i] ? { v: v - meta[i], p: v / meta[i] - 1 } : null)), temGap = gapCol.some(Boolean);
    const div = 1e6, d = (a) => a.map((v) => (v == null ? null : v / div));
    const ds = [
      Object.assign(g.barra ? g.barra("Previsão do ano", d(ini), "#FE952B") : { type: "bar", label: "Previsão do ano", data: d(ini), backgroundColor: "#FE952B" }, { borderRadius: 4, maxBarThickness: 34, order: 2, rotCor: "#B55E00" }),
      Object.assign({ type: "bar", label: "Realizado", data: d(real), backgroundColor: "#0027BD" }, { borderRadius: 4, maxBarThickness: 34, order: 2, rotCor: "#0027BD" }),
    ];
    if (!real.some((v) => v != null)) ds.splice(1, 1); // sem mês fechado: tira o realizado (e a legenda vazia)
    // forecast inicial do mês (1º dia útil): traço desenhado em cima da barra laranja; este conjunto só leva a legenda
    const iniMes = verAno === "mensal" && verIniAno ? M.map((x) => x.iniMes) : M.map(() => null), temIM = iniMes.some((v) => v != null);
    if (temIM) ds.push({ type: "line", label: "Forecast inicial do mês", data: rot.map(() => null), showLine: false, pointStyle: "line", pointRadius: 8,
      pointBorderColor: "#7A3E00", pointBorderWidth: 2.5, borderColor: "#7A3E00", borderWidth: 2.5, backgroundColor: "#7A3E00", order: -1 });
    if (atual.some((v) => v != null)) ds.push({ type: "bar", label: "Forecast atual", data: d(atual), backgroundColor: "#C9CDD8", borderRadius: 4, maxBarThickness: 34, order: 2, rotCor: "#6B7186" });
    if (meta.some((v) => v != null)) ds.push(Object.assign(g.linha(ctx.rfAno || MA.find(Boolean).rf, d(meta), g.COR.orcBorda, { order: 0, pointRadius: 2, borderWidth: 2 }), { rotCor: "#0E7F76", ehMeta: true }));
    // rótulos em cima das barras (e no último ponto das linhas)
    const rotulos = { id: "pfAnoRot", afterDatasetsDraw(ch) {
      const c = ch.ctx;
      const traços = [];
      if (temIM) { const m0 = ch.getDatasetMeta(0), ys = ch.scales.y;
        iniMes.forEach((v, i) => { const el = m0.data[i]; if (v == null || !el) return; const x = el.x, y = Math.round(ys.getPixelForValue(v / div)), w = (el.width || 20) / 2 + 2;
          c.save(); c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, y); c.strokeStyle = "#7A3E00"; c.lineWidth = 2.5; c.lineCap = "round"; c.stroke(); c.restore();
          traços.push({ x0: x - w, x1: x + w, y0: y - 3, y1: y + 3 }); }); }
      if (temGap) { const xs = ch.scales.x, top = ch.chartArea.top;
        c.save(); c.textAlign = "center"; c.textBaseline = "bottom";
        c.font = "700 9px Arial"; c.fillStyle = "#6B7186"; c.textAlign = "left"; c.fillText("Desvio vs meta", ch.chartArea.left + 2, top - 34); c.textAlign = "center";
        gapCol.forEach((g2, i) => { if (!g2) return; const x = xs.getPixelForValue(i), cor = g2.v < 0 ? "#D93A3F" : "#111799", s = g2.v < 0 ? "−" : "+";
          c.fillStyle = cor; c.font = "700 11px Arial"; c.fillText(`${s}${fmt(Math.abs(g2.v) / div)}`, x, top - 17);
          c.font = "700 10px Arial"; c.fillText(`${s}${N1.format(Math.abs(g2.p) * 100)}%`, x, top - 5); });
        c.restore(); }
      // rótulos sem sobreposição: barras primeiro; cada rótulo que bater em outro sobe até achar espaço
      const caixas = traços, bate = (b) => caixas.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
      const itens = [];
      ch.data.datasets.forEach((s, k) => { const m = ch.getDatasetMeta(k); if (m.hidden) return;
        const ehLinha = s.type === "line" || m.type === "line";
        m.data.forEach((el, i) => { const v = s.data[i]; if (v == null) return;
          if (ehLinha && i !== s.data.length - 1 && verAno === "acum") return;
          if (s.ehMeta && verAno !== "acum" && real[i] != null) return; // meta só nos meses (trimestres) sem realizado; com realizado, o desvio do topo já diz // meta: todos os meses no mensal e no trimestral; no acumulado só o último
          if (ehLinha && s.label === "Forecast atual" && ch.data.datasets[0].data[i] && Math.abs(v / ch.data.datasets[0].data[i] - 1) < 0.01) return;
          itens.push({ s, el, v, ehLinha }); }); });
      itens.sort((a, b) => (a.ehLinha === b.ehLinha ? 0 : a.ehLinha ? 1 : -1));
      c.save(); c.font = "700 10px Arial";
      for (const { s, el, v, ehLinha } of itens) {
        const txt = fmt(v), w = c.measureText(txt).width, h = 11;
        // linha no acumulado: rótulo na margem direita, fora das barras; no mensal e no trimestral, em cima de cada ponto
        const dir = ehLinha && verAno === "acum";
        let x = dir ? ch.chartArea.right + 4 : el.x, y = dir ? el.y + h / 2 : el.y - 4;
        const caixa = (yy) => (dir ? { x0: x, x1: x + w, y0: yy - h, y1: yy } : { x0: x - w / 2 - 1, x1: x + w / 2 + 1, y0: yy - h, y1: yy });
        // procura a posição livre mais perto: sobe e desce alternando, sem sair da área do gráfico (a faixa do desvio fica acima dela)
        const topo = ch.chartArea.top + 1, base = ch.chartArea.bottom - 2, livre = (yy) => yy - h >= topo && yy <= base && !bate(caixa(yy));
        if (!livre(y)) { let achou = null; for (let n = 1; n <= 14 && achou == null; n++) if (livre(y - n * h)) achou = y - n * h;
          for (let n = 1; n <= 14 && achou == null; n++) if (livre(y + n * h)) achou = y + n * h; if (achou != null) y = achou; }
        const b = caixa(y); caixas.push(b);
        c.textAlign = dir ? "left" : "center"; c.textBaseline = "bottom";
        c.lineWidth = 3; c.strokeStyle = "rgba(255,255,255,.95)"; c.strokeText(txt, x, y);
        c.fillStyle = s.rotCor || "#2F3444"; c.fillText(txt, x, y);
      }
      c.restore(); } };
    if (cv._ch) cv._ch.destroy();
    cv._ch = new Chart(cv, { type: "bar", data: { labels: rot, datasets: ds }, plugins: [rotulos],
      options: { maintainAspectRatio: false, layout: { padding: { top: temGap ? 52 : 18, right: 44 } }, interaction: { mode: "index", intersect: false }, datasets: { bar: { skipNull: true } },
        plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { label: (c) => (c.parsed.y == null ? null : `${c.dataset.label}: R$ ${fmt(c.parsed.y)} Mi`),
          // deltas contra o realizado (só onde há realizado)
          afterBody: (it) => { const i = it.length ? it[0].dataIndex : -1, out = [], R = real[i], P = ini[i], IM = verAno === "mensal" && i >= 0 ? M[i].iniMes : null;
            if (i >= 0 && IM != null) out.push(`Forecast inicial do mês: R$ ${fmt(IM / div)} Mi`);
            if (i >= 0 && gapCol[i]) out.push(`Desvio previsto vs meta: ${gapCol[i].v < 0 ? "−" : "+"}R$ ${fmt(Math.abs(gapCol[i].v) / div)} Mi (${gapCol[i].v < 0 ? "−" : "+"}${N1.format(Math.abs(gapCol[i].p) * 100)}%)`);
            if (i >= 0 && R != null) {
              const dl = (v) => `${v - R >= 0 ? "+" : "−"}R$ ${fmt(Math.abs(v - R) / div)} Mi (${v - R >= 0 ? "+" : "−"}${N1.format(Math.abs(v / R - 1) * 100)}%)`;
              out.push("", `Previsão do ano − realizado: ${dl(P)}`);
              if (IM != null) out.push(`Inicial do mês − realizado: ${dl(IM)}`);
            }
            return out; } } } },
        scales: { x: { grid: { display: false } }, y: { beginAtZero: true, afterDataLimits: (sc) => { sc.max = sc.max * 1.22; } /* folga para os rótulos ficarem acima das barras */, title: { display: true, text: verAno === "acum" ? "R$ milhões (acumulado)" : "R$ milhões" }, ticks: { callback: (v) => N1.format(v) } } } } });
  }
  const CORES_AC = [[0.9, "#0027BD"], [0.75, "#8A9BE6"], [0, "#FE952B"]];
  const corAc = (v) => (CORES_AC.find(([m]) => v >= m) || CORES_AC[2])[1];
  const dicaAcum = (fc, rfMeta) => `Acumulado do mês por dia útil · azul = realizado${fc.fechado ? "" : " · cinza tracejado = forecast"} · verde = ${esc(rfMeta || "meta")}${fc.inicial ? " · pontilhado laranja = forecast inicial (botão acima do gráfico)" : ""}`;
  function dicaAcDia(fc) {
    const D = fc.inicial && fc.inicial.diaria; if (!D) return "";
    return `Acurácia de cada dia = 1 − |forecast inicial do dia − arrecadado| ÷ arrecadado · barras: azul 90% ou mais, lilás 75% a 90%, laranja abaixo de 75%
      · ${fc.fechado ? "mês inteiro" : `mês até ${dm(fc.data)}`}: <b>${pct(D.ac)}</b>${fc.inicial.acDiaHist != null ? ` · média dos últimos ${fc.inicial.hist.length} meses fechados: <b>${pct(fc.inicial.acDiaHist)}</b>` : ""}
      · o 1º dia útil é a base do forecast inicial e fica de fora.`;
  }
  function graficoAcDia(fc, ctx, g) {
    const D = fc.inicial.diaria, rot = D.dias.map((d) => dm(d.data)), v = D.dias.map((d) => (d.ac == null ? null : d.ac * 100));
    const ds = [g.barra("Acurácia do dia", v, v.map((x) => corAc((x || 0) / 100)), { order: 2 }),
      g.linha("Acurácia do mês", v.map(() => D.ac * 100), "#0E7F76", { order: 1, pointRadius: 0, borderWidth: 2, borderDash: [6, 4] })];
    if (fc.inicial.acDiaHist != null) ds.push(g.linha("Média 12 meses", v.map(() => fc.inicial.acDiaHist * 100), "#9AA0B4", { order: 1, pointRadius: 0, borderWidth: 1.5, borderDash: [2, 3] }));
    const rot1 = { id: "pfAcRot", afterDatasetsDraw(ch) {
      const c = ch.ctx, m = ch.getDatasetMeta(0);
      m.data.forEach((b, i) => { if (v[i] == null) return; const tx = N0.format(v[i]) + "%";
        c.save(); c.font = "700 10px Arial"; c.textAlign = "center"; c.textBaseline = "bottom"; c.fillStyle = "#2F3444"; c.fillText(tx, b.x, b.y - 3); c.restore(); });
    } };
    g.desenhar("pfGraf", {
      data: { labels: rot, datasets: ds }, plugins: [rot1],
      options: { maintainAspectRatio: false, layout: { padding: { top: 18, right: 10 } }, interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { label: (c) => {
          if (c.datasetIndex) return `${c.dataset.label}: ${N1.format(c.parsed.y)}%`;
          const d = D.dias[c.dataIndex]; return [`Acurácia: ${N1.format(c.parsed.y)}%`, `Forecast inicial: R$ ${N2.format(d.prev / 1e6)} Mi`, `Arrecadado: R$ ${N2.format(d.real / 1e6)} Mi`]; } } } },
        scales: { y: { min: 0, max: 100, title: { display: true, text: "Acurácia do dia (%)" }, ticks: { callback: (x) => x + "%" }, grid: { color: g.COR.grade }, border: { display: false } }, x: { grid: { display: false } } } },
    });
  }

  function grafico(fc, ctx) {
    const g = G(); if (!g) return;
    if (verAcDia && fc.inicial && fc.inicial.diaria) return graficoAcDia(fc, ctx, g);
    const dias = ctx.diasMes; // [{data, du, real, orc}] dos dias úteis do mês
    const rot = [], real = [], prev = [], metaA = [];
    let sr = 0, so = 0, sp = null;
    const fcPor = {}; for (const d of fc.dias) if (d.data) fcPor[d.data] = d.v;
    for (const d of dias) {
      so += d.orc || 0;
      rot.push(dm(d.data));
      if (d.data <= fc.data) { sr += d.real || 0; real.push(sr / 1e6); prev.push(d.data === fc.data ? sr / 1e6 : null); sp = sr; }
      else { real.push(null); sp = (sp == null ? sr : sp) + (fcPor[d.data] || 0); prev.push(sp / 1e6); }
      metaA.push(ctx.meta ? so / 1e6 : null);
    }
    const fmt = (v) => N2.format(v);
    if (fc.fechado) prev.fill(null);
    const ds = [g.linha("Realizado", real, g.COR.real, { order: 1, pointRadius: 2 }), g.linha("Forecast", prev, "#9AA0B4", { order: 2, borderDash: [6, 4], pointRadius: 2, pointBorderColor: "#9AA0B4", pointBackgroundColor: "#FFFFFF" })];
    if (ctx.meta) ds.push(g.linha(ctx.rfMeta, metaA, g.COR.orcBorda, { order: 3, pointRadius: 0, borderWidth: 2 }));
    const I = fc.inicial, fi = FI();
    if (I && fi && fi.ver() && I.data) {
      const iniPor = {}; for (const d of I.dias) if (d.data) iniPor[d.data] = d.v;
      let s = null; const ini = dias.map((d) => { if (d.data < I.data) return null; s = s == null ? (d.real || 0) : s + (iniPor[d.data] || 0); return s / 1e6; });
      ds.push(Object.assign(g.linha("Forecast inicial", ini, fi.cor, { order: 0, borderDash: [2, 3], borderWidth: 2, pointRadius: 0 }), { rotCor: fi.corTxt }));
    }
    // rótulos no dia da atualização, no dia seguinte e no fim do mês, em todas as linhas;
    // no mesmo dia, a linha mais alta leva o rótulo acima do ponto e a mais baixa abaixo (não se sobrepõem)
    const ult = rot.length - 1, iHoje = dias.findIndex((d) => d.data === fc.data);
    const marcas = new Set([iHoje, iHoje + 1, ult].filter((i) => i >= 0 && i <= ult));
    const corRot = ["#0A2A9E", "#6B7186", "#0E7F76"];
    const rotulos = { id: "pfRotulos", afterDatasetsDraw(ch) {
      const c = ch.ctx;
      for (const i of marcas) {
        const pts = [];
        ch.data.datasets.forEach((d, k) => { const m = ch.getDatasetMeta(k), v = d.data[i];
          if (m.hidden || v == null || !m.data[i]) return;
          if (k === 1 && i === iHoje) return; // forecast = realizado no dia da atualização
          pts.push({ k, v, x: m.data[i].x, y: m.data[i].y }); });
        pts.sort((a, b) => a.y - b.y);
        pts.forEach((p, j) => {
          // mais alta: acima do ponto; mais baixa: abaixo; do meio: à esquerda do ponto
          const topo = j === 0, base = j === pts.length - 1 && j > 0, meio = !topo && !base;
          const tx = fmt(p.v), y = topo ? p.y - 7 : base ? p.y + 7 : p.y, x = meio ? p.x - 8 : i === ult ? p.x + 4 : p.x;
          c.save(); c.font = "700 10px Arial";
          c.textAlign = meio || i === ult ? "right" : "center"; c.textBaseline = topo ? "bottom" : base ? "top" : "middle";
          c.lineWidth = 3; c.strokeStyle = "rgba(255,255,255,.95)"; c.strokeText(tx, x, y);
          c.fillStyle = ch.data.datasets[p.k].rotCor || corRot[p.k] || "#2F3444"; c.fillText(tx, x, y); c.restore();
        });
      }
    } };
    g.desenhar("pfGraf", {
      data: { labels: rot, datasets: ds },
      plugins: [rotulos],
      options: { maintainAspectRatio: false, layout: { padding: { top: 16, right: 30, bottom: 4 } }, interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "bottom", labels: { filter: (it) => !(fc.fechado && it.text === "Forecast") && !(fc.futuro && it.text === "Realizado") } }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: R$ ${fmt(c.parsed.y)} Mi` } } },
        scales: { y: { beginAtZero: true, title: { display: true, text: "R$ milhões (acumulado)" }, grid: { color: g.COR.grade }, border: { display: false } }, x: { grid: { display: false } } } },
    });
  }

  function baixarEscorregam(P, sup, executivo) {
    const X = raiz.XlsxGravar; if (!X || !P) return;
    const lista = (P.escorregam || []).filter((x) => x.s === sup);
    const colunas = [{ t: "Nº Ligação", w: 13, tipo: "inteiro" }, { t: "Cliente", w: 44 }, { t: "Carteira", w: 15 }, { t: "Curva", w: 13 }, { t: "Executivo de contas", w: 34 },
      { t: "Meses em que escorregou", w: 22 }, { t: "Qtd. de meses", w: 10, tipo: "inteiro" }, { t: "Atrasado pago junto (R$)", w: 18, tipo: "moeda" }, { t: "Contas atrasadas pagas", w: 12, tipo: "inteiro" }];
    const linhas = lista.map((x) => { const e = executivo ? executivo(x.l) : null;
      return [x.l, x.n, nomeCar(x.c), x.k || "", e ? e.longo || e.txt : "", x.meses.map(mesAbr).join(", "), x.meses.length, x.at, x.contas]; });
    X.baixar(`Clientes_que_escorregam_${sup}_${P.meses.slice(-1)[0] || ""}.xlsx`, [{ nome: "Escorregam", colunas, linhas }]);
  }

  // unidades do faturão: [ligação, nome, saldo, contas] (lista) ou [ligação, nome, conta do mês, vencimento] (proteger)
  // popup do perfil de uma carteira: indicadores, curva acumulada (vs a superintendência) e faixas de atraso
  function abrirCarteira(dlg, x, todas, P, sup, fc, ym) {
    const nM = Math.max(1, P.meses.length), hs = new Array(73).fill(0), qs = new Array(73).fill(0);
    todas.forEach((y) => { y.h.forEach((v, i) => { hs[i] += v; }); if (y.q) y.q.forEach((v, i) => { qs[i] += v; }); });
    const totQS = qs.reduce((a, b) => a + b, 0), temQ = !!(x.q && x.qtot), temL = !!x.lg;
    const totLS = todas.reduce((a, y) => a + (y.lg ? y.lg[12] : 0), 0), ligMes = (n) => N0.format(Math.round(n / nM));
    const totS = hs.reduce((a, b) => a + b, 0), rs = resumoAtraso(hs);
    const soma = (h, ids) => ids.reduce((a, i) => a + h[i], 0);
    const faixa = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k + 10); // dias a..b -> índices
    const FX = [["Mais de 10 dias antes", [71]], ["1 a 10 dias antes", faixa(-10, -1)], ["No dia do vencimento", [10]], ["1 a 5 dias depois", faixa(1, 5)],
      ["6 a 10 dias depois", faixa(6, 10)], ["11 a 30 dias depois", faixa(11, 30)], ["31 a 60 dias depois", faixa(31, 60)], ["Mais de 60 dias depois", [72]]];
    let ac = 0, acS = 0;
    const linhas = FX.map(([t, ids], j) => { const v = soma(x.h, ids) / x.tot, vs = soma(hs, ids) / totS, n = temQ ? soma(x.q, ids) : 0; ac += v; acS += vs;
      return `<tr><td>${t}</td><td>${pct(v)}</td><td>${mi(x.tot * v / nM)}</td>${temQ ? `<td>${N0.format(Math.round(n / nM))}</td>` : ""}${temL ? `<td>${ligMes(x.lg[j])}</td>` : ""}<td><b>${pct(ac, 0)}</b></td><td class="pf-cmp">${pct(acS, 0)}</td></tr>`; }).join("");
    const k = (t, v, s) => `<div class="pf-ck"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ""}</div>`;
    const nome = nomeCar(x.car), mesTxt = P.meses.map(mesAbr).join(", ");
    dlg.innerHTML = `<div class="op-dlg-c"><div class="op-dlg-t"><div><h2>Perfil de pagamento · ${esc(nome)}</h2>
        <p>${nomeSup(sup)} · pagamentos com crédito em ${esc(mesTxt)} · ${mi(x.tot / nM)} por mês em média</p></div>
        <div class="op-dlg-b"><button type="button" class="op-fechar" aria-label="Fechar">✕</button></div></div>
      <div class="op-dlg-s pf-car-s">
        <div class="pf-cks">${k("Peso na arrecadação", pct(x.peso))}${temL ? k("Ligações que pagam por mês", ligMes(x.lg[12]), `${nomeSup(sup)}: ${ligMes(totLS)}`) : ""}${temQ ? k("Faturas pagas por mês", ligMes(x.qtot), `${nomeSup(sup)}: ${ligMes(totQS)}`) : ""}${k("Paga em dia", pct(x.venc, 0), `${nomeSup(sup)}: ${pct(rs.venc, 0)}`)}${k("Metade paga em", prazo(x.mediana), `${nomeSup(sup)}: ${prazo(rs.mediana)}`)}${k("Atraso típico (80%)", prazo(x.p80), `${nomeSup(sup)}: ${prazo(rs.p80)}`)}${fc ? k(`Ainda entra em ${mesAbr(ym)}`, x.restante != null ? mi(x.restante) : "—", "pelo forecast") : ""}</div>
        <h3>Quanto do valor já foi pago, dia a dia em relação ao vencimento</h3>
        <div class="pf-car-graf"><canvas id="pfCarGraf"></canvas></div>
        <h3>Por faixa de atraso</h3>
        <table class="pf-tab pf-car-tab"><thead><tr><th>Quando pagou</th><th>% do valor</th><th>Valor por mês</th>${temQ ? "<th>Faturas por mês</th>" : ""}${temL ? "<th>Ligações por mês</th>" : ""}<th>Acumulado (valor)</th><th class="pf-cmp">${nomeSup(sup)} (acum.)</th></tr></thead><tbody>${linhas}</tbody></table>
        ${temL ? `<p class="dica">Uma ligação que pagou contas com atrasos diferentes no mesmo mês aparece em mais de uma faixa; por isso as ligações das faixas somam mais que o total.</p>` : ""}
      </div></div>`;
    dlg.querySelector(".op-fechar").addEventListener("click", () => dlg.close());
    dlg.showModal();
    const g = G(); if (!g) return;
    const curva = (h, tot) => { const o = []; let s = h[71]; for (let i = 0; i <= 70; i++) { s += h[i]; o.push(+(s / tot * 100).toFixed(1)); } return o; };
    const rot = Array.from({ length: 71 }, (_, i) => { const d = i - 10; return d === 0 ? "venc." : (d > 0 ? "+" : "") + d; });
    const marca80 = { id: "pf80", afterDraw(ch) { const y = ch.scales.y.getPixelForValue(80), a = ch.chartArea, c = ch.ctx; c.save(); c.setLineDash([4, 4]); c.strokeStyle = "#9AA0B4"; c.beginPath(); c.moveTo(a.left, y); c.lineTo(a.right, y); c.stroke();
      c.setLineDash([]); c.fillStyle = "#6B7186"; c.font = "10px Arial"; c.textAlign = "left"; c.fillText("80%", a.left + 4, y - 4);
      const xv = ch.scales.x.getPixelForValue(10); c.strokeStyle = "#C9CEDD"; c.beginPath(); c.moveTo(xv, a.top); c.lineTo(xv, a.bottom); c.stroke(); c.restore(); } };
    g.desenhar("pfCarGraf", { type: "line", data: { labels: rot, datasets: [
        { label: nome, data: curva(x.h, x.tot), borderColor: "#0027BD", backgroundColor: "#0027BD", borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.2 },
        { label: `${nomeSup(sup)} (todas as carteiras)`, data: curva(hs, totS), borderColor: "#9AA0B4", backgroundColor: "#9AA0B4", borderWidth: 2, borderDash: [5, 4], pointRadius: 0, pointHoverRadius: 4, tension: 0.2 }] },
      plugins: [marca80],
      options: { animation: false, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { title: (it) => { const d = it[0].dataIndex - 10; return d === 0 ? "No dia do vencimento" : d < 0 ? `${-d} dia${d < -1 ? "s" : ""} antes do vencimento` : `${d} dia${d > 1 ? "s" : ""} depois do vencimento`; }, label: (c) => `${c.dataset.label}: ${String(c.parsed.y).replace(".", ",")}% já pago` } } },
        scales: { y: { min: 0, max: 100, ticks: { callback: (v) => v + "%" }, grid: { color: g.COR.grade }, border: { display: false } },
          x: { grid: { display: false }, ticks: { autoSkip: false, maxRotation: 0, callback: (v, i) => ([0, 10, 15, 20, 30, 40, 50, 60, 70].includes(i) ? rot[i] : "") }, title: { display: true, text: "dias em relação ao vencimento" } } } } });
  }

  function abrirFaturao(dlg, x, prot) {
    if (!x || !x.mb) return;
    const tot = prot ? x.v : x.saldo;
    dlg.innerHTML = `<div class="op-dlg-c">
      <div class="op-dlg-t"><div><h2>Faturão ${esc(x.fat)}</h2>
        <p>${x.mb.length} unidade${x.mb.length > 1 ? "s" : ""} · ${esc(nomeCar(x.c))} · ${prot ? "conta do mês" : "saldo vencido"} <b>${prot ? reais(tot) : `<span class="vneg">${reais(tot)}</span>`}</b></p></div>
        <div class="op-dlg-b"><button type="button" class="op-fechar" aria-label="Fechar">✕</button></div></div>
      <div class="op-dlg-s"><p class="dica">Se a secretaria pagar o faturão, recebemos a referência paga de todas as unidades abaixo. Clique no número da ligação para copiar.</p>
      <div class="pf-fat-lista"><table class="pf-tab pf-esc"><thead><tr><th>#</th><th>Ligação</th><th>Unidade</th><th>${prot ? "Vencimento" : "Contas"}</th><th>${prot ? "Conta do mês" : "Saldo vencido"}</th></tr></thead><tbody>
      ${x.mb.map((m, i) => `<tr><td>${i + 1}</td><td><button type="button" class="op-lig pf-lig" data-lig="${m[0]}" title="Clique para copiar o número da ligação">${m[0]}</button></td><td>${esc(m[1] || "—")}</td><td>${prot ? dm(m[3]) : N0.format(m[3])}</td><td>${prot ? reais(m[2]) : `<span class="vneg">${reais(m[2])}</span>`}</td></tr>`).join("")}
      </tbody></table></div></div></div>`;
    dlg.querySelector(".op-fechar").addEventListener("click", () => dlg.close());
    dlg.showModal();
  }
  async function copiarLig(b) {
    const txt = b.dataset.lig; let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) {
      const ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch (e2) { ok = false; } ta.remove();
    }
    const t0 = b.textContent; b.classList.add(ok ? "copiado" : "erro"); b.textContent = ok ? "✓ copiado" : "não copiou";
    setTimeout(() => { b.textContent = t0; b.classList.remove("copiado", "erro"); }, 1200);
  }
  const abaCen = {}; // cenário aberto por diretoria (prot | rec | des)
  // Excel de cada lista (recuperáveis, desafiadores, proteger o forecast), com as unidades dos faturões
  function baixarLista(tipo, lista, FE, sup, executivo, sdcData) {
    const X = raiz.XlsxGravar; if (!X || !lista || !lista.length) return;
    const ms = (FE && FE.mesesPg) || [], exec = (x) => { const e = !x.fat && executivo ? executivo(x.l) : null; return e ? e.longo || e.txt : ""; };
    const nome = (x) => (x.fat ? "Faturão " + x.fat : x.n || "Ligação " + x.l);
    const base = [{ t: "#", w: 5, tipo: "inteiro" }, { t: "Nº Ligação", w: 13, tipo: "inteiro" }, { t: "Cliente / Faturão", w: 46 }, { t: "Ligações", w: 9, tipo: "inteiro" }, { t: "Carteira", w: 15 }, { t: "Curva", w: 13 }, { t: "Executivo de contas", w: 34 }];
    const ini = (x, i) => [i + 1, x.fat ? null : x.l, nome(x), x.ligs, nomeCar(x.c), x.k || "", exec(x)];
    let colunas, linhas, aba, arq;
    if (tipo === "prot") {
      aba = "Proteger o forecast"; arq = "Proteger_forecast";
      colunas = base.concat([{ t: "Vencimento", w: 12 }, { t: "Atraso médio (dias)", w: 12, tipo: "inteiro" }, { t: "Conta do mês", w: 16, tipo: "moeda" }]);
      linhas = lista.map((x, i) => ini(x, i).concat([dm(x.venc), x.dp, x.v]));
    } else {
      aba = tipo === "des" ? "Desafiadores" : "Recuperáveis"; arq = tipo === "des" ? "Desafiadores" : "Recuperaveis";
      colunas = base.concat(tipo === "des" ? [{ t: "Por que é desafiador", w: 34 }, { t: "Atraso médio (dias)", w: 12, tipo: "inteiro" }] : [],
        ms.map((m) => ({ t: `Pagou em ${mesAbr(m)}`, w: 11 })),
        [{ t: "Contas vencidas", w: 10, tipo: "inteiro" }, { t: `Saldo vencido${sdcData ? " em " + sdcData : ""}`, w: 18, tipo: "moeda" }, { t: "Multa", w: 12, tipo: "moeda" }, { t: "Juros", w: 12, tipo: "moeda" }]);
      linhas = lista.map((x, i) => ini(x, i).concat(tipo === "des" ? [x.des.join(", "), x.dp] : [], ms.map((m) => (x.meses.includes(m) ? "sim" : "não")), [x.contas, x.saldo, x.multa || 0, x.juros || 0]));
    }
    const abas = [{ nome: aba, colunas, linhas }];
    const uni = []; lista.forEach((x) => (x.mb || []).forEach((m) => uni.push(["Faturão " + x.fat, m[0], m[1], tipo === "prot" ? dm(m[3]) : m[3], m[2]])));
    if (uni.length) abas.push({ nome: "Unidades dos faturões", colunas: [{ t: "Faturão", w: 46 }, { t: "Nº Ligação", w: 13, tipo: "inteiro" }, { t: "Unidade", w: 44 },
      tipo === "prot" ? { t: "Vencimento", w: 12 } : { t: "Contas vencidas", w: 10, tipo: "inteiro" }, { t: tipo === "prot" ? "Conta do mês" : "Saldo vencido", w: 16, tipo: "moeda" }], linhas: uni });
    X.baixar(`${arq}_${sup}_${(FE && FE.mes) || ""}.xlsx`, abas);
  }

  raiz.AbaForecast = { render, _resumoAtraso: resumoAtraso };
})(typeof window !== "undefined" ? window : globalThis);
