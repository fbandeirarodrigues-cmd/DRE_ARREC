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
    const { modelo: M, f, ym, rf } = ctx, sup = f.sup, c = M.corte(sup);
    const m = M.mensal(f, ym), parcial = m.parcial && ym === c.ym;
    const dataRef = parcial ? c.data : ultimoDia(ym);
    const o = ctx.orcRef(f, rf, ym), temOrc = M.orcamentoDisponivel(f) && rf && o.total != null;
    const ref = temOrc ? o.ateHoje : null, dRef = temOrc ? m.arr / ref - 1 : null;
    const ymAnt = somaMes(ym, -1), mAnt = M.mensal(f, ymAnt), oAnt = ctx.orcRef(f, rf, ymAnt);
    const nomeSup = sup.charAt(0) + sup.slice(1).toLowerCase();
    const titulo = `${esc(nomeSup)}: <em>${parcial ? "Arrecadação diária" : "Fechamento do mês"}</em> – ${dm(dataRef)}/${dataRef.slice(2, 4)}`;

    // RFs do ano com orçamento no mês
    const rfs = M.rfsDoAno(sup, ym.slice(0, 4)).map((x) => x.rf).filter((r) => ctx.orcRef(f, r, ym).total != null).reverse();
    const cardsRf = rfs.map((r) => {
      const x = ctx.orcRef(f, r, ym), d = m.arr / x.ateHoje - 1;
      return `<div class="op-rf ${r === rf ? "sel" : ""}"><div class="op-rot">${esc(r)} – ${parcial ? "até " + dm(dataRef) : "mês"}</div>
        <div class="op-rf-v">${mi(x.ateHoje)}</div><div class="op-rf-d">${seta(d)} realizado vs orçado</div><div class="op-rf-t">Total: ${mi(x.total)}</div></div>`;
    }).join("");

    // semanas em "sanfona": a vigente e a anterior abertas por padrão; o clique abre/fecha (lembrado por diretoria e mês)
    const sem = M.semanas(f, temOrc ? rf : null, ym).filter((s) => s.dias.some((d) => !d.futuro));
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
    const faixa = parcial ? `01–${dm(c.data)} x 01–${dm(ultimoDiaUtil(M, f, ymAnt, A.du))} (${A.du} dias úteis)` : `${MESES_L[+ym.slice(5, 7) - 1]} x ${MESES_L[+ymAnt.slice(5, 7) - 1]} (mês fechado)`;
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
        : `<li class="op-vazio">Sem o "Acomp. de Arrecadação" de ${mesAbrev(ym)} na pasta HTML_ANL_PG.</li>`;
      const np = CL.naoPagantes(C.res, sup, ym, ctx.hoje, 5);
      topN = np.faltam.length ? `<li class="op-vazio">Falta a Fatura de ciclo ${np.faltam.map((r) => r.slice(5) + "-" + r.slice(0, 4)).join(" e ")} na pasta HTML_ANL_PG › Faturamento.</li>` : "";
      if (np.faltamArr.length) topN += `<li class="op-vazio op-aviso">⚠ Falta o Acomp. de Arrecadação de ${np.faltamArr.map(mesAbrev).join(" e ")}: sem ele não dá para saber quem pagou.</li>`;
      topN += np.lista.length ? np.lista.map((x, i) => `<li><span class="op-n">${i + 1}. ${esc(x.n)}<small>${esc(x.c)} · venc. ${Object.values(x.f).map((v) => dm(v[1])).join(" e ")}</small></span><b>${mil(x.v)}</b></li>`).join("")
        : np.faltam.length === 2 ? "" : `<li class="op-vazio">Nenhum cliente das carteiras com fatura vencida e sem pagamento.</li>`;
      const av = C.res.avisos || [], ehFat = (x) => /fatura|ciclo/i.test(x);
      const liAv = (L) => L.map((x) => `<li class="op-vazio op-aviso">⚠ Arquivo ignorado: ${esc(x)}</li>`).join("");
      topN += liAv(av.filter(ehFat)); topP += liAv(av.filter((x) => !ehFat(x)));
    } else {
      const msg = C.estado === "lendo" ? `${esc(C.msg || "Lendo as bases por cliente...")} ${C.frac != null ? Math.round(C.frac * 100) + "%" : ""}`
        : C.estado === "erro" ? `Não foi possível ler as bases por cliente: ${esc(C.msg)}`
        : "Conecte a pasta HOST_BASES (com HTML_ANL_PG) para ver os maiores pagantes e inadimplentes.";
      topP = topN = `<li class="op-vazio">${msg}</li>`;
    }
    const refsNp = `${mesAbrev(ymAnt).replace("./", "./")} e ${mesAbrev(ym)}`;

    const fonte = [
      `Fonte: ${esc(M.meta.arquivo || "planilha de arrecadação")}${M.meta.modificado ? ` (salva em ${new Date(M.meta.modificado).toLocaleDateString("pt-BR")})` : ""}, corte ${dm(c.data)}/${c.data.slice(2, 4)}.`,
      parcial ? `Comparação: ${faixa}.` : "",
      C.res ? `Pagantes: Acomp. de Arrecadação de ${mesAbrev(ym)} (pagamentos quitados com crédito no mês). Inadimplentes: carteiras 1. Empresarial, 3. Público, 5. MCMV e 7. Privado, faturas das referências ${refsNp} vencidas até ${dm(somaDia(ctx.hoje, -1))} e ainda sem pagamento dessas referências no Acomp. de Arrecadação (débito em aberto hoje).` : "",
    ].filter(Boolean).join(" ");

    el.innerHTML = `
      <div class="op-controles no-print">
        <div class="pilulas claro" role="group" aria-label="Diretoria">${ctx.sups.map((s) => `<button type="button" data-sup="${s}" class="${s === sup ? "ativo" : ""}">${s}</button>`).join("")}</div>
        <div class="pilulas claro" role="group" aria-label="Referência">${M.rfsDoAno(sup, ym.slice(0, 4)).reverse().map((x) => `<button type="button" data-rf="${x.rf}" class="${x.rf === rf ? "ativo" : ""}">${x.rf}</button>`).join("")}</div>
        <label class="op-mes">Mês <select id="opMes">${ctx.meses.map((x) => `<option value="${x}" ${x === ym ? "selected" : ""}>${MESES_L[+x.slice(5, 7) - 1]}/${x.slice(0, 4)}</option>`).join("")}</select></label>
        <button type="button" class="btn-op" id="opImprimir">🖨 Imprimir / salvar PDF</button>
      </div>
      <article class="op-pagina">
        <header class="op-tit"><h1>${titulo}</h1></header>
        <div class="op-sec"><span>➤ Arrecadação</span><small>${MESES_L[+ymAnt.slice(5, 7) - 1]}/${ymAnt.slice(2, 4)}: ${mi(mAnt.arr)}${oAnt.total != null && temOrc ? ` (<span class="op-${mAnt.arr / oAnt.total - 1 >= 0 ? "pos" : "neg"}">${pctS(mAnt.arr / oAnt.total - 1)}</span> vs ${esc(rf)})` : ""}</small></div>
        <section class="op-hero">
          <div class="op-hero-l"><div class="op-rot">Realizado ${parcial ? "até " + dm(dataRef) : "no mês"}</div><div class="op-hero-v">${mi(m.arr)}</div></div>
          <div class="op-hero-r"><div class="op-hero-p">${seta(dRef)}</div>${temOrc ? `<div class="op-hero-n">vs ${esc(rf)} ${parcial ? "no período" : "no mês"}: ${mi(m.arr - ref)} (meta ${mi(ref)})</div>` : `<div class="op-hero-n">Sem orçamento ${esc(rf || "")} neste mês</div>`}</div>
          ${temOrc ? `<div class="op-barras">
            ${parcial ? `<div class="op-b"><div class="op-b-c"><span>Parcial · 01 a ${dm(dataRef)} (${m.du} dias úteis)</span><span>${miC(m.arr)} de ${miC(ref)} · ${N1.format((m.arr / ref) * 100)}%</span></div><div class="op-trilho"><i style="width:${Math.min(100, (m.arr / ref) * 100)}%"></i></div></div>` : ""}
            <div class="op-b"><div class="op-b-c"><span>Meta final do mês (${esc(rf)})</span><span>${miC(m.arr)} de ${miC(o.total)} · ${N1.format((m.arr / o.total) * 100)}%</span></div><div class="op-trilho clara"><i style="width:${Math.min(100, (m.arr / o.total) * 100)}%"></i></div></div>
          </div>` : ""}
        </section>
        <div class="op-rfs">${cardsRf}</div>
        <div class="op-sec2"><b>Acompanhamento semanal e diário – ${esc(rf || "")} x realizado</b><small>${dicaSem}</small></div>
        <table class="op-tab">${linhasSem}</table>
        <div class="op-graf"><span class="op-delta-rot">Delta</span><canvas id="gOnePage" role="img" aria-label="Arrecadação diária: orçado e realizado"></canvas></div>
        <div class="op-faixa">${faixa}</div>
        <div class="op-cmps">${comp}</div>
        <div class="op-sec2"><b>Top 5 pagantes e inadimplentes</b></div>
        <div class="op-tops">
          <div class="op-top bom"><div class="op-top-c">Maiores pagantes – ${mesAbrev(ym)}${parcial ? ` (até ${dm(dataRef)})` : ""}</div><ol>${topP}</ol></div>
          <div class="op-top ruim"><div class="op-top-c">Maiores inadimplentes – ${refsNp}</div><ol>${topN}</ol></div>
        </div>
        <footer class="op-fonte">${fonte}</footer>
      </article>`;

    el.querySelector(".op-controles").onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.sup) ctx.aoMudar("sup", b.dataset.sup);
      else if (b.dataset.rf) ctx.aoMudar("rf", b.dataset.rf);
      else if (b.id === "opImprimir") raiz.print();
    };
    el.querySelector(".op-tab").onclick = (e) => {
      const tr = e.target.closest(".op-sem"); if (!tr) return;
      const g = tr.parentElement, n = +g.dataset.n;
      g.classList.toggle("aberta");
      if (g.classList.contains("aberta")) abertas.add(n); else abertas.delete(n);
    };
    el.querySelector("#opMes").onchange = (e) => ctx.aoMudar("ym", e.target.value);

    // gráfico diário: barras = orçado do dia, linha = realizado, delta acima
    const G = raiz.Graficos; if (!G) return;
    const dias = sem.flatMap((s) => s.dias.filter((d) => !d.futuro));
    const r = dias.map((d) => d.real / 1e6), p = dias.map((d) => (temOrc ? d.orc / 1e6 : null));
    G.desenhar("gOnePage", {
      data: { labels: dias.map((d) => dmAbrev(d.data)), datasets: [
        G.linha("Realizado", r, G.COR.real, { tension: 0, order: 1, pointRadius: 3 }),
        G.barra(`Orçado ${rf || ""}`, p, "#C9CEDD", { order: 2 })] },
      plugins: [G.pluginRotulos(0, (i, v) => N2.format(v), undefined, `700 ${dias.length > 16 ? 12 : 14}px ${FONTE_G}`),
        temOrc ? G.pluginDeltas((i) => (ok(r[i]) && ok(p[i]) ? { texto: N2.format(Math.abs(r[i] - p[i])), positivo: r[i] >= p[i] } : null), { dataset: 1, alto: 6, alternar: dias.length > 12 ? 15 : 0, fonte: `700 ${dias.length > 16 ? 11.5 : 14}px ${FONTE_G}` }) : { id: "nada" }],
      options: {
        maintainAspectRatio: false, animation: false, layout: { padding: { top: dias.length > 12 ? 40 : 26 } }, interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11, family: FONTE_G } } }, tooltip: { callbacks: { label: (x) => `${x.dataset.label}: R$ ${N2.format(x.parsed.y)} Mi` } } },
        scales: { y: { display: false, beginAtZero: true, grace: "12%" }, x: { grid: { display: false }, ticks: { font: { size: 10, family: FONTE_G }, maxRotation: 45, minRotation: 45 } } },
      },
    });
  }
  // último dia útil com dados no mês de comparação, no mesmo número de dias úteis
  function ultimoDiaUtil(M, f, ym, du) {
    const d = M.diario(f, ym), ds = Object.keys(d).filter((k) => d[k].du <= du).sort();
    return ds.length ? ds[ds.length - 1] : `${ym}-01`;
  }
  function somaDia(iso, n) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

  raiz.OnePage = { render };
})(window);
