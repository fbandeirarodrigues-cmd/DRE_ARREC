/*
 * onepage.js
 * Aba "OnePage": acompanhamento diário de arrecadação numa página A4, para exportar em PDF (Imprimir / PDF).
 * Parte de cima: planilha Arrecadação Diária (mesmo modelo das abas Arrecadação e Caixa).
 * Top 5 pagantes e não pagantes: bases por cliente (clientes.js).
 */
(function (raiz) {
  "use strict";
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const MESES_L = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const nf = (d) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const N0 = nf(0), N1 = nf(1), N2 = nf(2);
  const ok = (v) => v != null && isFinite(v);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const N1p = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const mi = (v) => (ok(v) ? `${v < 0 ? "-" : ""}R$ ${N2.format(Math.abs(v) / 1e6)} Mi` : "—");
  const miC = (v) => (ok(v) ? `${N2.format(v / 1e6)} Mi` : "—");
  const mil = (v) => (ok(v) ? `R$ ${N2.format(v / 1e3)} Mil` : "—");
  const pctS = (v) => (ok(v) ? `${v >= 0 ? "+" : ""}${N1.format(v * 100)}%` : "—");
  const seta = (v) => (ok(v) ? `<span class="op-${v >= 0 ? "pos" : "neg"}">${v >= 0 ? "▲" : "▼"} ${pctS(v)}</span>` : "—");
  const dm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const dmAbrev = (d) => `${d.slice(8, 10)}/${MESES[+d.slice(5, 7) - 1]}`;
  const semana = (d) => SEM[new Date(d + "T12:00:00Z").getUTCDay()];
  const mesAbrev = (ym) => `${MESES[+ym.slice(5, 7) - 1]}./${ym.slice(2, 4)}`;
  const ultimoDia = (ym) => { const [a, m] = ym.split("-").map(Number); return `${ym}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, "0")}`; };
  const FONTE_G = "Arial, Helvetica, sans-serif"; // tipografia Águas do Rio: Arial
  const SANFONA = new Map(); // "SUP|aaaa-mm" -> semanas abertas
  const somaMes = (ym, n) => { let [a, m] = ym.split("-").map(Number); m += n; while (m < 1) { m += 12; a--; } while (m > 12) { m -= 12; a++; } return `${a}-${String(m).padStart(2, "0")}`; };

  // ctx: { modelo, f, ym, rf, orcRef(f, rf, ym), clientes: { res, estado, msg, frac }, sups, meses, aoMudar(k, v), hoje }
  function render(el, ctx) {
    zoomTela();
    const { modelo: M, f, ym, rf } = ctx, sup = f.sup, c = M.corte(sup);
    mesTrat = ym; // status da tratativa: só conta o que foi registrado no mês em análise
    const m = M.mensal(f, ym), parcial = m.parcial && ym === c.ym;
    const dataRef = parcial ? c.data : ultimoDia(ym);
    const o = ctx.orcRef(f, rf, ym), temOrc = M.orcamentoDisponivel(f) && rf && o.total != null;
    const ref = temOrc ? o.ateHoje : null, dRef = temOrc ? m.arr / ref - 1 : null;
    const ymAnt = somaMes(ym, -1), mAnt = M.mensal(f, ymAnt), oAnt = ctx.orcRef(f, rf, ymAnt);
    const nomeSup = sup.charAt(0) + sup.slice(1).toLowerCase();
    // atualização parcial pelo Acomp. de Arrecadação: "*" no realizado e uma frase na fonte (sai no PDF)
    const pA = parcial && ctx.parcial && ctx.parcial[sup] ? ctx.parcial[sup] : null;
    const titulo = `${esc(nomeSup)}: <em>${parcial ? "Arrecadação diária" : "Fechamento do mês"}</em> – ${dm(dataRef)}/${dataRef.slice(2, 4)}`;

    // Cards de orçamento: RF3 vigente (meta), o ajuste mais recente (RF1/RF2) e o RF3 anterior; o 4º card é o forecast.
    // RF3 é a meta do ano; RF1 e RF2 são ajustes do RF3 anterior à realidade do realizado.
    const ordRF = (r) => { const x = /RF(\d)T(\d\d)/.exec(r); return x ? +x[2] * 10 + +x[1] : 0; };
    const comOrcMes = M.rfsDoAno(sup, ym.slice(0, 4)).map((x) => x.rf).concat(M.rfsDoAno(sup, String(+ym.slice(0, 4) - 1)).map((x) => x.rf))
      .filter((r, i, a) => a.indexOf(r) === i && ctx.orcRef(f, r, ym).total != null).sort((a, b) => ordRF(b) - ordRF(a));
    const rf3 = comOrcMes.filter((r) => /^RF3/.test(r)), ajuste = comOrcMes.find((r) => !/^RF3/.test(r) && (!rf3[0] || ordRF(r) < ordRF(rf3[0])));
    let rfs = [rf3[0], ajuste, rf3[1]].filter(Boolean);
    if (rf && !rfs.includes(rf) && comOrcMes.includes(rf)) rfs = [rf].concat(rfs).slice(0, 3); // o RF escolhido sempre aparece
    rfs = rfs.slice(0, 3);
    const cardsRf = rfs.map((r) => {
      const x = ctx.orcRef(f, r, ym), d = m.arr / x.ateHoje - 1, aj = M.metaAjustada ? M.metaAjustada(r, sup, ym) : null;
      return `<div class="op-rf ${r === rf ? "sel" : ""}"${aj ? ` title="${esc(`Meta revisada ${aj.motivo} (valores do ${aj.de}). Pela planilha de orçamento, com o reajuste: ${mi(aj.original)}.`)}"` : ""}><div class="op-rot">${esc(r)}${aj ? "*" : ""} – ${parcial ? "até " + dm(dataRef) : "mês"}</div>
        <div class="op-rf-v">${mi(x.ateHoje)}</div><div class="op-rf-d">${seta(d)} realizado vs orçado</div><div class="op-rf-t">Total: ${mi(x.total)}</div></div>`;
    }).join("") + cardForecast();
    const ajNota = rfs.map((r) => ({ r, aj: M.metaAjustada ? M.metaAjustada(r, sup, ym) : null })).filter((x) => x.aj)
      .map((x) => `<p class="op-aj-nota">* ${esc(x.r)} ajustado: meta revisada ${esc(x.aj.motivo)} (valores do ${esc(x.aj.de)}). Pela planilha de orçamento, com o reajuste, seria ${mi(x.aj.original)}.</p>`).join("");
    function cardForecast() {
      const fc = ctx.forecast ? ctx.forecast(sup, ym) : null;
      if (!fc) return "";
      const meta = temOrc ? o.total : null, d = meta ? fc.total / meta - 1 : null;
      if (fc.fechado) { // mês fechado: o que o forecast previu contra o realizado
        const I = fc.inicial, acF = 1 - Math.abs(fc.eFinal), acI = I ? 1 - Math.abs(I.eIniMes) : null;
        return `<div class="op-rf op-fc" title="Mês fechado. Forecast final = projeção feita no penúltimo dia útil; inicial = feita no 1º dia útil (${I ? dm(I.data) : "—"}). Acurácia = 100% − |forecast ÷ realizado − 1|.">
          <div class="op-rot">Forecast – mês (fechado)</div><div class="op-rf-v">${mi(fc.final)}</div>
          <div class="op-rf-d">Acurácia <b>${N1p.format(acF * 100)}%</b> vs realizado ${mi(fc.realizado)}</div>
          <div class="op-rf-t">${I ? `Inicial ${mi(I.total)} · acurácia ${N1p.format(acI * 100)}%${I.diaria ? ` · diária ${N1p.format(I.diaria.ac * 100)}%` : ""}` : "&nbsp;"}</div></div>`;
      }
      return `<div class="op-rf op-fc" title="Forecast do fechamento do mês: realizado até ${dm(dataRef)} + projeção dos ${fc.n - fc.du} dias úteis restantes (vencimento por carteira + curva de pagamento).">
        <div class="op-rot">Forecast – mês</div><div class="op-rf-v">${mi(fc.total)}</div>
        <div class="op-rf-d">${meta ? `${seta(d)} vs ${esc(rf)}` : "&nbsp;"}</div>
        <div class="op-rf-t" title="Acurácia = 100% − erro médio do forecast neste ponto do mês (últimos 12 meses). Faixa = onde o fechamento ficou em 8 de cada 10 meses.">Acurácia ${fc.mae != null ? N1p.format((1 - fc.mae) * 100) + "%" : "—"} · faixa ${N1p.format(fc.min / 1e6)} a ${N1p.format(fc.max / 1e6)} Mi</div></div>`;
    }

    // semanas em "sanfona": a vigente e a anterior abertas por padrão; o clique abre/fecha (lembrado por diretoria e mês)
    const todasSem = M.semanas(f, temOrc ? rf : null, ym), sem = todasSem.filter((s) => s.dias.some((d) => !d.futuro));
    // já chegou na última semana do mês? (no PDF, só ela fica aberta)
    const naUltima = sem.length > 0 && todasSem.length > 0 && sem[sem.length - 1].n === todasSem[todasSem.length - 1].n;
    const chaveSem = `${sup}|${ym}`;
    if (!SANFONA.has(chaveSem)) SANFONA.set(chaveSem, new Set(sem.slice(-2).map((s) => s.n)));
    const abertas = SANFONA.get(chaveSem);
    const linhasSem = sem.map((s) => {
      const oS = s.orcAteHoje != null ? s.orcAteHoje : s.orc, dS = temOrc && oS ? s.real / oS - 1 : null;
      const fechada = !s.dias.some((d) => d.futuro) && !(parcial && s.fim >= c.data);
      const cab = `<tr class="op-sem" title="Clique para abrir ou fechar os dias"><td><b>Semana ${s.n}</b><small>${dm(s.ini).slice(0, 2)} a ${dm(s.dias.filter((d) => !d.futuro).slice(-1)[0].data)} · ${fechada ? "fechada" : "parcial até " + dm(c.data)}</small></td>
        <td class="op-orc">${temOrc ? `${esc(rf.slice(0, 3))} ${miC(oS)}` : "—"}</td><td class="op-real">${miC(s.real)}</td><td>${seta(dS)}</td></tr>`;
      return `<tbody class="op-semg ${abertas.has(s.n) ? "aberta" : ""}" data-n="${s.n}">` + cab + s.dias.filter((d) => !d.futuro).map((d) => `<tr class="op-dia"><td>${dmAbrev(d.data)} – ${semana(d.data)}</td>
        <td class="op-orc">${temOrc ? miC(d.orc) : "—"}</td><td class="op-real">${miC(d.real)}</td><td>${temOrc && d.orc ? seta(d.real / d.orc - 1) : "—"}</td></tr>`).join("") + "</tbody>";
    }).join("");
    const dicaSem = sem.length > 1 ? `<span class="no-print">clique na semana para abrir ou fechar os dias</span>` : "";

    // comparação no mesmo número de dias úteis com o mês anterior
    const cp = M.comparavel(f, ym, ymAnt), A = cp.atual, B = cp.comp;
    // mês sempre escrito: "01 a 09/Dez vs 01 a 11/Nov"
    const dMes = (d) => `${d.slice(8, 10)}/${MESES_L[+d.slice(5, 7) - 1].slice(0, 3)}`;
    const faixa = parcial ? `01 a ${dMes(c.data)} vs 01 a ${dMes(ultimoDiaUtil(M, f, ymAnt, A.du))} (${A.du} dias úteis)` : `${MESES_L[+ym.slice(5, 7) - 1]} vs ${MESES_L[+ymAnt.slice(5, 7) - 1]} (mês fechado)`;
    const comp = [["Arrecadação", mi(A.arr), mi(B.arr), A.arr, B.arr], ["Pagantes", N0.format(A.cli), N0.format(B.cli), A.cli, B.cli],
      ["Faturas", N0.format(A.fat), N0.format(B.fat), A.fat, B.fat], ["Economias", N0.format(A.eco), N0.format(B.eco), A.eco, B.eco]]
      .map(([n, a, b, va, vb]) => `<div class="op-cmp"><div class="op-rot">${n}</div><div class="op-cmp-v">${a}</div>
        <div class="op-cmp-d">${MESES_L[+ymAnt.slice(5, 7) - 1].toLowerCase()}${parcial ? ` (${A.du} d.úteis)` : ""}: ${b}</div><div class="op-cmp-p">${seta(vb ? va / vb - 1 : null)} vs ${MESES_L[+ymAnt.slice(5, 7) - 1].toLowerCase()}</div></div>`).join("");

    // top 5
    const C = ctx.clientes || {}, CL = raiz.Clientes;
    let topP, topN;
    if (C.res) {
      const tp = CL.topPagantes(C.res, sup, ym, 5);
      topP = tp && tp.length ? tp.map((x, i) => `<li><span class="op-n">${i + 1}. ${esc(x.n)}<small>${esc(x.c !== "-" ? x.c : "sem carteira")}</small></span><b>${mil(x.v)}</b></li>`).join("")
        : `<li class="op-vazio">Sem o "Acomp. de Arrecadação" de ${mesAbrev(ym)} na pasta HOST_BASES.</li>`;
      const np = CL.naoPagantes(C.res, sup, ym, ctx.hoje, 5);
      topN = np.faltam.length ? `<li class="op-vazio">Falta a Fatura de ciclo ${np.faltam.map((r) => r.slice(5) + "-" + r.slice(0, 4)).join(" e ")} na pasta HOST_BASES.</li>` : "";
      if (np.faltamArr.length) topN += `<li class="op-vazio op-aviso">⚠ Falta o Acomp. de Arrecadação de ${np.faltamArr.map(mesAbrev).join(" e ")}: sem ele não dá para saber quem pagou.</li>`;
      topN += np.lista.length ? np.lista.map((x, i) => `<li class="op-li-trat" data-l="${x.l}" title="Clique para ver ou registrar a tratativa"><span class="op-n">${i + 1}. ${esc(x.n)}<small>${esc(x.c)} · venc. ${Object.values(x.f).map((v) => dm(v[1])).join(" e ")}</small></span><span class="op-v-st"><b>${mil(x.v)}</b>${chipTrat(x.l)}</span></li>`).join("")
        : np.faltam.length === 2 ? "" : `<li class="op-vazio">Nenhum cliente das carteiras com fatura vencida e sem pagamento.</li>`;
      const av = C.res.avisos || [], ehFat = (x) => /fatura|ciclo/i.test(x);
      const liAv = (L) => L.map((x) => `<li class="op-vazio op-aviso">⚠ Arquivo ignorado: ${esc(x)}</li>`).join("");
      topN += liAv(av.filter(ehFat)); topP += liAv(av.filter((x) => !ehFat(x)));
    } else {
      const msg = C.estado === "lendo" ? `${esc(C.msg || "Lendo as bases por cliente...")} ${C.frac != null ? Math.round(C.frac * 100) + "%" : ""}`
        : C.estado === "erro" ? `Não foi possível ler as bases por cliente: ${esc(C.msg)}`
        : "Conecte a pasta HOST_BASES para ver os maiores pagantes e inadimplentes.";
      topP = topN = `<li class="op-vazio">${msg}</li>`;
    }
    const refsNp = `${mesAbrev(ymAnt).replace("./", "./")} e ${mesAbrev(ym)}`;

    const fonte = [
      `Fonte: ${esc(M.meta.arquivo || "planilha de arrecadação")}${M.meta.modificado ? ` (salva em ${new Date(M.meta.modificado).toLocaleDateString("pt-BR")})` : ""}, corte ${dm(c.data)}/${c.data.slice(2, 4)}.`,
      parcial ? `Comparação: ${faixa}.` : "",
      pA ? `* ${dm(pA.de)} a ${dm(c.data)} estimado pelo Acomp. de Arrecadação (Arrecadação Diária até ${pA.diariaAte ? dm(pA.diariaAte) : "—"}).` : "",
      C.res ? `Pagantes: Acomp. de Arrecadação de ${mesAbrev(ym)} (pagamentos quitados com crédito no mês). Inadimplentes: carteiras 1. Empresarial, 3. Público, 5. MCMV e 7. Privado, faturas das referências ${refsNp} vencidas até ${dm(somaDia(ctx.hoje, -1))} e ainda sem pagamento dessas referências no Acomp. de Arrecadação (débito em aberto hoje).` : "",
    ].filter(Boolean).join(" ");

    el.innerHTML = `
      <div class="op-controles no-print">
        <div class="pilulas claro" role="group" aria-label="Diretoria">${ctx.sups.map((s) => `<button type="button" data-sup="${s}" class="${s === sup ? "ativo" : ""}">${s}</button>`).join("")}</div>
        <div class="pilulas claro" role="group" aria-label="Referência">${M.rfsDoAno(sup, ym.slice(0, 4)).reverse().map((x) => `<button type="button" data-rf="${x.rf}" class="${x.rf === rf ? "ativo" : ""}">${x.rf}</button>`).join("")}</div>
        <label class="op-mes">Mês <select id="opMes">${ctx.meses.map((x) => `<option value="${x}" ${x === ym ? "selected" : ""}>${MESES_L[+x.slice(5, 7) - 1]}/${x.slice(0, 4)}</option>`).join("")}</select></label>
        <button type="button" class="btn-op" id="opImprimir" title="Imprimir / salvar PDF">🖨 PDF</button>
        ${ctx.baixarHtml ? `<button type="button" class="btn-op btn-op-html" id="opHtml" title="Baixar um HTML independente só desta página (abre sem conectar a pasta; tratativas em modo leitura)">⬇ HTML</button>` : ""}
      </div>
      <article class="op-pagina" data-ultima="${naUltima ? 1 : 0}">
        <header class="op-tit"><h1>${titulo}</h1></header>
        <div class="op-sec"><span>➤ Arrecadação</span><small>${MESES_L[+ymAnt.slice(5, 7) - 1]}/${ymAnt.slice(2, 4)}: ${mi(mAnt.arr)}${oAnt.total != null && temOrc ? ` (<span class="op-${mAnt.arr / oAnt.total - 1 >= 0 ? "pos" : "neg"}">${pctS(mAnt.arr / oAnt.total - 1)}</span> vs ${esc(rf)})` : ""}</small></div>
        <section class="op-hero">
          <div class="op-hero-l"><div><div class="op-rot">Realizado ${parcial ? "até " + dm(dataRef) + (pA ? "*" : "") : "no mês"}</div><div class="op-hero-v">${mi(m.arr)}</div></div>${liquidaHero(m)}</div>
          <div class="op-hero-r"><div class="op-hero-p">${seta(dRef)}</div>${temOrc ? `<div class="op-hero-n">vs ${esc(rf)} ${parcial ? "no período" : "no mês"}: ${mi(m.arr - ref)}<br>(meta ${mi(ref)})</div>` : `<div class="op-hero-n">Sem orçamento ${esc(rf || "")} neste mês</div>`}</div>
          ${temOrc ? `<div class="op-barras">
            ${parcial ? `<div class="op-b"><div class="op-b-c"><span>Parcial · 01 a ${dm(dataRef)} (${m.du} dias úteis)</span><span>${miC(m.arr)} de ${miC(ref)} · ${N1.format((m.arr / ref) * 100)}%</span></div><div class="op-trilho"><i style="width:${Math.min(100, (m.arr / ref) * 100)}%"></i></div></div>` : ""}
            <div class="op-b"><div class="op-b-c"><span>Meta final do mês (${esc(rf)})</span><span>${miC(m.arr)} de ${miC(o.total)} · ${N1.format((m.arr / o.total) * 100)}%</span></div><div class="op-trilho clara"><i style="width:${Math.min(100, (m.arr / o.total) * 100)}%"></i></div></div>
          </div>` : ""}
        </section>
        <div class="op-rfs" style="grid-template-columns:repeat(${Math.max(1, (cardsRf.match(/class="op-rf /g) || []).length)}, minmax(0,1fr))">${cardsRf}</div>${ajNota}
        <div class="op-sec2"><b>Acompanhamento semanal e diário – ${esc(rf || "")} x realizado</b><small>${dicaSem}</small></div>
        <table class="op-tab">${linhasSem}</table>
        <div class="op-graf"><span class="op-delta-rot">Delta</span><canvas id="gOnePage" role="img" aria-label="Arrecadação diária: orçado e realizado"></canvas></div>
        <div class="op-faixa">${faixa}</div>
        <div class="op-cmps">${comp}</div>
        <div class="op-sec2 ${C.res ? "com-radar" : ""}"><b>Top 5 pagantes e inadimplentes</b>${C.res ? `<button type="button" class="op-radar" title="Radar das tratativas de ${mesAbrev(ym)}: clique para ver os detalhes">${barraRadar(radar({ C, CL, sup, ym, hoje: ctx.hoje, refsNp }))}</button>` : ""}</div>
        <div class="op-tops">
          <div class="op-top bom"><div class="op-top-c"><span>Maiores pagantes – ${mesAbrev(ym)}${parcial ? ` (até ${dm(dataRef)})` : ""}</span>${C.res ? `<button type="button" class="op-mais no-print" data-lista="pag" title="Abrir os 30 maiores pagantes com detalhes">☰ Top 30</button>` : ""}</div><ol>${topP}</ol></div>
          <div class="op-top ruim"><div class="op-top-c"><span>Maiores inadimplentes – ${refsNp}</span>${C.res ? `<button type="button" class="op-mais no-print" data-lista="np" title="Abrir os 30 maiores inadimplentes com detalhes">☰ Top 30</button>` : ""}</div><ol>${topN}</ol></div>
        </div>
        <footer class="op-fonte">${fonte}</footer>
      </article>
      <dialog class="op-dlg no-print" id="opDlg" aria-label="Lista detalhada"></dialog>
      <dialog class="op-dlg op-trat-dlg no-print" id="opTrat" aria-label="Tratativa do cliente"></dialog>
      <dialog class="op-dlg op-imp-dlg no-print" id="opImp" aria-label="Imprimir"></dialog>`;
    carregarTrat().then((mudou) => { if (mudou) pintarTrat(el); });

    el.querySelector(".op-controles").onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.sup) ctx.aoMudar("sup", b.dataset.sup);
      else if (b.dataset.rf) ctx.aoMudar("rf", b.dataset.rf);
      else if (b.id === "opImprimir") perguntarImpressao(el.querySelector("#opImp"), ctx);
      else if (b.id === "opHtml" && ctx.baixarHtml) ctx.baixarHtml(b);
    };
    el.querySelector(".op-tab").onclick = (e) => {
      const tr = e.target.closest(".op-sem"); if (!tr) return;
      const g = tr.parentElement, n = +g.dataset.n;
      g.classList.toggle("aberta");
      if (g.classList.contains("aberta")) abertas.add(n); else abertas.delete(n);
    };
    const rb = el.querySelector(".op-radar"); if (rb) rb.onclick = () => abrirRadar(el.querySelector("#opDlg"), "rec");
    el.querySelector(".op-tops").onclick = (e) => {
      const li = e.target.closest(".op-li-trat");
      if (li) {
        const it = CL.naoPagantes(C.res, sup, ym, ctx.hoje, 30).lista.find((x) => String(x.l) === li.dataset.l);
        if (it) abrirTratativa(el.querySelector("#opTrat"), it, sup, () => pintarTrat(el));
        return;
      }
      const b = e.target.closest(".op-mais"); if (!b) return;
      abrirLista(el.querySelector("#opDlg"), b.dataset.lista, { C, CL, sup, ym, hoje: ctx.hoje, parcial, dataRef, refsNp });
    };
    el.querySelector("#opMes").onchange = (e) => ctx.aoMudar("ym", e.target.value);

    // gráfico diário: barras = orçado do dia, linha = realizado, delta acima
    const G = raiz.Graficos; if (!G) return;
    const dias = sem.flatMap((s) => s.dias.filter((d) => !d.futuro));
    const r = dias.map((d) => d.real / 1e6), p = dias.map((d) => (temOrc ? d.orc / 1e6 : null));
    const ch = G.desenhar("gOnePage", {
      data: { labels: dias.map((d) => dmAbrev(d.data)), datasets: [
        G.linha("Realizado", r, G.COR.real, { tension: 0, order: 1, pointRadius: 3 }),
        G.barra(`Orçado ${rf || ""}`, p, "#C9CEDD", { order: 2 })] },
      plugins: [ZOOM_MOUSE, G.pluginRotulos(0, (i, v) => N2.format(v), undefined, `700 ${dias.length > 16 ? 12 : 14}px ${FONTE_G}`),
        temOrc ? G.pluginDeltas((i) => (ok(r[i]) && ok(p[i]) ? { texto: N2.format(Math.abs(r[i] - p[i])), positivo: r[i] >= p[i] } : null), { dataset: 1, alto: 6, alternar: dias.length > 12 ? 15 : 0, fonte: `700 ${dias.length > 16 ? 11.5 : 14}px ${FONTE_G}` }) : { id: "nada" }],
      options: {
        // a página tem zoom na tela do PC: desenha o gráfico com mais pixels para não ficar borrado (e nítido no PDF)
        devicePixelRatio: Math.max(2, (window.devicePixelRatio || 1) * (parseFloat(getComputedStyle(el.querySelector(".op-pagina")).zoom) || 1)),
        // tamanho controlado aqui (a página tem zoom na tela: o redimensionamento automático contaria o zoom duas vezes)
        responsive: false,
        maintainAspectRatio: false, animation: false, layout: { padding: { top: dias.length > 12 ? 40 : 26 } }, interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11, family: FONTE_G } } }, tooltip: { callbacks: { label: (x) => `${x.dataset.label}: R$ ${N2.format(x.parsed.y)} Mi` } } },
        scales: { y: { display: false, beginAtZero: true, grace: "12%" }, x: { grid: { display: false }, ticks: { font: { size: 10, family: FONTE_G }, maxRotation: 45, minRotation: 45 } } },
      },
    });
    void ch; ajustarGrafico();
  }
  // Tamanho do gráfico = tamanho do quadro (em px sem o zoom da tela). Refeito ao redimensionar, trocar de aba e imprimir.
  function ajustarGrafico() {
    const C = raiz.Chart, ch = C && C.getChart ? C.getChart("gOnePage") : null;
    if (!ch) return;
    const q = ch.canvas.parentElement, w = q.clientWidth, h = q.clientHeight;
    if (w > 0 && h > 0 && (Math.round(ch.width) !== w || Math.round(ch.height) !== h)) ch.resize(w, h);
  }
  // Celular/tela estreita: a página mantém o molde do PC (794 px) e é reduzida inteira para caber na largura (a pessoa dá zoom se precisar).
  const LARG_PAGINA = 794;
  function zoomTela() {
    if (typeof document === "undefined") return;
    const larg = document.documentElement.clientWidth || window.innerWidth || 0;
    const z = larg && larg < LARG_PAGINA + 60 ? Math.max(0.3, Math.floor(((larg - 16) / LARG_PAGINA) * 1000) / 1000) : 1;
    document.documentElement.style.setProperty("--op-zoom-cel", String(z));
  }
  if (typeof window !== "undefined" && window.addEventListener) {
    let pendente = 0;
    zoomTela();
    const agenda = () => { cancelAnimationFrame(pendente); pendente = requestAnimationFrame(() => { zoomTela(); ajustarGrafico(); }); };
    window.addEventListener("resize", agenda);
    document.addEventListener("visibilitychange", agenda);
    if (window.matchMedia) { const mq = window.matchMedia("print"); (mq.addEventListener ? mq.addEventListener("change", ajustarGrafico) : mq.addListener(ajustarGrafico)); }
  }
  // a página tem zoom na tela do PC: corrige a posição do mouse para a dica do gráfico cair no dia certo
  const ZOOM_MOUSE = {
    id: "zoomMouse",
    beforeEvent(ch, args) {
      const z = ch.canvas.getBoundingClientRect().width / ch.width;
      if (z && Math.abs(z - 1) > 0.01 && args.event && args.event.x != null) { args.event.x /= z; args.event.y /= z; }
    },
  };
  // arrecadação líquida ao lado do realizado, com repasse, desconto SAC e o total embaixo
  function liquidaHero(m) {
    const rep = m.rep || 0, desc = m.desc || 0, tot = rep + desc;
    const v = (x) => (Math.abs(x) < 1 ? "—" : `<span class="${x < 0 ? "op-vneg" : ""}">${x < 0 ? "−" : ""}${ab(Math.abs(x))}</span>`);
    return `<div class="op-liq"><div><div class="op-rot">Líquida (L)</div><div class="op-liq-v">${mi(m.arr + tot)}</div></div>
      <div class="op-liq-d"><span>Repasse</span><b>${m.temRep === false ? "—" : v(rep)}</b><span>Desconto SAC</span><b>${v(desc)}</b><span class="t">Total</span><b class="t">${v(tot)}</b></div></div>`;
  }
  // ---------------- lista detalhada (popup) e Excel ----------------
  const dmA = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "");
  const tag = (s, cls) => (s && s !== "-" ? `<span class="op-tag ${cls || ""}">${esc(s)}</span>` : "");
  // valores abreviados na lista: R$ 116,9 mil · R$ 1,23 Mi
  const ab = (v) => !ok(v) ? "—" : Math.abs(v) >= 1e6 ? `R$ ${N2.format(v / 1e6)} Mi` : Math.abs(v) >= 1e3 ? `R$ ${N1.format(v / 1e3)} mil` : `R$ ${N0.format(v)}`;
  const eco = (e) => (e == null ? "—" : N0.format(e));
  // localidade abreviada (nome completo no tooltip e no Excel)
  const SIGLAS = { "SAO GONCALO": "SG", "ITABORAI": "ITA", "MARICA": "MAR", "TANGUA": "TAN", "SAQUAREMA": "SAQ", "RIO DE JANEIRO": "RJ", "NITEROI": "NIT" };
  const sigla = (z) => {
    const t = String(z || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
    if (!t) return "";
    if (SIGLAS[t]) return SIGLAS[t];
    const p = t.split(/\s+/).filter((w) => !/^(DE|DA|DO|DAS|DOS|E)$/.test(w));
    return p.length > 1 ? p.map((w) => w[0]).join("").slice(0, 4) : t.slice(0, 3);
  };
  const loc = (z) => (z ? `<td class="op-loc" title="${esc(z)}">${esc(sigla(z))}</td>` : `<td class="op-loc">—</td>`);
  // média de dias entre o vencimento e o pagamento (positivo = atraso), com o detalhe de cada ciclo no tooltip
  const fmtDias = (v) => (v > 0 ? "+" + v : v < 0 ? "−" + -v : "0");
  const diasPg = (dp) => {
    if (!dp) return `<td class="n op-dpg" title="Sem ciclo com fatura e pagamento nas bases lidas">—</td>`;
    const [m, det] = dp;
    const dica = `Média de ${det.length} ciclo${det.length === 1 ? "" : "s"} (vencimento → 1º pagamento):\n` +
      det.map(([r, v, p, d]) => `Ref. ${r.slice(5)}/${r.slice(2, 4)}: venceu ${dm(v)}, pagou ${dm(p)} (${fmtDias(d)} dia${Math.abs(d) === 1 ? "" : "s"})`).join("\n");
    return `<td class="n op-dpg${m > 0 ? " atraso" : ""}" title="${esc(dica)}">${fmtDias(m)}<small>${det.length} ciclo${det.length === 1 ? "" : "s"}</small></td>`;
  };
  const ST = { vencida: "vencida", avencer: "a vencer", paga: "paga", sem: "sem fatura", menor: "quitada a menor" };
  // situação da fatura; na "quitada a menor" diz em qual conta foi cobrada a diferença
  const refC = (r) => `${r.slice(5)}/${r.slice(2, 4)}`;
  const stTxt = (f) => (f.st === "menor" && f.para ? `quitada a menor · dif. na ${refC(f.para)}` : ST[f.st]);
  const dicaMenor = (f) => `Quitada a Menor: o cliente pagou parte desta conta e a diferença (R$ ${N2.format(f.dif || 0)}) foi cobrada na conta ${refC(f.para)} ("Crédito/Débito de arrecadação" na Fatura de ciclo). A diferença vence com a nova conta, então esta não conta como vencida.`;
  // responsável da Carteira Executiva, na linha de baixo do nome do cliente
  const exe = (e) => (e && e.txt ? ` · <span class="op-exe" title="${esc("Responsável na Carteira Executiva: " + (e.longo || e.txt))}">👤 ${esc(e.txt)}</span>` : "");

  function dadosLista(tipo, o, n = 30) {
    const { C, CL, sup, ym, hoje } = o;
    const car = (C.res.arquivos && C.res.arquivos.car) || [];
    // responsável da Carteira Executiva (pagantes não passam por CL.cliente)
    const comEx = (L) => (CL.executivo ? L.map((x) => (x.ex !== undefined ? x : Object.assign({}, x, { ex: CL.executivo(C.res, x.l) }))) : L);
    if (tipo === "pag") return { lista: comEx(CL.topPagantes(C.res, sup, ym, n) || []), car };
    const np = CL.naoPagantes(C.res, sup, ym, hoje, n);
    const m0 = CL.mesAnt(CL.mesAnt(ym)), meses = [m0, CL.mesAnt(ym), ym];
    return { lista: comEx(np.lista), refs: np.refs, meses, lidos: C.res.mesesArr || [], total: np.total, sdc: C.res.arquivos.sdc || null, car };
  }

  function abrirLista(dlg, tipo, o) {
    const d = dadosLista(tipo, o), np = tipo === "np";
    const titulo = np ? `Maiores inadimplentes – ${o.refsNp}` : `Maiores pagantes – ${mesAbrev(o.ym)}${o.parcial ? ` (até ${dm(o.dataRef)})` : ""}`;
    const sub = np ? `Faturas das referências ${o.refsNp} vencidas até ${dm(somaDia(o.hoje, -1))} e sem pagamento dessas referências · ${N0.format(d.total)} clientes no total`
      : "Pagamentos quitados com crédito no mês (Acomp. de Arrecadação)";
    const chip = (m, l) => {
      const rot = MESES[+m.slice(5, 7) - 1];
      if (!d.lidos.includes(m)) return `<span class="op-mchip sem" title="Sem o Acomp. de Arrecadação de ${rot}">${rot}</span>`;
      return l.pagou(m) ? `<span class="op-mchip ok" title="Teve pagamento com crédito em ${rot}">${rot}</span>` : `<span class="op-mchip nao" title="Nenhum pagamento com crédito em ${rot}">${rot}</span>`;
    };
    const fat = (f) => f.st === "sem" ? `<span class="op-f-v">—</span><small>sem fatura</small>`
      : `<span class="op-f-v" title="${esc("R$ " + N2.format(f.v))}">${esc(ab(f.v))}</span><small class="op-st-${f.st}"${f.st === "menor" ? ` title="${esc(dicaMenor(f))}"` : ""}>${f.st === "menor" ? stTxt(f) : ST[f.st] + (f.venc ? " · " + dm(f.venc) : "")}</small>`;
    const saldo = (s) => !s ? `<span class="op-f-v">—</span><small>sem saldo</small>`
      : `<span class="op-f-v op-sdc" title="${esc(`Saldo vencido: R$ ${N2.format(s[0])}\nMulta: R$ ${N2.format(s[2])} · Juros: R$ ${N2.format(s[3])}`)}">${esc(ab(s[0]))}</span><small>${N0.format(s[1])} conta${s[1] === 1 ? "" : "s"}</small>`;
    const lig = (l) => `<button type="button" class="op-lig" data-lig="${l}" title="Clique para copiar o número da ligação">${l}</button>`;
    const cab = np
      ? `<tr><th>#</th><th>Cliente</th><th class="n">Economias</th><th>Nº ligação</th><th>Localidade</th><th>Pagou</th><th class="n" title="Média de dias entre o vencimento da fatura e o pagamento, nos últimos 6 ciclos disponíveis (positivo = pagou com atraso)">Méd. dias PG</th>${d.refs.map((r) => `<th class="n">Fatura ${r.slice(5)}/${r.slice(2, 4)}</th>`).join("")}<th class="n">Débito vencido</th>${d.sdc ? `<th class="n" title="${esc(d.sdc.nome)}">Saldo vencido${d.sdc.data ? `<small>em ${esc(d.sdc.data)}</small>` : ""}</th>` : ""}<th>Tratativa</th></tr>`
      : `<tr><th>#</th><th>Cliente</th><th class="n">Economias</th><th>Nº ligação</th><th>Localidade</th><th class="n">Pagamentos</th><th class="n">Arrecadado no mês</th></tr>`;
    const linha = (x, i) => `<tr><td class="op-i">${i + 1}</td>
        <td><b>${esc(x.n || "—")}</b> ${tag(x.k, "curva")}<small>${esc([x.c !== "-" ? x.c : "sem carteira", x.u].filter(Boolean).join(" · "))}${exe(x.ex)}</small></td>
        <td class="n">${eco(x.e)}</td><td>${lig(x.l)}</td>${loc(x.z)}
        ${np ? `<td class="op-chips">${d.meses.map((m) => chip(m, x)).join("")}</td>${diasPg(x.dp)}${x.det.map((f) => `<td class="n">${fat(f)}</td>`).join("")}<td class="n"><b class="op-deb" title="${esc("R$ " + N2.format(x.v))}">${esc(ab(x.v))}</b></td>${d.sdc ? `<td class="n">${saldo(x.sd)}</td>` : ""}<td><button type="button" class="op-trat-b" data-trat="${x.l}" title="Ver ou registrar a tratativa">${chipTrat(x.l)}</button></td>`
          : `<td class="n">${N0.format(x.q || 0)}</td><td class="n"><b title="${esc("R$ " + N2.format(x.v))}">${esc(ab(x.v))}</b></td>`}</tr>`;
    const linhas = d.lista.map(linha).join("");
    // busca: procura na lista inteira (todos os inadimplentes; nos pagantes, os maiores guardados) por ligação, nome ou executivo
    let todos = null, vis = d.lista;
    const semAc = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const buscar = (q) => {
      const tb = dlg.querySelector(".op-lista tbody"), info = dlg.querySelector(".op-busca-info");
      q = semAc(q).trim();
      if (!q) { vis = d.lista; tb.innerHTML = linhas; info.textContent = ""; return; }
      if (!todos) todos = dadosLista(tipo, o, 1e9).lista;
      const dig = q.replace(/\D/g, ""), soNum = /^[\d\s.\-]+$/.test(q);
      const achou = [];
      todos.forEach((x, i) => {
        const ok = soNum ? dig && String(x.l).includes(dig) : [x.n, x.ex && x.ex.txt, x.ex && x.ex.longo, x.l].some((v) => semAc(v).includes(q));
        if (ok) achou.push([x, i]);
      });
      vis = achou.slice(0, 50).map((a) => a[0]);
      tb.innerHTML = achou.length ? achou.slice(0, 50).map(([x, i]) => linha(x, i)).join("")
        : `<tr><td colspan="20" class="op-vazio">Nenhum cliente encontrado${np ? " entre os inadimplentes" : " entre os maiores pagantes"}.</td></tr>`;
      info.textContent = achou.length > 50 ? `${N0.format(achou.length)} encontrados · mostrando os 50 primeiros` : `${N0.format(achou.length)} encontrado${achou.length === 1 ? "" : "s"}`;
    };
    dlg.innerHTML = `<div class="op-dlg-c">
        <div class="op-dlg-t"><div><h2>${esc(titulo)} · ${esc(o.sup.charAt(0) + o.sup.slice(1).toLowerCase())}</h2><p>${esc(sub)}</p></div>
          <div class="op-dlg-b"><label class="op-busca"><span aria-hidden="true">🔍</span><input type="search" placeholder="Buscar por nº da ligação, nome ou executivo" aria-label="Buscar cliente por número da ligação, nome ou executivo"><small class="op-busca-info" aria-live="polite"></small></label><button type="button" class="btn-op btn-op-50" data-acao="xlsx50" title="Baixar os 50 maiores em Excel">⬇ Baixar Excel (Top 50)</button><button type="button" class="btn-op" data-acao="xlsx">⬇ Baixar Excel (Top 30)</button><button type="button" class="op-fechar" data-acao="fechar" aria-label="Fechar">✕</button></div></div>
        <div class="op-dlg-s">${d.lista.length ? `<table class="op-lista"><thead>${cab}</thead><tbody>${linhas}</tbody></table>` : `<p class="op-vazio">Nenhum cliente na lista.</p>`}</div>
        <p class="op-dlg-r">Clique no número da ligação para copiar.</p></div>`;
    dlg.onclick = async (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.acao === "fechar") dlg.close();
      else if (b.dataset.acao === "xlsx") baixarLista(tipo, d, o, 30);
      else if (b.dataset.acao === "xlsx50") baixarLista(tipo, dadosLista(tipo, o, 50), o, 50);
      else if (b.dataset.trat) {
        const it = vis.find((x) => String(x.l) === b.dataset.trat) || d.lista.find((x) => String(x.l) === b.dataset.trat);
        if (it) abrirTratativa(document.getElementById("opTrat"), it, o.sup, () => { b.innerHTML = chipTrat(it.l); pintarTrat(document.getElementById("abaOne")); });
      }
      else if (b.dataset.lig) {
        const ok = await copiar(b.dataset.lig);
        b.classList.add(ok ? "copiado" : "erro"); const t0 = b.textContent; b.textContent = ok ? "✓ copiado" : "não copiou";
        setTimeout(() => { b.textContent = t0; b.classList.remove("copiado", "erro"); }, 1200);
      }
    };
    const inp = dlg.querySelector(".op-busca input");
    let tBusca = 0;
    if (inp && d.lista.length) inp.addEventListener("input", () => { clearTimeout(tBusca); tBusca = setTimeout(() => buscar(inp.value), 150); });
    else if (inp) inp.closest(".op-busca").hidden = true;
    dlg.showModal();
  }

  // ---------------- tratativas (gravadas em "Registros JSON/tratativas_clientes.json" na pasta conectada) ----------------
  // O arquivo antigo, solto na raiz da pasta, ainda é lido e juntado (sem repetir registros) e vai para a pasta nova na próxima gravação.
  const ARQ_TRAT = "Registros JSON/tratativas_clientes.json", ARQ_TRAT_ANTIGO = "tratativas_clientes.json";
  let TRAT = {}, tratLido = false, TRAT_ANTIGO = null;
  const pastaTrat = () => (!raiz.__BASE_EMBUTIDA && raiz.PastaPainel && raiz.PastaPainel.pastaAtual ? raiz.PastaPainel : null);
  // junta tratativas de "de" em "d", sem repetir o mesmo registro (pela data e hora)
  function juntaTrat(d, de) {
    for (const [l, o] of Object.entries(de || {})) {
      if (!o || !Array.isArray(o.hist)) continue;
      const alvo = d[l] || (d[l] = { nome: o.nome || "", diretoria: o.diretoria || "", hist: [] });
      const tem = new Set((alvo.hist || (alvo.hist = [])).map((r) => r.em));
      o.hist.forEach((r) => { if (!tem.has(r.em)) alvo.hist.push(r); });
      alvo.hist.sort((a, b) => String(a.em).localeCompare(String(b.em)));
    }
    return d;
  }
  async function lerTratPasta(P) {
    const novo = await P.lerJson(ARQ_TRAT), antigo = await P.lerJson(ARQ_TRAT_ANTIGO);
    TRAT_ANTIGO = antigo && Object.keys(antigo).length ? antigo : null;
    return juntaTrat(novo || {}, TRAT_ANTIGO);
  }
  async function carregarTrat() {
    const P = pastaTrat(); if (!P || tratLido) return false;
    try { TRAT = await lerTratPasta(P); tratLido = true; return true; } catch (e) { return false; }
  }
  const histTrat = (l) => (TRAT[l] && TRAT[l].hist) || [];
  // mês em análise (filtro "Mês"): "Em andamento" só com tratativa registrada nesse mês; senão volta a "Pendente"
  let mesTrat = null;
  const mesLocal = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const histMes = (l) => histTrat(l).filter((r) => !mesTrat || mesLocal(r.em) === mesTrat);
  // HTML independente: as tratativas vêm embutidas no arquivo e só podem ser lidas
  const somenteLeitura = () => !!raiz.__BASE_EMBUTIDA;
  // lê da pasta na hora (para levar a versão mais nova ao gerar o HTML independente)
  async function lerTratativas() {
    const P = pastaTrat(); if (!P) return tratLido ? TRAT : null;
    try { TRAT = await lerTratPasta(P); tratLido = true; } catch (e) { /* fica o que já estava */ }
    return TRAT;
  }
  function usarTratativas(obj) { TRAT = obj || {}; tratLido = true; }
  // colunas da tratativa no Excel: status, data da última e todas as anotações com data e hora
  // plano de ação escolhido em cada tratativa
  const PLANOS = ["Contato", "Visita", "Corte", "Acordo", "Previsão"];
  // plano da tratativa mais recente do mês em análise (vazio nas tratativas antigas, sem plano)
  const regPlanoMes = (l) => { const h = histMes(l); for (let i = h.length - 1; i >= 0; i--) if (h[i].plano) return h[i]; return null; };
  const planoMes = (l) => { const r = regPlanoMes(l); return r ? r.plano : ""; };
  // "Previsão" guarda a data prevista de pagamento coletada (prev = "AAAA-MM-DD")
  const dPrev = (iso, ano) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}${ano ? "/" + iso.slice(0, 4) : ""}` : "");
  const prevMes = (l) => { const r = regPlanoMes(l); return r && r.plano === "Previsão" && r.prev ? r.prev : ""; };
  const txtTrat = (r) => `${dataHora(r.em)} – ${r.plano ? "[" + r.plano + (r.prev ? " " + dPrev(r.prev, true) : "") + "] " : ""}${r.txt}`;
  function celulasTrat(l) {
    const h = histTrat(l);
    if (!h.length) return ["Pendente", "", "", ""];
    const novas = h.slice().reverse(), em = histMes(l).length;
    return [em ? "Em andamento" : "Pendente", em ? planoMes(l) + (prevMes(l) ? " " + dPrev(prevMes(l), true) : "") : "", dataHora(novas[0].em), novas.map(txtTrat).join("\n")];
  }
  function chipTrat(l) {
    if (somenteLeitura() && !tratLido) return "";
    const h = histTrat(l), hm = histMes(l), mes = mesTrat ? mesAbrev(mesTrat) : "";
    const dica = !h.length ? "Nenhuma tratativa registrada" : `${hm.length} tratativa${hm.length === 1 ? "" : "s"} em ${mes} · ${h.length} no histórico`;
    const pl = hm.length ? planoMes(l) : "", pv = hm.length ? prevMes(l) : "";
    // Previsão com data: "Previsão | 30/12" no lugar de "Em andamento"
    return hm.length ? `<span class="op-trat em" title="${esc(dica + (pl ? " · plano: " + pl : "") + (pv ? " · pagamento previsto em " + dPrev(pv, true) : "") + " · em andamento")}">${pl ? `<b class="op-plano">${esc(pl)}</b><i class="op-trat-sep"></i>` : ""}${pv ? dPrev(pv) : "Em andamento"}</span>` : `<span class="op-trat pend" title="${esc(dica)}">Pendente</span>`;
  }
  function pintarTrat(el) {
    if (!el) return;
    const rb = el.querySelector(".op-radar"); if (rb && radarCtx) rb.innerHTML = barraRadar(radar(radarCtx));
    el.querySelectorAll(".op-li-trat").forEach((li) => { const c = li.querySelector(".op-trat"); if (c) c.outerHTML = chipTrat(li.dataset.l); });
  }
  const dataHora = (iso) => { const d = new Date(iso); const p = (n) => String(n).padStart(2, "0"); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  function abrirTratativa(dlg, x, sup, aoSalvar) {
    if (!dlg) return;
    const P = pastaTrat();
    const desenha = (msg) => {
      const h = histTrat(x.l).slice().reverse();
      dlg.innerHTML = `<div class="op-dlg-c">
        <div class="op-dlg-t"><div><h2>${esc(x.n || "—")}</h2>
          <p>Ligação <b>${x.l}</b> · ${esc(x.c || "")} · débito vencido <b>${esc(ab(x.v))}</b>${x.det ? " · venc. " + x.det.filter((f) => f.st === "vencida").map((f) => dm(f.venc)).join(" e ") : ""}</p></div>
          <div class="op-dlg-b">${chipTrat(x.l)}<button type="button" class="op-fechar" data-acao="fechar" aria-label="Fechar">✕</button></div></div>
        <div class="op-dlg-s op-trat-c">
          ${somenteLeitura() ? `<p class="op-trat-ro">🔒 Somente leitura: este arquivo mostra as tratativas registradas até ${esc(raiz.__BASE_EMBUTIDA.geradoEm || "a data em que foi gerado")}. Para registrar, use o painel com a pasta HOST_BASES conectada.</p>` : `<div class="op-planos" role="radiogroup" aria-label="Plano de ação"><span>Plano de ação</span>${PLANOS.map((p) => `<button type="button" class="op-plano-b" data-plano="${esc(p)}" role="radio" aria-checked="false">${esc(p)}</button>`).join("")}</div>
          <label class="op-prev" hidden>Data prevista de pagamento<input type="date" id="opTratPrev" min="${new Date().toISOString().slice(0, 10)}"></label>
          <label class="op-trat-l">Nova tratativa<textarea id="opTratTxt" rows="4" placeholder="Ex.: liguei para o financeiro, prometeram pagar até 15/12."></textarea></label>
          <div class="op-trat-a"><button type="button" class="btn-op" data-acao="salvar" ${P ? "" : "disabled"}>Salvar tratativa</button>
            <span class="op-trat-msg ${msg && msg.erro ? "erro" : ""}">${msg ? esc(msg.txt) : P ? "" : "Conecte a pasta HOST_BASES para registrar tratativas."}</span></div>`}
          <h3>Histórico (todos os meses)</h3>
          ${mesTrat ? `<p class="op-trat-nota">O status de ${esc(mesAbrev(mesTrat))} considera só as tratativas registradas nesse mês (marcadas em laranja).</p>` : ""}
          ${h.length ? `<ol class="op-trat-h">${h.map((r) => `<li class="${mesTrat && mesLocal(r.em) === mesTrat ? "mes" : ""}"><time>${dataHora(r.em)}</time>${r.plano ? `<span class="op-plano-h">${esc(r.plano)}${r.prev ? " · pagamento em " + dPrev(r.prev, true) : ""}</span>` : ""}<p>${esc(r.txt)}</p></li>`).join("")}</ol>` : `<p class="op-vazio">Nenhuma tratativa registrada ainda.</p>`}
        </div>
        <p class="op-dlg-r">${somenteLeitura() ? "Cópia das tratativas gravada no HTML independente no momento em que ele foi gerado." : `As tratativas ficam gravadas no arquivo "${ARQ_TRAT}", na pasta HOST_BASES (compartilhada no OneDrive).`}</p></div>`;
    };
    desenha();
    dlg.onclick = async (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.acao === "fechar") { dlg.close(); return; }
      if (b.dataset.plano) {
        dlg.querySelectorAll(".op-plano-b").forEach((x) => { const s = x === b; x.classList.toggle("sel", s); x.setAttribute("aria-checked", s ? "true" : "false"); });
        // Previsão: abre o campo da data prevista de pagamento
        const lp = dlg.querySelector(".op-prev"); if (lp) { lp.hidden = b.dataset.plano !== "Previsão"; if (!lp.hidden) { const i = lp.querySelector("input"); if (i && !i.value) i.focus(); } }
        return;
      }
      if (b.dataset.acao !== "salvar" || !P || somenteLeitura()) return;
      const txt = (dlg.querySelector("#opTratTxt").value || "").trim(), sel = dlg.querySelector(".op-plano-b.sel"), plano = sel ? sel.dataset.plano : "";
      const ip = dlg.querySelector("#opTratPrev"), prev = plano === "Previsão" && ip ? ip.value : "";
      const falta = !plano ? "Escolha o plano de ação antes de salvar." : plano === "Previsão" && !/^\d{4}-\d\d-\d\d$/.test(prev) ? "Preencha a data prevista de pagamento." : !txt ? "Escreva a tratativa antes de salvar." : "";
      if (falta) {
        // mantém o que já foi escrito
        desenha({ txt: falta, erro: true });
        const ta = dlg.querySelector("#opTratTxt"); if (ta) ta.value = txt;
        if (plano) { const nb = dlg.querySelector(`.op-plano-b[data-plano="${plano}"]`); if (nb) nb.click(); }
        const ip2 = dlg.querySelector("#opTratPrev"); if (ip2 && prev) ip2.value = prev;
        return;
      }
      b.disabled = true;
      try {
        const novo = await P.atualizarJson(ARQ_TRAT, (d) => {
          if (TRAT_ANTIGO) juntaTrat(d, TRAT_ANTIGO);
          const k = String(x.l);
          d[k] = d[k] || { nome: x.n, diretoria: sup, hist: [] };
          const reg = { em: new Date().toISOString(), plano, txt, deb: Math.round((x.v || 0) * 100) / 100 };
          if (prev) reg.prev = prev;
          d[k].hist.push(reg);
        });
        if (!novo) { desenha({ txt: "Não foi possível gravar na pasta.", erro: true }); return; }
        TRAT = novo; tratLido = true;
        desenha({ txt: "Tratativa salva." });
        if (aoSalvar) aoSalvar();
      } catch (err) { desenha({ txt: "Erro ao gravar: " + (err && err.message ? err.message : err), erro: true }); }
    };
    if (!dlg.open) dlg.showModal();
  }

  // ---------------- radar das tratativas ----------------
  // Do mês em análise: pendentes = Top 30 inadimplentes sem tratativa no mês; em andamento = com tratativa no mês e ainda
  // com débito vencido (em qualquer posição); recuperados = com tratativa no mês e que saíram da lista (sem débito vencido).
  let radarCtx = null;
  const debTrat = (l) => { const h = histMes(l).find((r) => r.deb != null); return h ? h.deb : null; };
  // recuperados: débito gravado na tratativa; nas tratativas antigas, sem o débito gravado, estima pelas faturas
  // das referências analisadas pagas com crédito no mês em análise (marcado com *)
  const debRec = (x, ym) => {
    const d = debTrat(x.l); if (d != null) return { v: d, est: false };
    const pg = (x.det || []).filter((f) => f.st === "paga" && x.pagouRefEm && x.pagouRefEm(f.ref, ym));
    return pg.length ? { v: pg.reduce((s, f) => s + f.v, 0), est: true, refs: pg.map((f) => f.ref) } : { v: null, est: false };
  };
  const ultTrat = (l) => { const h = histTrat(l); return h.length ? h[h.length - 1] : null; };
  function radar(o) {
    radarCtx = o;
    const { C, CL, sup, ym, hoje } = o;
    const full = CL.naoPagantes(C.res, sup, ym, hoje, 1e9).lista, pos = new Map(full.map((x, i) => [x.l, i]));
    const pend = full.slice(0, 30).filter((x) => !histMes(x.l).length), and = [], rec = [];
    for (const l of Object.keys(TRAT)) {
      if ((TRAT[l].diretoria || sup) !== sup || !histMes(l).length) continue;
      if (pos.has(+l)) and.push(full[pos.get(+l)]);
      else rec.push(CL.cliente(C.res, l, ym, hoje) || { l: +l, n: TRAT[l].nome, c: "-", k: "-", z: "", u: "", det: [], pagou: () => false, v: 0, sd: null });
    }
    and.sort((a, b) => b.v - a.v);
    rec.sort((a, b) => (debRec(b, ym).v || 0) - (debRec(a, ym).v || 0));
    return { pend, and, rec, pos };
  }
  function barraRadar(r) {
    const seg = [["pend", r.pend.length, "pendente", "pendentes"], ["em", r.and.length, "em andamento", "em andamento"], ["rec", r.rec.length, "recuperado", "recuperados"]];
    return `<span class="op-radar-b">${seg.filter((s) => s[1]).map((s) => `<i class="${s[0]}" style="flex:${s[1]}"></i>`).join("")}</span>
      <span class="op-radar-l">${seg.map((s) => `<b class="${s[0]}">● ${s[1]} ${s[1] === 1 ? s[2] : s[3]}</b>`).join("")}</span>`;
  }
  function abrirRadar(dlg, aba) {
    if (!dlg || !radarCtx) return;
    const o = radarCtx, r = radar(o), mes = mesAbrev(o.ym);
    const ABAS = [["rec", "Recuperados", r.rec], ["and", "Em andamento", r.and], ["pend", "Pendentes", r.pend]];
    const lig = (l) => `<button type="button" class="op-lig" data-lig="${l}" title="Clique para copiar o número da ligação">${l}</button>`;
    const meses = [raiz.Clientes.mesAnt(raiz.Clientes.mesAnt(o.ym)), raiz.Clientes.mesAnt(o.ym), o.ym], lidos = o.C.res.mesesArr || [];
    const chip = (m, x) => { const rot = MESES[+m.slice(5, 7) - 1]; return !lidos.includes(m) ? `<span class="op-mchip sem">${rot}</span>` : x.pagou(m) ? `<span class="op-mchip ok">${rot}</span>` : `<span class="op-mchip nao">${rot}</span>`; };
    const fats = (x) => (x.det || []).filter((f) => f.st !== "sem").map((f) => `<span class="op-rf-f op-st-${f.st}"${f.st === "menor" ? ` title="${esc(dicaMenor(f))}"` : ""}>${f.ref.slice(5)}/${f.ref.slice(2, 4)} ${esc(ab(f.v))} · ${stTxt(f)}</span>`).join("") || "—";
    const ultima = (l) => { const u = ultTrat(l); return u ? `<small class="op-rad-u"><b>${dataHora(u.em)}</b> ${esc(u.txt.length > 90 ? u.txt.slice(0, 90) + "…" : u.txt)}</small>` : "—"; };
    const recCel = (x) => {
      const d = debRec(x, o.ym); if (d.v == null) return "—";
      if (!d.est) return `<b class="op-rec-v">${esc(ab(d.v))}</b>`;
      const dica = `Estimado: a tratativa não tem o débito gravado.\nSoma das faturas ${d.refs.map((r) => r.slice(5) + "/" + r.slice(2, 4)).join(" e ")} pagas com crédito em ${mes}.`;
      return `<b class="op-rec-v" title="${esc(dica)}">${esc(ab(d.v))}*</b>`;
    };
    const desenha = (a) => {
      const [, nome, L] = ABAS.find((x) => x[0] === a);
      const cab = `<tr><th>#</th><th>Cliente</th><th>Nº ligação</th><th>Localidade</th><th>Pagou</th><th>Faturas ${esc(o.refsNp || "")}</th>${a === "rec" ? `<th class="n">Débito na tratativa</th>` : `<th class="n">Débito vencido</th>${a === "and" ? `<th class="n">Posição</th>` : ""}`}${a === "pend" ? "" : `<th>Última tratativa</th>`}<th>Tratativa</th></tr>`;
      const linhas = L.map((x, i) => `<tr><td class="op-i">${i + 1}</td><td><b>${esc(x.n || "—")}</b> ${tag(x.k, "curva")}<small>${esc([x.c && x.c !== "-" ? x.c : "", x.u].filter(Boolean).join(" · "))}${exe(x.ex)}</small></td>
        <td>${lig(x.l)}</td>${loc(x.z)}<td class="op-chips">${meses.map((m) => chip(m, x)).join("")}</td><td class="op-rad-f">${fats(x)}</td>
        ${a === "rec" ? `<td class="n">${recCel(x)}</td>` : `<td class="n"><b class="op-deb">${esc(ab(x.v))}</b></td>${a === "and" ? `<td class="n">${r.pos.get(x.l) + 1}º</td>` : ""}`}
        ${a === "pend" ? "" : `<td>${ultima(x.l)}</td>`}<td><button type="button" class="op-trat-b" data-trat="${x.l}" title="Ver ou registrar a tratativa">${a === "rec" ? `<span class="op-trat rec">Recuperado</span>` : chipTrat(x.l)}</button></td></tr>`).join("");
      const desc = { rec: `Clientes com tratativa em ${mes} que saíram da lista de inadimplentes (sem débito vencido nas referências ${o.refsNp || ""}).`,
        and: `Clientes com tratativa em ${mes} que ainda têm débito vencido. "Posição" é o lugar no ranking de inadimplentes.`,
        pend: `Clientes do Top 30 inadimplentes sem nenhuma tratativa registrada em ${mes}.` }[a];
      // resumo da aba: quantidade de clientes e soma do valor (recuperados: débito na tratativa; demais: débito vencido)
      const somaV = L.reduce((s, x) => s + (a === "rec" ? debRec(x, o.ym).v || 0 : x.v || 0), 0);
      const resumo = `<div class="op-rad-res ${a}"><span><b>${N0.format(L.length)}</b> cliente${L.length === 1 ? "" : "s"}</span><span><b title="${esc("R$ " + N2.format(somaV))}">${esc(somaV ? ab(somaV) : "R$ 0")}</b><small>${a === "rec" ? "débito na tratativa" : "débito vencido"}</small></span></div>`;
      dlg.innerHTML = `<div class="op-dlg-c">
        <div class="op-dlg-t"><div><h2>Radar das tratativas – ${esc(mes)} · ${esc(o.sup.charAt(0) + o.sup.slice(1).toLowerCase())}</h2><p>${esc(desc)}</p></div>${resumo}
          <div class="op-dlg-b"><button type="button" class="btn-op" data-acao="xlsx">⬇ Baixar radar (Excel)</button><button type="button" class="op-fechar" data-acao="fechar" aria-label="Fechar">✕</button></div></div>
        <div class="op-rad-abas">${ABAS.map(([k, n, X]) => `<button type="button" class="op-rad-aba ${k} ${k === a ? "sel" : ""}" data-aba="${k}">${n} <span>${X.length}</span></button>`).join("")}</div>
        <div class="op-dlg-s">${L.length ? `<table class="op-lista"><thead>${cab}</thead><tbody>${linhas}</tbody></table>` : `<p class="op-vazio">Nenhum cliente ${nome.toLowerCase()} em ${esc(mes)}.</p>`}</div>
        <p class="op-dlg-r">O radar segue as tratativas registradas no mês escolhido no filtro "Mês". Clique no número da ligação para copiar.</p></div>`;
      dlg.dataset.aba = a;
    };
    desenha(aba || "rec");
    dlg.onclick = async (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.acao === "fechar") dlg.close();
      else if (b.dataset.aba) desenha(b.dataset.aba);
      else if (b.dataset.acao === "xlsx") baixarRadar(radar(o), o);
      else if (b.dataset.trat) {
        const L = [...r.rec, ...r.and, ...r.pend], it = L.find((x) => String(x.l) === b.dataset.trat);
        if (it) abrirTratativa(document.getElementById("opTrat"), it, o.sup, () => { pintarTrat(document.getElementById("abaOne")); const a = dlg.dataset.aba; Object.assign(r, radar(o)); ABAS.forEach((x) => { x[2] = r[{ rec: "rec", and: "and", pend: "pend" }[x[0]]]; }); desenha(a); });
      } else if (b.dataset.lig) {
        const ok = await copiar(b.dataset.lig);
        b.classList.add(ok ? "copiado" : "erro"); const t0 = b.textContent; b.textContent = ok ? "✓ copiado" : "não copiou";
        setTimeout(() => { b.textContent = t0; b.classList.remove("copiado", "erro"); }, 1200);
      }
    };
    if (!dlg.open) dlg.showModal();
  }
  async function baixarRadar(r, o) {
    const X = raiz.XlsxGravar; if (!X) return;
    await lerTratativas();
    const colunas = [{ t: "Status", w: 14 }, { t: "Nº Ligação", w: 13, tipo: "inteiro" }, { t: "Cliente", w: 44 }, { t: "Carteira", w: 15 }, { t: "Curva", w: 13 },
      { t: "Localidade", w: 20 }, { t: "Executivo de contas", w: 34 }, { t: "Débito na tratativa", w: 16, tipo: "moeda" }, { t: "Origem do débito", w: 24 }, { t: "Débito vencido hoje", w: 16, tipo: "moeda" }, { t: "Posição no ranking", w: 10, tipo: "inteiro" },
      { t: "Plano de ação", w: 13 }, { t: "Data da última tratativa", w: 17 }, { t: "Tratativas (mais nova primeiro)", w: 70, tipo: "quebra" }];
    const linha = (st) => (x) => { const h = histTrat(x.l).slice().reverse();
      const dr = st === "Recuperado" ? debRec(x, o.ym) : { v: debTrat(x.l), est: false };
      return [st, x.l, x.n, x.c, x.k, x.z, x.ex ? x.ex.longo || x.ex.txt : "", dr.v, dr.est ? "estimado (faturas pagas no mês)" : dr.v != null ? "gravado na tratativa" : "", x.v || 0, r.pos.has(x.l) ? r.pos.get(x.l) + 1 : null, st === "Pendente" ? "" : planoMes(x.l), h.length ? dataHora(h[0].em) : "", h.map(txtTrat).join("\n")]; };
    const linhas = [...r.rec.map(linha("Recuperado")), ...r.and.map(linha("Em andamento")), ...r.pend.map(linha("Pendente"))];
    X.baixar(`Radar_Tratativas_${o.sup}_${o.ym}.xlsx`, [{ nome: "Radar", colunas, linhas }]);
  }

  async function copiar(txt) {
    try { await navigator.clipboard.writeText(txt); return true; } catch (e) {
      const ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (e2) { ok = false; } ta.remove(); return ok;
    }
  }

  async function baixarLista(tipo, d, o, n = 30) {
    const X = raiz.XlsxGravar; if (!X) return;
    const np = tipo === "np", base = [{ t: "#", w: 5, tipo: "inteiro" }, { t: "Nº Ligação", w: 13, tipo: "inteiro" }, { t: "Cliente", w: 44 }, { t: "Economias", w: 11, tipo: "inteiro" },
      { t: "Carteira", w: 15 }, { t: "Curva", w: 13 }, { t: "Categoria", w: 22 }, { t: "Localidade", w: 20 }]
      .concat((d.car || []).length ? [{ t: "Executivo de contas (GC Privado)", w: 24 }, { t: "Analista judicial", w: 22 }, { t: "Faturão (Pública)", w: 40 }] : []);
    const exCel = (x) => ((d.car || []).length ? [x.ex ? x.ex.g : "", x.ex ? x.ex.j : "", x.ex ? x.ex.p : ""] : []);
    const MES = (m) => MESES[+m.slice(5, 7) - 1] + "/" + m.slice(2, 4);
    let colunas, linhas;
    if (np) {
      colunas = base.concat(d.meses.map((m) => ({ t: `Pagou em ${MES(m)}`, w: 11 })),
        [{ t: "Méd. dias PG (+ = atraso)", w: 13, tipo: "inteiro" }, { t: "Ciclos na média", w: 10, tipo: "inteiro" }],
        ...d.refs.map((r) => [{ t: `Fatura ${MES(r)}`, w: 14, tipo: "moeda" }, { t: `Vencimento ${MES(r)}`, w: 13 }, { t: `Situação ${MES(r)}`, w: 12 }]),
        [{ t: "Débito vencido", w: 16, tipo: "moeda" }],
        d.sdc ? [{ t: `Saldo vencido${d.sdc.data ? " em " + d.sdc.data : ""}`, w: 18, tipo: "moeda" }, { t: "Contas vencidas", w: 10, tipo: "inteiro" },
          { t: "Multa", w: 13, tipo: "moeda" }, { t: "Juros", w: 13, tipo: "moeda" }] : [],
        [{ t: "Status da tratativa", w: 15 }, { t: "Plano de ação", w: 13 }, { t: "Data da última tratativa", w: 17 }, { t: "Tratativas (mais nova primeiro)", w: 70, tipo: "quebra" }]);
      await lerTratativas(); // pega o que estiver gravado na pasta agora
      linhas = d.lista.map((x, i) => [i + 1, x.l, x.n, x.e, x.c, x.k, x.u, x.z, ...exCel(x),
        ...d.meses.map((m) => (!d.lidos.includes(m) ? "sem arquivo" : x.pagou(m) ? "sim" : "não")),
        x.dp ? x.dp[0] : null, x.dp ? x.dp[1].length : null,
        ...x.det.flatMap((f) => (f.st === "sem" ? [null, "", "sem fatura"] : [f.v, dmA(f.venc), stTxt(f)])), x.v,
        ...(d.sdc ? (x.sd ? [x.sd[0], x.sd[1], x.sd[2], x.sd[3]] : [null, null, null, null]) : []),
        ...celulasTrat(x.l)]);
    } else {
      colunas = base.concat([{ t: "Pagamentos", w: 12, tipo: "inteiro" }, { t: "Arrecadado no mês", w: 18, tipo: "moeda" }]);
      linhas = d.lista.map((x, i) => [i + 1, x.l, x.n, x.e, x.c, x.k, x.u, x.z, ...exCel(x), x.q || 0, x.v]);
    }
    const nome = `Top${n}_${np ? "Inadimplentes" : "Pagantes"}_${o.sup}_${o.ym}.xlsx`;
    X.baixar(nome, [{ nome: np ? "Inadimplentes" : "Pagantes", colunas, linhas }]);
  }

  // último dia útil com dados no mês de comparação, no mesmo número de dias úteis
  function ultimoDiaUtil(M, f, ym, du) {
    const d = M.diario(f, ym), ds = Object.keys(d).filter((k) => d[k].du <= du).sort();
    return ds.length ? ds[ds.length - 1] : `${ym}-01`;
  }
  function somaDia(iso, n) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

  // ---------------- impressão em 1 página A4 ----------------
  // Mede a página na largura do A4 (198 mm úteis) e, se passar da altura útil (285 mm), reduz com zoom até caber.
  const ALTURA_UTIL = 1040; // px (285 mm = 1077 px, com folga para a diferença de fontes entre computadores)
  function medir(pg) {
    document.body.classList.add("op-medindo");
    const h = pg.getBoundingClientRect().height;
    document.body.classList.remove("op-medindo");
    return h;
  }
  function ajustarImpressao() {
    if (document.body.classList.contains("op-multi")) return; // páginas já preparadas (Leste e Interior)
    const pg = document.querySelector("#abaOne:not([hidden]) .op-pagina");
    if (!pg || !document.body.classList.contains("modo-onepage")) return;
    ajustarPagina(pg);
  }
  function ajustarPagina(pg) {
    pg.style.zoom = "";
    let h = medir(pg);
    if (h <= ALTURA_UTIL && pg.dataset.ultima !== "1") return;
    const grupos = [...pg.querySelectorAll(".op-semg.aberta")];
    // na última semana do mês, o PDF mostra só ela aberta e dá mais altura ao gráfico
    if (pg.dataset.ultima === "1") {
      const todos = [...pg.querySelectorAll(".op-semg")];
      todos.slice(0, -1).forEach((g) => g.classList.add("op-fecha-impressao"));
      todos.slice(-1).forEach((g) => g.classList.remove("op-fecha-impressao"));
      pg.classList.add("op-graf-alto");
      ajustarGrafico();
      h = medir(pg);
      if (h > ALTURA_UTIL) pg.style.zoom = (Math.floor((ALTURA_UTIL / h) * 1000) / 1000).toString();
      return;
    }
    // senão, fecha os dias das semanas mais antigas (a vigente e a anterior continuam abertas)
    for (const g of grupos.slice(0, -2)) {
      g.classList.add("op-fecha-impressao");
      h = medir(pg);
      if (h <= ALTURA_UTIL) return;
    }
    // 2º: se ainda não couber, reduz o conjunto
    pg.style.zoom = (Math.floor((ALTURA_UTIL / h) * 1000) / 1000).toString();
  }
  function desfazerImpressao() {
    if (document.body.classList.contains("op-multi")) {
      document.body.classList.remove("op-multi");
      const x = document.getElementById("opImpressao"); if (x) x.remove();
      return;
    }
    const pg = document.querySelector("#abaOne .op-pagina"); if (!pg) return;
    pg.style.zoom = "";
    pg.classList.remove("op-graf-alto");
    pg.querySelectorAll(".op-fecha-impressao").forEach((g) => g.classList.remove("op-fecha-impressao"));
    ajustarGrafico();
  }
  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("beforeprint", ajustarImpressao);
    window.addEventListener("afterprint", desfazerImpressao);
  }

  // ---------------- impressão de uma ou das duas diretorias ----------------
  const ordemSup = (L) => L.slice().sort((a, b) => (a === "LESTE" ? 0 : 1) - (b === "LESTE" ? 0 : 1) || a.localeCompare(b));
  const nomeSup = (s) => s.charAt(0) + s.slice(1).toLowerCase();
  function perguntarImpressao(dlg, ctx) {
    if (!dlg) { raiz.print(); return; }
    const sups = ordemSup(ctx.sups), atual = ctx.f.sup;
    const opc = [...sups.map((s) => [s, nomeSup(s), "1 página"]), ...(sups.length > 1 ? [[sups.join(","), sups.map(nomeSup).join(" e ") + " (separados)", `${sups.length} páginas: ${sups.map((s, i) => nomeSup(s) + " na " + (i + 1) + "ª").join(", ")}`]] : [])];
    dlg.innerHTML = `<div class="op-dlg-c">
        <div class="op-dlg-t"><div><h2>Imprimir / salvar PDF</h2><p>${esc(MESES_L[+ctx.ym.slice(5, 7) - 1])}/${ctx.ym.slice(0, 4)} · uma página A4 por diretoria</p></div>
          <div class="op-dlg-b"><button type="button" class="op-fechar" data-acao="fechar" aria-label="Fechar">✕</button></div></div>
        <div class="op-dlg-s op-imp-o">${opc.map(([v, n, d]) => `<label><input type="radio" name="opImpSup" value="${v}" ${v === atual ? "checked" : ""}><b>${esc(n)}</b><small>${esc(d)}</small></label>`).join("")}</div>
        <div class="op-imp-a"><button type="button" class="btn-op op-btn-sec" data-acao="fechar">Cancelar</button><button type="button" class="btn-op" data-acao="imprimir">🖨 Imprimir</button></div></div>`;
    dlg.onclick = (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.acao === "fechar") { dlg.close(); return; }
      if (b.dataset.acao !== "imprimir") return;
      const v = (dlg.querySelector('input[name="opImpSup"]:checked') || {}).value || atual;
      dlg.close();
      const lista = v.split(",");
      if (lista.length === 1 && lista[0] === atual) { setTimeout(() => raiz.print(), 50); return; } // igual a antes
      imprimirVarias(ctx, lista);
    };
    dlg.showModal();
  }
  const quadro = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 60)));
  // Monta uma cópia de cada página já ajustada para o A4 (gráfico vira imagem) e imprime todas; depois volta à diretoria da tela.
  async function imprimirVarias(ctx, lista) {
    const orig = ctx.f.sup, paginas = [];
    let cur = orig;
    try {
      for (const s of lista) {
        if (s !== cur) { ctx.aoMudar("sup", s); cur = s; }
        await quadro();
        const pg = document.querySelector("#abaOne .op-pagina"); if (!pg) continue;
        document.body.classList.add("op-medindo");
        ajustarPagina(pg);
        document.body.classList.add("op-medindo"); // a medição tira a classe; fica para desenhar o gráfico no tamanho do papel
        ajustarGrafico();
        const cv = pg.querySelector("canvas"), img = cv ? cv.toDataURL("image/png") : null;
        const cp = pg.cloneNode(true);
        document.body.classList.remove("op-medindo");
        if (img) { const c2 = cp.querySelector("canvas"); const im = document.createElement("img"); im.src = img; im.className = "op-graf-img"; im.alt = "Gráfico diário"; c2.replaceWith(im); }
        cp.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
        paginas.push(cp);
        desfazerImpressao();
      }
    } finally {
      if (cur !== orig) ctx.aoMudar("sup", orig);
    }
    await quadro();
    const box = document.createElement("div"); box.id = "opImpressao";
    paginas.forEach((p) => box.appendChild(p));
    // dentro da aba, no lugar da página da tela: o papel fica igual ao da impressão de uma diretoria
    (document.getElementById("abaOne") || document.body).appendChild(box);
    document.body.classList.add("op-multi");
    raiz.print();
    // alguns navegadores não disparam "afterprint": limpa de qualquer forma quando a janela de impressão fecha
    setTimeout(() => { if (document.body.classList.contains("op-multi") && !raiz.matchMedia("print").matches) desfazerImpressao(); }, 1500);
  }

  // tratativas para outras abas (Forecast): resumo do cliente no mês e o mesmo popup de registro
  const tratativa = {
    carregar: carregarTrat,
    info(l, ym) {
      const h = histTrat(l), hm = h.filter((r) => !ym || mesLocal(r.em) === ym);
      let plano = ""; for (let i = hm.length - 1; i >= 0; i--) if (hm[i].plano) { plano = hm[i].plano; break; }
      const u = h[h.length - 1];
      return { n: h.length, mes: hm.length, plano, ultima: u ? { em: dataHora(u.em), txt: u.txt, plano: u.plano || "" } : null, chip: (mesTrat = ym, chipTrat(l)) };
    },
    async abrir(dlg, x, sup, ym, aoSalvar) { await carregarTrat(); mesTrat = ym; abrirTratativa(dlg, x, sup, aoSalvar); },
  };
  raiz.OnePage = { render, ajustarImpressao , lerTratativas, usarTratativas, tratativa };
})(window);
