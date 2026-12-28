/* Aba "Fechamento de Arrecadação": os 7 slides do fechamento mensal (antes montados no PowerPoint),
   calculados a partir da planilha de arrecadação (mesma base da aba Arrecadação / "Analise - Diarizado").
   - textos montados por regras a partir dos números; dá para ajustar na tela antes de gerar (não fica salvo)
   - PDF: impressão do navegador, um slide 16:9 por página
   - PPT: gerado no navegador com PptxGenJS (carregado só quando pedir o PPT), a partir do próprio layout da tela */
(function (raiz) {
  "use strict";
  const W = 1280, H = 720; // slide 13,333 × 7,5 pol a 96 px/pol
  const C = {
    navy: "#0E3A5C", tit: "#17324A", azul: "#1C6EA4", teal: "#12AEC4", lar: "#E0A64B", verde: "#1F9D6B",
    verm: "#C0392B", vermP: "#D2604F", cinza: "#64748B", card: "#EEF4F8", borda: "#D6E4EE", painel: "#16456A",
  };
  const COR_RF = ["#64748B", "#12AEC4", "#E0A64B", "#8E7CC3"];
  const LOGO = "data:image/jpeg;base64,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";
  const MESES_L = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const MESES_C = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const NUM_EXT = ["", "o", "os dois", "os três", "os quatro", "os cinco"];

  // ---------- formatos ----------
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const mesN = (ym) => +ym.slice(5, 7);
  const nomeMes = (ym) => MESES_L[mesN(ym) - 1];
  const curto = (ym) => MESES_C[mesN(ym) - 1] + "/" + ym.slice(2, 4);
  const somaMes = (ym, n) => { const d = new Date(Date.UTC(+ym.slice(0, 4), mesN(ym) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  const nf = (v, d = 0) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const int = (v) => nf(Math.round(v || 0));
  const mi = (v, d = 2) => `${v < 0 ? "-" : ""}R$ ${nf(Math.abs(v) / 1e6, d)} mi`;
  const sinal = (v, d = 1) => (v == null || !isFinite(v) ? "—" : (v > 0.00005 ? "+" : v < -0.00005 ? "-" : "") + nf(Math.abs(v) * 100, d) + "%");
  const pctS = (v, d = 1) => nf(v * 100, d) + "%";
  const vr = (a, b) => (b ? (a - b) / Math.abs(b) : null);
  const corV = (v) => (v == null ? C.cinza : v >= 0 ? C.verde : C.verm);
  const lista = (a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " e " + a[a.length - 1]);

  // ---------- números do fechamento ----------
  function calcular(ctx) {
    const M = ctx.modelo, f = ctx.f, ym = ctx.ym;
    const ano = ym.slice(0, 4), n = mesN(ym);
    const meses = Array.from({ length: n }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
    const ymAnt = somaMes(ym, -1), ymAA = somaMes(ym, -12);
    const serie = meses.map((m) => M.mensal(f, m));
    const cur = serie[n - 1], ant = M.mensal(f, ymAnt), aa = M.mensal(f, ymAA);
    const rfsAno = M.rfsDoAno(f.sup, ano).map((x) => x.rf);
    const orc = {};
    for (const rf of rfsAno) orc[rf] = meses.map((m) => M.orcamentoMes(f, rf, m));
    const rfs = rfsAno.filter((rf) => orc[rf].some((v) => v != null)).slice(-4);
    const rfsMes = rfs.filter((rf) => orc[rf][n - 1] != null);
    // RF master: o escolhido na tela; padrão = o mais recente com orçamento no mês (senão o anual)
    const rfsSel = rfsAno.slice(-4); // todos os RFs do ano podem ser o master (ex.: RF3T26 num fechamento de setembro)
    const rfAnual = rfsSel.includes(ctx.rfMaster) ? ctx.rfMaster : rfsMes.length ? rfsMes[rfsMes.length - 1] : M.rfPadrao(f.sup, ano);
    const m12 = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
    const ult3 = serie.slice(Math.max(0, n - 3));
    const ritmo = ult3.length ? ult3.reduce((a, x) => a + x.arr, 0) / ult3.length : 0;
    // sem orçado no RF master, o realizado vale como meta (marcado com *); nos meses futuros, a projeção
    const estrela = [];
    const orcAnual = m12.map((m, i) => {
      const v = rfAnual ? M.orcamentoMes(f, rfAnual, m) : null;
      if (v != null) return v;
      if (i < n) { estrela.push(i); return serie[i].arr; }
      return ritmo;
    });
    // acumulado e projeção (incremento mensal = média dos últimos 3 meses fechados)
    const acumReal = [], acumOrc = [];
    serie.reduce((a, x, i) => (acumReal[i] = a + x.arr), 0);
    orcAnual.reduce((a, v, i) => (acumOrc[i] = a + v), 0);
    const proj = m12.map((_, i) => (i < n - 1 ? null : acumReal[n - 1] + ritmo * (i - (n - 1))));
    const realAc = acumReal[n - 1], orcAc = acumOrc[n - 1], orcAno = acumOrc[11], projAno = proj[11];
    // reajuste tarifário usado para equalizar o mesmo mês do ano anterior
    const sim = M.mensal(Object.assign({}, f, { reaj: true }), ymAA).arr, nao = M.mensal(Object.assign({}, f, { reaj: false }), ymAA).arr;
    const reajuste = nao ? sim / nao - 1 : 0;
    const comps = [cur.dentro, cur.ant, cur.recup], totComp = comps.reduce((a, b) => a + b, 0) || 1;
    const hist = serie.concat(aa.temDados ? [aa] : []);
    const max = (k) => Math.max(...hist.map((x) => (typeof k === "function" ? k(x) : x[k])));
    const min = (k) => Math.min(...hist.map((x) => (typeof k === "function" ? k(x) : x[k])));
    const rank = 1 + serie.filter((x) => x.arr > cur.arr).length;
    const D = {
      ctx, ym, ano, n, meses, ymAnt, ymAA, serie, cur, ant, aa, rfs, rfsSel, rfsMes, orc, rfAnual, orcAnual, acumReal, acumOrc, proj, estrela,
      realAc, orcAc, orcAno, projAno, ritmo, reajuste, reaj: !!f.reaj, sup: f.sup, rank,
      Mes: cap(nomeMes(ym)), mes: nomeMes(ym), mesAnt: nomeMes(ymAnt), cAnt: MESES_C[mesN(ymAnt) - 1], cAA: curto(ymAA), cMes: curto(ym),
      supNome: f.sup === "LESTE" ? "Leste" : f.sup === "INTERIOR" ? "Interior" : cap(f.sup.toLowerCase()),
      vAnt: vr(cur.arr, ant.arr), vAA: vr(cur.arr, aa.arr),
      // master primeiro; os demais RFs do mês entram como citação
      vsRF: (rfAnual ? [rfAnual] : []).concat(rfsMes.filter((r) => r !== rfAnual)).map((rf) => {
        const o = rf === rfAnual ? orcAnual[n - 1] : orc[rf][n - 1];
        return { rf, orc: o, v: vr(cur.arr, o), master: rf === rfAnual, est: rf === rfAnual && estrela.includes(n - 1), nome: rf + (rf === rfAnual && estrela.includes(n - 1) ? "*" : "") };
      }),
      cobertura: cur.venc ? cur.arr / cur.venc : null,
      cobMax: cur.venc ? cur.arr / cur.venc >= max((x) => (x.venc ? x.arr / x.venc : 0)) - 1e-9 : false,
      recRecorde: cur.recup >= max("recup") - 0.5, descRecorde: -cur.desc >= max((x) => -x.desc) - 0.5 && cur.desc < 0,
      vencMin: cur.venc <= min("venc") + 0.5, vencMax: cur.venc >= max("venc") - 0.5,
      ticketFat: cur.fat ? cur.arr / cur.fat : 0, ticketEco: cur.eco ? cur.arr / cur.eco : 0,
      vTicketAA: vr(cur.fat ? cur.arr / cur.fat : 0, aa.fat ? aa.arr / aa.fat : 0),
      share: comps.map((v) => v / totComp), comps,
      shareAntMin: cur.ant / totComp <= min((x) => (x.dentro + x.ant + x.recup ? x.ant / (x.dentro + x.ant + x.recup) : 1)) + 1e-9,
      shareAntMax: cur.ant / totComp >= max((x) => (x.dentro + x.ant + x.recup ? x.ant / (x.dentro + x.ant + x.recup) : 0)) - 1e-9,
    };
    D.gapAc = realAc - orcAc; D.gapAcPct = vr(realAc, orcAc);
    D.superavit = projAno - orcAno; D.superavitPct = vr(projAno, orcAno);
    D.acimaRF = D.vsRF.filter((x) => x.v >= 0).length;
    D.mst = D.vsRF.find((x) => x.master) || null; D.citas = D.vsRF.filter((x) => !x.master);
    D.notaEst = estrela.length ? `* ${rfAnual} sem orçamento em ${estrela.length === 1 ? MESES_C[estrela[0]] : MESES_C[estrela[0]] + "–" + MESES_C[estrela[estrela.length - 1]]}/${ano.slice(2)}: orçado = realizado.` : "";
    // meses do ano acima do RF anual (para a leitura do gráfico)
    const folgas = serie.map((x, i) => (rfAnual && orc[rfAnual] && orc[rfAnual][i] != null ? x.arr - orc[rfAnual][i] : null));
    D.mesesComRF = folgas.filter((v) => v != null).length;
    D.mesesAcima = folgas.filter((v) => v != null && v >= 0).length;
    let iMax = -1; folgas.forEach((v, i) => { if (v != null && (iMax < 0 || v > folgas[iMax])) iMax = i; });
    D.mesMaiorFolga = iMax >= 0 ? MESES_L[iMax] : null;
    D.gapRF = rfAnual ? { v: cur.arr - orcAnual[n - 1], p: vr(cur.arr, orcAnual[n - 1]), est: estrela.includes(n - 1) } : null;
    D.arrDU = cur.du ? cur.arr / cur.du : 0; D.ecoDU = cur.du ? cur.eco / cur.du : 0;
    D.vArrDU = vr(D.arrDU, aa.du ? aa.arr / aa.du : 0); D.vEcoDU = vr(D.ecoDU, aa.du ? aa.eco / aa.du : 0);
    D.positivos = pontosPositivos(D); D.atencao = pontosAtencao(D);
    return D;
  }

  // ---------- textos por regras ----------
  function pontosPositivos(D) {
    const c = D.cur, a = D.aa, out = [];
    const vFatAA = vr(c.fat, a.fat), vEcoAA = vr(c.eco, a.eco), vRecAnt = vr(c.recup, D.ant.recup);
    if (vFatAA != null && vFatAA > 0.03) out.push(`${int(c.fat)} faturas pagas, ${sinal(vFatAA)} sobre ${D.cAA}`);
    if (D.cobertura != null && D.cobertura >= 1) out.push(`Arrecadação cobre ${pctS(D.cobertura)} dos vencimentos`);
    if (D.recRecorde) out.push(`Recuperação de débitos recorde: ${mi(c.recup)}`);
    else if (vRecAnt != null && vRecAnt > 0.05) out.push(`Recuperação de débitos ${sinal(vRecAnt)} ante ${D.mesAnt}: ${mi(c.recup)}`);
    if (D.mst && !D.mst.est && D.mst.v >= 0) out.push(`Realizado ${sinal(D.mst.v)} acima do ${D.mst.rf} (RF master)`);
    if (D.vAnt != null && D.vAnt > 0) out.push(`Arrecadação ${sinal(D.vAnt)} ante ${D.mesAnt}`);
    if (vEcoAA != null && vEcoAA > 0) out.push(`${int(c.eco)} economias pagantes, ${sinal(vEcoAA)} sobre ${D.cAA}`);
    if (D.rank <= 2 && D.n > 2) out.push(`${D.rank === 1 ? "Maior" : "2ª maior"} arrecadação do ano`);
    if (D.vArrDU != null && D.vArrDU > 0) out.push(`Arrecadação por dia útil ${sinal(D.vArrDU)} vs ${D.cAA}`);
    if (!out.length) out.push(`Arrecadação de ${mi(c.arr)} no mês`);
    return out.slice(0, 3);
  }
  function pontosAtencao(D) {
    const c = D.cur, out = [];
    const vDescAnt = vr(-c.desc, -D.ant.desc), vAntecip = vr(c.ant, D.ant.ant);
    if (D.descRecorde) out.push(`Descontos em ${mi(-c.desc)}, o maior patamar do ano`);
    else if (vDescAnt != null && vDescAnt > 0.15) out.push(`Descontos sobem ${sinal(vDescAnt)} ante ${D.mesAnt}: ${mi(-c.desc)}`);
    if (D.vTicketAA != null && D.vTicketAA < 0) out.push(`Ticket por fatura R$ ${nf(D.ticketFat, 2)}, ${sinal(D.vTicketAA)} vs ${D.cAA}`);
    if (D.vAA != null) {
      if (!D.reaj && D.reajuste > 0.0005 && D.vAA < D.reajuste) out.push(`Arrecadação ${sinal(D.vAA)} vs ${D.cAA}, abaixo do reajuste (${pctS(D.reajuste, 3)})`);
      else if (D.reaj && D.vAA < 0) out.push(`Arrecadação ${sinal(D.vAA)} vs ${D.cAA}, já descontado o reajuste`);
    }
    for (const x of D.vsRF) if (x.v < 0) out.push(`Realizado ${sinal(x.v)} abaixo do ${x.rf}${x.master ? " (RF master)" : ""}`);
    if (D.vAnt != null && D.vAnt < 0) out.push(`Arrecadação ${sinal(D.vAnt)} ante ${D.mesAnt}`);
    if (D.cobertura != null && D.cobertura < 1) out.push(`Arrecadação cobre ${pctS(D.cobertura)} dos vencimentos`);
    if (vAntecip != null && vAntecip < 0) out.push(`Antecipação recua ${sinal(vAntecip)} ante ${D.mesAnt}`);
    if (!out.length) out.push("Sem pontos de atenção relevantes no mês");
    return out.slice(0, 3);
  }
  const intensidade = (v) => { const a = Math.abs(v || 0); const p = v >= 0 ? "avanço" : "recuo"; return a >= 0.02 ? `Forte ${p}` : a < 0.005 ? `Leve ${p}` : cap(p); };
  const acimaAbaixo = (v) => `${nf(Math.abs((v || 0) * 100), 1)}% ${v >= 0 ? "acima" : "abaixo"}`;

  // ---------- peças de layout (posições em px no slide 1280 × 720) ----------
  const st = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  const box = (x, y, w, h, cls, extra = "") => `<div class="fc-a ${cls}" style="${st(x, y, w, h)}${extra}" data-pp="box"></div>`;
  let EDS = {}, CHAVE = "";
  const txt = (x, y, w, h, cls, html, ed) => {
    if (ed && EDS[CHAVE + ed] != null) html = EDS[CHAVE + ed];
    return `<div class="fc-a fc-t ${cls}" style="${st(x, y, w, h)}" data-pp="txt"${ed ? ` data-ed="${ed}"` : ""}>${html}</div>`;
  };
  const ul = (itens) => `<ul>${itens.map((t) => `<li>${t}</li>`).join("")}</ul>`;
  const rodape = (D, escuro) => txt(53, 674, 576, 29, "fc-rod" + (escuro ? " esc" : ""), `<p>Arrecadação • ${D.Mes}/${D.ano}</p>`) +
    (escuro ? "" : `<img class="fc-a" src="${LOGO}" alt="Águas do Rio" style="${st(1129, 681, 136, 25)}" data-pp="img">`);
  const cab = (kicker, titulo, ed) => txt(58, 40, 1056, 29, "fc-kick", `<p>${kicker}</p>`) + txt(58, 69, 1162, 69, "fc-tit", `<p>${titulo}</p>`, ed);
  const tag = (x, y, w, h, v, rot, cls = "") => {
    const pos = v == null || v >= 0;
    return box(x, y, w, h, "fc-tagbg " + (pos ? "fc-ok" : "fc-ruim")) + txt(x, y, w, h, "fc-tag vm hc " + cls, `<p style="color:${corV(v)}">${rot}</p>`);
  };

  // ---------- slides ----------
  function slide1(D) {
    const c = D.cur, a = D.aa;
    const sub = D.mst ? `Realizado comparado ao mês anterior e ao RF master ${D.mst.nome}${D.citas.length ? `, com citação de ${lista(D.citas.map((x) => x.rf))}` : ""}` : `Realizado comparado ao mês anterior e a ${D.cAA}`;
    let h = box(0, 0, W, 187, "fc-navy") + box(0, 187, W, 6, "fc-tealbg") +
      txt(58, 38, 1056, 31, "fc-kick", "<p>RELATÓRIO DE ARRECADAÇÃO</p>") +
      txt(58, 69, 1152, 58, "fc-h1", `<p>${D.Mes} / ${D.ano} — Panorama Geral</p>`, "s1tit") +
      txt(58, 131, 1152, 38, "fc-sub", `<p>${sub}</p>`, "s1sub");
    const kpi = (x, rot, val, legenda, tags) => {
      let k = box(x, 226, 379, 226, "fc-card") + box(x, 226, 379, 9, "fc-azulbg") +
        txt(x + 26, 249, 331, 29, "fc-kpil", `<p>${rot}</p>`) + txt(x + 25, 279, 331, 77, "fc-kpiv", `<p>${val}</p>`) +
        txt(x + 26, 358, 331, 29, "fc-kpis", `<p>${legenda}</p>`);
      const n = tags.length, gap = 7, wT = n > 2 ? Math.floor((356 - gap * (n - 1)) / n) : 111, x0 = n > 2 ? x + 13 : x + 27;
      tags.forEach((t, i) => (k += tag(x0 + i * (wT + (n > 2 ? gap : 11)), 396, wT, 35, t[0], `${sinal(t[0])} ${t[1]}`, n > 4 ? "fc-mini" : n > 2 ? "fc-peq" : "")));
      return k;
    };
    h += kpi(58, "ARRECADAÇÃO", `R$ ${nf(c.arr / 1e6, 2)} mi`, `R$ ${int(c.arr)} — superintendência ${D.supNome}`,
      [[D.vAnt, `vs ${D.cAnt}`]].concat(D.vsRF.map((x) => [x.v, x.nome])));
    h += kpi(464, "ECONOMIAS PAGANTES", int(c.eco), "pagantes no mês", [[vr(c.eco, D.ant.eco), `vs ${D.cAnt}`], [vr(c.eco, a.eco), `vs ${D.cAA}`]]);
    h += kpi(870, "FATURAS PAGAS", int(c.fat), "faturas pagas no mês", [[vr(c.fat, D.ant.fat), `vs ${D.cAnt}`], [vr(c.fat, a.fat), `vs ${D.cAA}`]]);
    if (D.reajuste > 0.0005) {
      const anos = `${D.ymAA.slice(0, 4)}→${D.ano.slice(2)}`;
      const cmp = D.reaj
        ? ` · ${D.cAA} equalizado pelo reajuste · Arrecadação vs ${D.cAA}: <b style="color:${corV(D.vAA)}">${sinal(D.vAA)}</b> — ganho ${D.vAA >= 0 ? "real" : "real negativo"}`
        : ` · Arrecadação vs ${D.cAA}: <b style="color:${corV(D.vAA)}">${sinal(D.vAA)}</b> — ${D.vAA >= D.reajuste ? "acima" : "abaixo"} do reajuste`;
      h += txt(58, 454, 900, 29, "fc-reaj", `<p><b class="lar">Reajuste tarifário ${anos}: ${pctS(D.reajuste, 3)}</b>${cmp}</p>`, "s1reaj");
    } else {
      h += txt(58, 454, 900, 29, "fc-reaj", `<p>Arrecadação vs ${D.cAA}: <b style="color:${corV(D.vAA)}">${sinal(D.vAA)}</b> · Eq.: Reajustes ${D.reaj ? "SIM" : "NÃO"}</p>`, "s1reaj");
    }
    h += box(58, 485, 581, 165, "fc-pospn") + txt(82, 500, 538, 29, "fc-pnt fc-ok", "<p>▲  PONTOS POSITIVOS</p>") +
      txt(82, 535, 538, 106, "fc-lst", ul(D.positivos), "s1pos");
    h += box(684, 485, 564, 165, "fc-atpn") + txt(708, 500, 528, 29, "fc-pnt fc-ruim", "<p>▼  PONTOS DE ATENÇÃO</p>") +
      txt(708, 535, 528, 106, "fc-lst", ul(D.atencao), "s1at");
    return h + rodape(D);
  }

  function slide2(D) {
    const N = D.vsRF.length, m = D.mst;
    let tit;
    if (!m) tit = `Realizado de ${D.mes} sem orçamento de referência`;
    else if (m.est) tit = `${m.rf} sem orçamento em ${D.mes}: orçado = realizado*`;
    else if (m.v >= 0) tit = `Realizado supera o ${m.rf}${D.citas.length && D.citas.every((x) => x.v >= 0) ? " e os demais orçamentos" : ""} em ${D.mes}`;
    else tit = `Realizado fica abaixo do ${m.rf} em ${D.mes}`;
    const ps = [];
    if (D.rfAnual && D.mesesComRF > 1) {
      ps.push(D.mesesComRF < D.n ? `Nos ${D.mesesComRF} meses com orçamento do ${D.rfAnual}, o realizado supera em ${D.mesesAcima}${D.mesesAcima && D.mesMaiorFolga ? `; maior folga em ${D.mesMaiorFolga}` : ""}.`
        : D.mesesAcima === D.mesesComRF
        ? `O realizado supera o ${D.rfAnual} em todos os meses do ano${D.mesMaiorFolga ? `, com a maior folga registrada em ${D.mesMaiorFolga}` : ""}.`
        : `O realizado supera o ${D.rfAnual} em ${D.mesesAcima} dos ${D.mesesComRF} meses do ano${D.mesesAcima && D.mesMaiorFolga ? `; maior folga em ${D.mesMaiorFolga}` : ""}.`);
    }
    const ab = (x) => `${nf(Math.abs(x.v * 100), 1)}% ${x.v >= 0 ? "acima" : "abaixo"} do ${x.nome}`;
    if (m && !m.est) ps.push(`${D.Mes} fica ${ab(m)} (RF master)${D.citas.length ? `; citação: ${lista(D.citas.map(ab))}` : ""}.`);
    else if (m && D.citas.length) ps.push(`Citação: ${D.Mes} fica ${lista(D.citas.map(ab))}.`);
    if (D.notaEst) ps.push(`<i>${D.notaEst}</i>`);
    const gap = D.gapRF ? `<p class="fc-gap" style="color:${D.gapRF.v >= 0 ? "#12AEC4" : "#F08A7E"}">Gap ${MESES_C[D.n - 1]} vs ${D.rfAnual}${D.gapRF.est ? "*" : ""}: ${D.gapRF.v >= 0 ? "+" : "-"}R$ ${nf(Math.abs(D.gapRF.v) / 1e6, 2)} mi (${sinal(D.gapRF.p)})</p>` : "";
    const vd = (v) => `<span style="color:${v == null ? "#C7D9E7" : v >= 0 ? "#4FD08F" : "#F08A7E"}">(${sinal(v)} vs ${D.cAA})</span>`;
    let h = cab("REALIZADO VS. ORÇAMENTOS", tit, "s2tit");
    h += `<div class="fc-a fc-hl" id="fcHl" data-pp="box" style="${st(754, 150, 106, 480)}"></div>`;
    h += `<div class="fc-a fc-ch" data-pp="chart" data-ch="orc" style="${st(40, 160, 830, 490)}"><canvas></canvas></div>`;
    h += box(898, 178, 326, 456, "fc-navy fc-sombra") + txt(924, 202, 278, 29, "fc-pkick", "<p>LEITURA DO GRÁFICO</p>");
    h += txt(924, 240, 278, 374, "fc-leit",
      `<p class="fc-lh">${D.Mes}: R$ ${nf(D.cur.arr / 1e6, 2)} mi</p>${ps.map((p) => `<p>${p}</p>`).join("")}${gap}` +
      `<p class="fc-prod">PRODUTIVIDADE · ${D.cur.du} DIAS ÚTEIS</p>` +
      `<p class="fc-pb"><b>R$ ${nf(D.arrDU / 1e6, 2)} mi por dia útil</b> arrecadados ${vd(D.vArrDU)}</p>` +
      `<p class="fc-pb"><b>${int(D.ecoDU)} economias pagantes/dia útil</b> ${vd(D.vEcoDU)}</p>`, "s2leit");
    return h + rodape(D);
  }

  function slide3(D) {
    const fim = D.n === 12;
    let h = cab("ACUMULADO NO ANO", `Arrecadação - Realizado x ${D.rfAnual || "orçamento"}`, "s3tit");
    h += box(19, 141, 890, 512, "fc-card") + box(19, 141, 890, 9, "fc-azulbg");
    h += `<div class="fc-a fc-ch" data-pp="chart" data-ch="acum" style="${st(30, 156, 868, 492)}"><canvas></canvas></div>`;
    h += box(923, 142, 326, 509, "fc-navy fc-sombra");
    const g = D.gapAc, gp = D.gapAcPct;
    h += box(950, 186, 273, 99, "fc-hero") + txt(962, 194, 255, 86, "fc-herot",
      `<p class="v">${g >= 0 ? "+" : "-"}R$ ${nf(Math.abs(g) / 1e6, 1)} mi</p><p class="l">${g >= 0 ? "Acima" : "Abaixo"} do ${D.rfAnual} acum. · ${D.cMes} · ${sinal(gp)}</p><p class="n">Realizado ${nf(D.realAc / 1e6, 1)} mi · ${D.rfAnual} ${nf(D.orcAc / 1e6, 1)} mi</p>`, "s3hero");
    const bloco = (y, v, cor, l1, l2, ed) => box(950, y, 273, 68, "fc-blk") +
      txt(962, y + 6, 255, 60, "fc-blkt", `<p class="v" style="color:${cor}">${v}</p><p class="l">${l1}</p>${l2 ? `<p class="m">${l2}</p>` : ""}`, ed);
    h += bloco(307, `R$ ${nf(D.projAno / 1e6, 1)} mi`, "#FFFFFF", fim ? `Realizado · acum. ${D.cMes}` : `Realizado projetado · acum. dez/${D.ano.slice(2)}`,
      fim ? "" : `<span style="color:#4FD08F">Média de +${nf(D.ritmo / 1e6, 1)}mi/mês</span>`, "s3proj");
    h += bloco(398, `R$ ${nf(D.orcAno / 1e6, 1)} mi`, "#FFFFFF", `Orçamento ${D.rfAnual} · meta anual`, "", "s3orc");
    const s = D.superavit;
    h += bloco(489, `${s >= 0 ? "+" : "-"}R$ ${nf(Math.abs(s) / 1e6, 1)} mi`, s >= 0 ? "#4FD08F" : "#F08A7E",
      `${s >= 0 ? "Superávit" : "Déficit"} ${fim ? "" : "projetado "}vs ${D.rfAnual} · ${sinal(D.superavitPct)}`, "", "s3sup");
    const base = D.serie.slice(Math.max(0, D.n - 3)).map((_, i, a) => MESES_C[D.n - a.length + i]);
    h += txt(950, 578, 273, 40, "fc-foot",
      `<p>${fim ? "Ano fechado: acumulado realizado de janeiro a dezembro." : `Projeção após ${D.cMes}: incremento mensal igual à média realizada dos últimos ${base.length} meses (${base[0]}–${D.cMes}).`}${D.notaEst ? " " + D.notaEst : ""}</p>`, "s3nota");
    return h + rodape(D);
  }

  function slide4(D) {
    const c = D.cur;
    const card = (x, w, cor, corBg, rot, v, vAnt, vAA, ch, ed) =>
      box(x, 168, w, 475, "fc-card") + box(x, 168, w, 9, corBg) +
      txt(x + 28, 187, w - 58, 34, "fc-volt", `<p>${rot}</p>`) +
      txt(x + 28, 223, w - 58, 67, "fc-volv", `<p style="color:${cor}">${int(v)}</p>`) +
      txt(x + 28, 290, w - 58, 27, "fc-kpis", `<p>${D.mes}/${D.ano}</p>`) +
      `<div class="fc-a fc-ch" data-pp="chart" data-ch="${ch}" style="${st(x + 14, 322, w - 29, 182)}"><canvas></canvas></div>` +
      box(x + 28, 518, (w - 72) / 2, 60, "fc-tagbg " + (vAnt == null || vAnt >= 0 ? "fc-ok" : "fc-ruim")) +
      txt(x + 28, 522, (w - 72) / 2, 54, "fc-var vm", `<p class="v" style="color:${corV(vAnt)}">${sinal(vAnt)}</p><p class="l">vs. ${D.mesAnt}</p>`) +
      box(x + 28 + (w - 72) / 2 + 15, 518, (w - 72) / 2, 60, "fc-tagbg " + (vAA == null || vAA >= 0 ? "fc-ok" : "fc-ruim")) +
      txt(x + 28 + (w - 72) / 2 + 15, 522, (w - 72) / 2, 54, "fc-var vm", `<p class="v" style="color:${corV(vAA)}">${sinal(vAA)}</p><p class="l">vs. ${D.cAA}</p>`) +
      txt(x + 28, 591, w - 58, 43, "fc-com", `<p>${intensidade(vAnt)} ante ${D.mesAnt}, ${acimaAbaixo(vAA)} de ${D.cAA}.</p>`, ed);
    return cab("VOLUME OPERACIONAL", "Economias pagantes e faturas pagas", "s4tit") +
      card(58, 576, C.azul, "fc-azulbg", "Economias pagantes", c.eco, vr(c.eco, D.ant.eco), vr(c.eco, D.aa.eco), "eco", "s4eco") +
      card(658, 564, C.teal, "fc-tealbg", "Faturas pagas", c.fat, vr(c.fat, D.ant.fat), vr(c.fat, D.aa.fat), "fat", "s4fat") + rodape(D);
  }

  function slide5(D) {
    const c = D.cur, a = D.ant, aa = D.aa;
    const itens = [
      ["Dentro do mês de vencimento", c.dentro, a.dentro, aa.dentro, C.azul, "dentro"],
      ["Antecipação de pagamento", c.ant, a.ant, aa.ant, C.teal, "ant"],
      ["Recuperação de débitos", c.recup, a.recup, aa.recup, C.lar, "recup"],
    ];
    const com = (k, vAnt) => {
      if (k === "dentro") return `Núcleo da arrecadação; ${vAnt >= 0 ? "avanço" : "recuo"} de ${nf(Math.abs(vAnt * 100), 1)}% sobre ${D.mesAnt}.`;
      if (k === "ant") return `${vAnt >= 0 ? "Avanço" : "Recuo"} no mês; ${D.shareAntMin ? "menor participação da série" : D.shareAntMax ? "maior participação da série" : `participação de ${pctS(D.share[1])}`}.`;
      return D.recRecorde ? "Maior valor da série; forte esforço de cobrança de inadimplência." : `${vAnt >= 0 ? "Avanço" : "Recuo"} de ${nf(Math.abs(vAnt * 100), 1)}% sobre ${D.mesAnt}; participação de ${pctS(D.share[2])}.`;
    };
    let h = cab("COMPOSIÇÃO DA ARRECADAÇÃO", `Diagnóstico arrecadação de ${D.mes}`, "s5tit");
    h += `<div class="fc-a fc-ch" data-pp="chart" data-ch="rosca" style="${st(48, 182, 451, 432)}"><canvas></canvas></div>`;
    h += txt(148, 365, 251, 67, "fc-rosca vm hc", `<p class="v">R$ ${nf(c.arr / 1e6, 2)} mi</p><p class="l">total ${D.mes}</p>`);
    itens.forEach((it, i) => {
      const y = 187 + i * 152, vA = vr(it[1], it[2]), vAA = vr(it[1], it[3]);
      h += box(533, y, 691, 136, "fc-card") + box(533, y, 12, 136, "", `;background:${it[4]}`) +
        txt(552, y + 10, 149, 117, "fc-pct vm hc", `<p style="color:${it[4]}">${pctS(D.share[i])}</p>`) +
        txt(715, y + 16, 322, 34, "fc-ct", `<p>${it[0]}</p>`) +
        txt(715, y + 48, 322, 29, "fc-cv", `<p>R$ ${int(it[1])}</p>`) +
        txt(715, y + 75, 494, 53, "fc-com", `<p>${com(it[5], vA)}</p>`, "s5c" + i) +
        txt(1042, y + 16, 173, 34, "fc-cb dir", `<p style="color:${corV(vA)}">${sinal(vA)} vs ${D.cAnt}</p>`) +
        txt(1042, y + 49, 173, 29, "fc-cb2 dir", `<p style="color:${corV(vAA)}">${sinal(vAA)} vs ${D.cAA}</p>`);
    });
    return h + rodape(D);
  }

  function linhasTabela(D) {
    const cols = [D.aa].concat(D.serie);
    const r = (rot, un, k, fmt, cls) => ({ rot, un, vals: cols.map((x) => (typeof k === "function" ? k(x) : x[k])), fmt, cls });
    const n0 = (v) => int(v), r2 = (v) => nf(v, 2), neg = (v) => (v < 0 ? `(${int(-v)})` : int(v));
    return [
      r("Arrecadação", "R$", "arr", n0), r("Desconto", "R$", "desc", neg, "neg"),
      r("Qtde Clientes Pagantes", "Qtde", "cli", n0), r("Qtde Faturas Pagas", "Qtde", "fat", n0), r("Qtde NFC Pagas", "Qtde", "nfc", n0),
      r("Qtde NFA Pagas", "Qtde", "nfa", n0), r("Qtde Parcelas Pagas", "Qtde", "parc", n0), r("Qtde Economias Pagantes", "Qtde", "eco", n0),
      r("Vencimentos", "R$", "venc", n0), r("Qtde Clientes vencidos no mês", "Qtde", "vcli", n0), r("Qtde Faturas vencidas no mês", "Qtde", "vfat", n0),
      r("Qtde Economias vencidas no mês", "Qtde", "veco", n0),
      r("Arrecadação x Faturas", "R$", (x) => (x.fat ? x.arr / x.fat : 0), r2), r("Arrecadação x Economia", "R$", (x) => (x.eco ? x.arr / x.eco : 0), r2),
      r("Arrecadado por Antecipação", "R$", "ant", n0), r("Arrecadado no vencimento", "R$", "dentro", n0), r("Arrecadado por Recuperação", "R$", "recup", n0),
      r("Dias Úteis", "Qtde", "du", n0), r("Arrecadação / D.U.", "R$", (x) => (x.du ? x.arr / x.du : 0), n0),
      r("Economias Pagantes / D.U.", "Qtde", (x) => (x.du ? x.eco / x.du : 0), n0),
    ];
  }
  function slide6(D) {
    const ls = linhasTabela(D), nc = 1 + D.n;
    const wDados = Math.floor((963 - 179 - 46 - 74) / nc);
    const fs = wDados >= 64 ? "" : wDados >= 56 ? "fc-peq" : "fc-mini";
    let t = `<table class="fc-tab ${fs}"><colgroup><col style="width:179px"><col style="width:46px">${`<col style="width:${wDados}px">`.repeat(nc)}<col></colgroup>`;
    t += `<tr><th>INDICADOR</th><th>UN.</th><th class="aa">${D.cAA}</th>${D.serie.map((_, i) => `<th>${curto(D.meses[i])}</th>`).join("")}<th>Δ YoY</th></tr>`;
    for (const l of ls) {
      const yoy = l.cls === "neg" ? vr(Math.abs(l.vals[nc - 1]), Math.abs(l.vals[0])) : vr(l.vals[nc - 1], l.vals[0]);
      const corY = l.cls === "neg" ? corV(yoy == null ? null : -yoy) : corV(yoy);
      t += `<tr><td class="rot">${l.rot}</td><td class="un">${l.un}</td>` +
        l.vals.map((v, i) => `<td class="${i === 0 ? "aa" : i === nc - 1 ? "cur" : ""}${l.cls === "neg" && v < 0 ? " vneg" : ""}">${l.fmt(v)}</td>`).join("") +
        `<td class="yoy">${yoy == null ? "—" : `<span style="color:${corY}">${yoy >= 0 ? "▲" : "▼"}</span> ${sinal(yoy)}`}</td></tr>`;
    }
    t += "</table>";
    const c = D.cur, a = D.ant;
    const vFat = vr(c.fat, a.fat), vEco = vr(c.eco, a.eco), vVenc = vr(c.venc, a.venc), vRec = vr(c.recup, a.recup);
    const cons = [
      `Arrecadação de ${mi(c.arr)}, ${sinal(D.vAnt)} ante ${D.mesAnt} e ${D.rank === 1 ? "a maior" : `a ${D.rank}ª maior`} do ano.`,
      D.recRecorde ? `Recuperação de débitos atinge ${mi(c.recup)}, o maior valor da série.` : `Recuperação de débitos de ${mi(c.recup)} (${sinal(vRec)} vs ${D.cAnt}).`,
      D.cobertura != null ? `Arrecadação equivale a ${pctS(D.cobertura)} dos vencimentos do mês${D.cobMax ? " — melhor índice da série" : ""}.` : null,
      `Vencimentos ${vVenc != null && vVenc < 0 ? "recuam" : "sobem"} a ${mi(c.venc)}${D.vencMin ? ", o menor patamar do período" : D.vencMax ? ", o maior patamar do período" : ""}.`,
      `Faturas pagas somam ${int(c.fat)} e economias pagantes ${int(c.eco)}, ${vFat >= 0 && vEco >= 0 ? "acima" : vFat < 0 && vEco < 0 ? "abaixo" : "em linha com"}${vFat >= 0 && vEco >= 0 ? " de" : vFat < 0 && vEco < 0 ? " de" : ""} ${D.mesAnt}.`,
      `Ticket por economia em R$ ${nf(D.ticketEco, 1)} e por fatura em R$ ${nf(D.ticketFat, 1)}.`,
      c.desc < 0 ? `Descontos ${vr(-c.desc, -a.desc) >= 0 ? "sobem" : "recuam"} a ${mi(-c.desc)}${D.descRecorde ? ", o maior patamar do ano — ponto de atenção" : ""}.` : null,
    ].filter(Boolean);
    let h = cab("REALIZADO MENSAL", `Tabela comparativa — ${cap(curto(D.ymAA))} e Jan a ${cap(MESES_C[D.n - 1])}/${D.ano}`, "s6tit");
    h += `<div class="fc-a" data-pp="table" style="${st(12, 138, 963, 526)}">${t}</div>`;
    h += box(990, 140, 275, 523, "fc-painel") + txt(1012, 160, 235, 46, "fc-pkick", `<p>CONSIDERAÇÕES — ${D.mes.toUpperCase()}</p>`) +
      txt(1012, 212, 235, 440, "fc-cons", ul(cons), "s6cons");
    return h + rodape(D);
  }

  function slide7(D) {
    const N = D.vsRF.length, m = D.mst;
    const ac = D.gapAc >= 0;
    let tit;
    if (m && !m.est && m.v >= 0) tit = `${D.Mes} supera o ${m.rf} e ${ac ? "reforça o acumulado do ano" : "reduz a distância no acumulado do ano"}`;
    else if (m && !m.est) tit = `${D.Mes} fica abaixo do ${m.rf}; acumulado ${ac ? "segue acima" : "abaixo"} do orçamento`;
    else if (m) tit = `${D.Mes}: arrecadação de ${mi(D.cur.arr)}; acumulado ${ac ? "acima" : "abaixo"} do ${m.rf}`;
    else tit = `${D.Mes}: arrecadação de ${mi(D.cur.arr)}`;
    const c = D.cur, a = D.ant;
    const vFat = vr(c.fat, a.fat), vEco = vr(c.eco, a.eco), vRec = vr(c.recup, a.recup);
    const cards = [
      ["01", "Desempenho vs orçamentos", [
        `${mi(c.arr)}${m ? `: ${sinal(m.v)} ${m.nome} (master)` : ""}${D.citas.length ? `; citação: ${D.citas.map((x) => `${sinal(x.v)} ${x.rf}`).join(", ")}` : ""}`,
        `${sinal(D.vAnt)} ante ${D.mesAnt}, com acumulado ${acimaAbaixo(D.gapAcPct)} do ${D.rfAnual}`]],
      ["02", "Qualidade da arrecadação", [
        `${pctS(D.share[0])} pago no vencimento — ${mi(c.dentro)}`,
        `Recuperação de débitos${D.recRecorde ? " recorde" : ""}: ${mi(c.recup)} (${sinal(vRec)} vs ${D.cAnt})`]],
      ["03", "Volume e dias úteis", [
        `${c.du} dias úteis, com ${mi(D.arrDU)} arrecadados por dia útil`,
        `${int(c.fat)} faturas e ${int(c.eco)} economias pagas, ${vFat >= 0 && vEco >= 0 ? "acima de" : vFat < 0 && vEco < 0 ? "abaixo de" : "em linha com"} ${D.mesAnt}`]],
      ["04", "Pontos a monitorar", D.atencao],
    ];
    let h = box(0, 0, 17, H, "fc-tealbg") + txt(77, 67, 1056, 34, "fc-kick", "<p>CONCLUSÃO</p>") +
      txt(77, 101, 1133, 92, "fc-h1 c", `<p>${tit}</p>`, "s7tit");
    cards.forEach((cd, i) => {
      const x = i % 2 ? 667 : 77, y = i < 2 ? 206 : 401;
      h += box(x, y, 562, 168, "fc-painel") + txt(x + 27, y + 22, 106, 67, "fc-num", `<p>${cd[0]}</p>`) +
        txt(x + 129, y + 23, 408, 38, "fc-cct", `<p>${cd[1]}</p>`) + txt(x + 129, y + 64, 408, 96, "fc-ccl", ul(cd[2]), "s7c" + i);
    });
    return h + rodape(D, true);
  }

  // ---------- gráficos (tela: Chart.js · PPT: gráficos nativos) ----------
  const ROT = new WeakMap();
  const pluginRot = {
    id: "fcRot",
    afterDatasetsDraw(ch) {
      const spec = ROT.get(ch.canvas); if (!spec) return;
      const g = ch.ctx;
      ch.data.datasets.forEach((ds, i) => {
        const r = spec[i]; if (!r) return;
        ch.getDatasetMeta(i).data.forEach((el, j) => {
          const v = ds.data[j]; if (v == null) return;
          const t = r.fmt(v, j); if (!t) return;
          g.save(); g.font = r.font || "700 11px Calibri, Arial"; g.textBaseline = "middle";
          if (r.tipo === "caixa") {
            const w = g.measureText(t).width + 8, hh = 17, x = el.x - w / 2, y = el.y - 22 - hh / 2;
            g.fillStyle = r.bg; g.fillRect(x, y, w, hh); g.fillStyle = "#fff"; g.textAlign = "center"; g.fillText(t, el.x, y + hh / 2 + 0.5);
          } else if (r.tipo === "base90") {
            const bt = Math.min(el.base, ch.chartArea.bottom); g.translate(el.x, bt - 6); g.rotate(-Math.PI / 2); g.fillStyle = r.cor || "#fff"; g.textAlign = "left"; g.fillText(t, 0, 0);
          } else if (r.tipo === "base") {
            g.fillStyle = r.cor || "#fff"; g.textAlign = "center"; g.fillText(t, el.x, Math.min(el.base, ch.chartArea.bottom) - 9);
          } else if (r.tipo === "arco") {
            const p = el.tooltipPosition(); g.fillStyle = "#fff"; g.textAlign = "center"; g.fillText(t, p.x, p.y);
          }
          g.restore();
        });
      });
    },
  };
  const eixoX = { grid: { display: false }, border: { color: "#9AA5B1" }, ticks: { color: "#64748B", font: { size: 12, family: "Calibri, Arial" } } };
  const legenda = { display: true, position: "bottom", labels: { color: "#17324A", font: { size: 12, family: "Calibri, Arial" }, boxWidth: 26, boxHeight: 9, sort: (a, b) => a.datasetIndex - b.datasetIndex } };

  function specs(D) {
    const lab = D.meses.map(curto);
    const real = D.serie.map((x) => x.arr);
    const todos = real.concat(...D.rfs.map((rf) => D.orc[rf].filter((v) => v != null)));
    const minY = Math.max(0, Math.floor((Math.min(...todos) * 0.9) / 2e6) * 2e6);
    const m12 = MESES_C.slice();
    const volMin = (vals) => Math.max(0, Math.floor((Math.min(...vals) * 0.8) / 10000) * 10000);
    return {
      orc: {
        tipo: "orc", labels: lab, minY,
        barras: D.rfs.map((rf, i) => ({ nome: `Orçamento ${rf}${rf === D.rfAnual ? " (master)" : ""}`, cor: COR_RF[i], vals: D.orc[rf] })),
        linhas: [{ nome: "Realizado", cor: C.azul, vals: real }],
      },
      acum: {
        tipo: "acum", labels: m12,
        barras: [{ nome: `Orçamento ${D.rfAnual} acumulado${D.estrela.length ? "*" : ""}`, cor: "#C5D3E0", vals: D.acumOrc }],
        linhas: [{ nome: "Realizado acumulado", cor: C.azul, vals: m12.map((_, i) => (i < D.n ? D.acumReal[i] : null)) }]
          .concat(D.n < 12 ? [{ nome: "Projeção realizado", cor: "#6FA8DC", tracejado: true, vals: D.proj.map((v, i) => (i >= D.n - 1 ? v : null)) }] : []),
      },
      eco: { tipo: "vol", labels: lab, minY: volMin(D.serie.map((x) => x.eco)), barras: [{ nome: "Economias pagantes", cor: C.azul, vals: D.serie.map((x) => x.eco) }] },
      fat: { tipo: "vol", labels: lab, minY: volMin(D.serie.map((x) => x.fat)), barras: [{ nome: "Faturas pagas", cor: C.teal, vals: D.serie.map((x) => x.fat) }] },
      rosca: { tipo: "rosca", labels: ["Dentro do vencimento", "Recuperação de débitos", "Antecipação"], cores: [C.azul, C.lar, C.teal], vals: [D.cur.dentro, D.cur.recup, D.cur.ant] },
    };
  }

  function desenharChart(div, s) {
    const cv = div.querySelector("canvas"); const w = div.offsetWidth, h = div.offsetHeight;
    cv.style.width = w + "px"; cv.style.height = h + "px";
    const base = { responsive: false, maintainAspectRatio: false, animation: false, devicePixelRatio: 3, events: [], plugins: { legend: legenda, tooltip: { enabled: false } } };
    let cfg;
    const fMi = (v) => nf(v / 1e6, 1) + " mi";
    if (s.tipo === "orc" || s.tipo === "acum") {
      const ds = s.barras.map((b) => ({ type: "bar", label: b.nome, data: b.vals, backgroundColor: b.cor, order: 2, categoryPercentage: s.tipo === "orc" ? 0.84 : 0.55, barPercentage: s.tipo === "orc" ? 0.92 : 1, borderRadius: 0 }))
        .concat(s.linhas.map((l) => ({ type: "line", label: l.nome, data: l.vals, borderColor: l.cor, backgroundColor: l.cor, borderWidth: 3.5, borderDash: l.tracejado ? [9, 6] : [],
          pointRadius: s.tipo === "acum" ? 4.5 : 0, pointBackgroundColor: l.cor, order: 1, spanGaps: false, tension: 0 })));
      const rot = s.tipo === "orc"
        ? s.barras.map(() => ({ tipo: "base90", fmt: fMi, font: "11px Calibri, Arial" })).concat(s.linhas.map((l) => ({ tipo: "caixa", bg: l.cor, fmt: fMi, font: "700 12px Calibri, Arial" })))
        : [{ tipo: "base", cor: "#17324A", fmt: (v) => nf(v / 1e6, 1), font: "700 11px Calibri, Arial" }].concat(s.linhas.map((l, i) => ({ tipo: "caixa", bg: l.cor, font: "700 11px Calibri, Arial",
          fmt: (v, j) => (i === 1 && j === s.linhas[0].vals.filter((x) => x != null).length - 1 ? "" : fMi(v)) })));
      ROT.set(cv, rot);
      cfg = { data: { labels: s.labels, datasets: ds }, options: Object.assign(base, {
        layout: { padding: { top: 26, right: 8 } },
        scales: { x: eixoX, y: s.tipo === "orc"
          ? { min: s.minY, grid: { color: "#E5E9EE" }, border: { display: false }, ticks: { color: "#64748B", font: { size: 11, family: "Calibri, Arial" }, callback: (v) => nf(v / 1e6, 0) + "mi" } }
          : { display: false, min: 0 } } }) };
    } else if (s.tipo === "vol") {
      ROT.set(cv, [{ tipo: "base", fmt: (v) => nf(v / 1000, 0) + " mil", font: "11px Calibri, Arial" }]);
      cfg = { type: "bar", data: { labels: s.labels, datasets: [{ data: s.barras[0].vals, backgroundColor: s.barras[0].cor, categoryPercentage: 0.88, barPercentage: 1 }] },
        options: Object.assign(base, { plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: eixoX, y: { display: false, min: s.minY } } }) };
    } else {
      const tot = s.vals.reduce((a, b) => a + b, 0) || 1;
      ROT.set(cv, [{ tipo: "arco", fmt: (v) => (v / tot >= 0.04 ? nf((v / tot) * 100, 0) + "%" : ""), font: "700 13px Calibri, Arial" }]);
      cfg = { type: "doughnut", data: { labels: s.labels, datasets: [{ data: s.vals, backgroundColor: s.cores, borderWidth: 0 }] },
        options: Object.assign(base, { cutout: "50%", plugins: { legend: { display: false }, tooltip: { enabled: false } }, layout: { padding: 10 } }) };
    }
    cfg.plugins = [pluginRot];
    const antigo = raiz.Chart.getChart(cv); if (antigo) antigo.destroy();
    return new raiz.Chart(cv, cfg);
  }

  // ---------- render ----------
  let ULTIMO = null;
  // Reduz a fonte de uma caixa de texto até o conteúdo caber na altura dela (até 70% do tamanho original).
  function caber(el) {
    const todos = [el, ...el.querySelectorAll("*")];
    todos.forEach((x) => { x.style.fontSize = ""; });
    if (!el.clientHeight || el.scrollHeight <= el.clientHeight + 1) return;
    const base = todos.map((x) => parseFloat(getComputedStyle(x).fontSize));
    for (let f = 0.95; f >= 0.7; f -= 0.05) {
      todos.forEach((x, i) => { x.style.fontSize = (base[i] * f).toFixed(2) + "px"; });
      if (el.scrollHeight <= el.clientHeight + 1) break;
    }
  }

  function render(alvo, ctx) {
    const D = calcular(ctx);
    CHAVE = `${ctx.f.sup}|${ctx.ym}|${ctx.f.reaj ? 1 : 0}|${D.rfAnual}|`;
    const S = specs(D);
    const slides = [slide1(D), slide2(D), slide3(D), slide4(D), slide5(D), slide6(D), slide7(D)];
    const pil = (lista, atual, k) => lista.map((v) => `<button data-k="${k}" data-v="${esc(v)}" class="${v === atual ? "ativo" : ""}">${esc(v)}</button>`).join("");
    alvo.innerHTML = `
      <div class="fc-barra no-print">
        <div class="fc-grp sup-local" role="group" aria-label="Diretoria"><span>Diretoria</span><div class="fc-pil">${pil(ctx.sups, ctx.f.sup, "sup")}</div></div>
        <label class="fc-grp"><span>Mês de fechamento</span><select id="fcMes">${ctx.meses.map((m) => `<option value="${m}"${m === ctx.ym ? " selected" : ""}>${cap(nomeMes(m))}/${m.slice(0, 4)}</option>`).join("")}</select></label>
        <div class="fc-grp"><span>RF master</span><div class="fc-pil">${pil(D.rfsSel, D.rfAnual, "rf")}</div></div>
        <div class="fc-grp destaque"><span>Eq.: Reajustes</span><div class="fc-pil">${pil(["SIM", "NÃO"], ctx.f.reaj ? "SIM" : "NÃO", "reaj")}</div></div>
        <span class="fc-dica">✎ Clique num texto para ajustar antes de gerar (o ajuste não fica salvo).</span>
        <span class="fc-acoes"><button class="btn-op op-btn-sec" id="fcRest">↺ Textos originais</button>
        <button class="btn-op" id="fcPdf">🖨 Imprimir / PDF</button><button class="btn-op" id="fcPpt">⬇ Baixar PPT</button></span>
        <span class="fc-msg" id="fcMsg"></span>
      </div>
      <div class="fc-slides">${slides.map((h, i) => `<div class="fc-slot"><div class="fc-slide${i === 6 ? " fc-escuro" : ""}" data-n="${i + 1}">${h}</div></div>`).join("")}</div>`;
    escalar(alvo);
    alvo.querySelectorAll("[data-pp='chart']").forEach((d) => {
      const ch = desenharChart(d, S[d.dataset.ch]);
      if (d.dataset.ch === "orc") posicionarDestaque(alvo, d, ch, D);
    });
    // edição dos textos
    alvo.querySelectorAll("[data-ed]").forEach((el) => {
      el.contentEditable = "true"; el.spellcheck = false;
      el.addEventListener("input", () => { EDS[CHAVE + el.dataset.ed] = el.innerHTML; });
      el.addEventListener("blur", () => { caber(el); EDS[CHAVE + el.dataset.ed] = el.innerHTML; });
      caber(el);
    });
    alvo.querySelector(".fc-barra").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-k]");
      if (b) ctx.aoMudar(b.dataset.k, b.dataset.k === "reaj" ? b.dataset.v === "SIM" : b.dataset.v);
    });
    alvo.querySelector("#fcMes").addEventListener("change", (e) => ctx.aoMudar("ym", e.target.value));
    alvo.querySelector("#fcRest").addEventListener("click", () => { for (const k of Object.keys(EDS)) if (k.startsWith(CHAVE)) delete EDS[k]; render(alvo, ctx); });
    alvo.querySelector("#fcPdf").addEventListener("click", () => raiz.print());
    alvo.querySelector("#fcPpt").addEventListener("click", async (e) => {
      const b = e.currentTarget, msg = alvo.querySelector("#fcMsg");
      b.disabled = true; msg.textContent = "Gerando o PPT…";
      try { await gerarPptx(alvo, D); msg.textContent = ""; } catch (err) { msg.textContent = "⚠ " + (err && err.message || err); }
      b.disabled = false;
    });
    ULTIMO = alvo;
  }
  function posicionarDestaque(alvo, div, ch, D) {
    const hl = div.parentElement.querySelector("#fcHl"); if (!hl || !ch.scales.x) return;
    const n = ch.data.labels.length, x = ch.scales.x, larg = x.width / n, cx = x.getPixelForValue(D.n - 1);
    const left = div.offsetLeft + cx - larg / 2 - 2, top = div.offsetTop + ch.chartArea.top - 22;
    hl.style.cssText = st(Math.round(left), Math.round(top), Math.round(larg + 4), Math.round(x.bottom - ch.chartArea.top + 28));
  }
  function escalar(alvo) {
    const slots = alvo.querySelectorAll(".fc-slot"); if (!slots.length) return;
    const k = slots[0].clientWidth / W;
    slots.forEach((s) => { s.style.height = Math.round(H * k) + "px"; s.firstElementChild.style.transform = `scale(${k})`; });
  }
  raiz.addEventListener("resize", () => { if (ULTIMO && ULTIMO.offsetParent) escalar(ULTIMO); });

  // ---------- PPTX ----------
  function carregarScript(url) {
    return new Promise((ok, erro) => {
      const s = document.createElement("script"); s.src = url;
      s.onload = () => { s.remove(); ok(); }; s.onerror = () => { s.remove(); erro(new Error("falha ao carregar " + url)); };
      document.head.appendChild(s);
    });
  }
  async function carregarPptx() {
    if (raiz.PptxGenJS) return raiz.PptxGenJS;
    const urls = [];
    try { if (/^https?:/.test(location.protocol)) urls.push(new URL("assets/vendor/pptxgen.bundle.js", document.baseURI).href); } catch (_) {}
    urls.push("https://fbandeirarodrigues-cmd.github.io/DRE_ARREC/assets/vendor/pptxgen.bundle.js");
    for (const u of urls) { try { await carregarScript(u); if (raiz.PptxGenJS) return raiz.PptxGenJS; } catch (_) {} }
    throw new Error("não consegui carregar o gerador de PPT (verifique a internet).");
  }
  const px2pt = (px) => Math.round(px * 0.75 * 10) / 10;
  function cor(c) {
    const m = /rgba?\(([^)]+)\)/.exec(c || ""); if (!m) return { hex: "FFFFFF", a: 0 };
    const p = m[1].split(",").map((x) => parseFloat(x));
    return { hex: p.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase(), a: p.length > 3 ? p[3] : 1 };
  }
  function fonte(cs) {
    const o = { fontFace: cs.fontFamily.split(",")[0].replace(/["']/g, "").trim(), fontSize: px2pt(parseFloat(cs.fontSize)),
      bold: +cs.fontWeight >= 600, italic: cs.fontStyle === "italic", color: cor(cs.color).hex };
    const ls = parseFloat(cs.letterSpacing); if (ls) o.charSpacing = px2pt(ls);
    return o;
  }
  function runs(el) {
    const blocos = el.querySelectorAll(":scope > p, :scope > ul > li");
    const paras = blocos.length ? [...blocos] : [el];
    const out = [];
    paras.forEach((p, i) => {
      const csP = getComputedStyle(p), rs = [];
      const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let nd;
      while ((nd = tw.nextNode())) {
        if (nd.nodeType === 1) { if (nd.tagName === "BR" && rs.length) rs[rs.length - 1].options.breakLine = true; continue; }
        const t = nd.nodeValue.replace(/\s+/g, " "); if (!t) continue;
        rs.push({ text: t, options: fonte(getComputedStyle(nd.parentElement)) });
      }
      if (!rs.length) rs.push({ text: " ", options: fonte(csP) });
      rs[0].text = rs[0].text.replace(/^\s+/, ""); rs[rs.length - 1].text = rs[rs.length - 1].text.replace(/\s+$/, "");
      const al = csP.textAlign; const mb = parseFloat(csP.marginBottom) || 0;
      // propriedades do parágrafo vão em todos os trechos (o PptxGenJS pode abrir parágrafo novo em qualquer um)
      const par = { align: al === "center" ? "center" : al === "right" || al === "end" ? "right" : "left" };
      if (p.tagName === "LI") Object.assign(par, { bullet: { indent: 14 }, indentLevel: 0 });
      if (mb) par.paraSpaceAfter = px2pt(mb);
      rs.forEach((r) => Object.assign(r.options, par));
      if (i < paras.length - 1) rs[rs.length - 1].options.breakLine = true;
      out.push(...rs);
    });
    return out;
  }
  async function gerarPptx(alvo, D) {
    const Pptx = await carregarPptx();
    const pptx = new Pptx();
    pptx.layout = "LAYOUT_WIDE";
    pptx.title = `Fechamento de Arrecadação ${D.supNome} ${D.Mes}/${D.ano}`;
    const S = specs(D);
    for (const sl of alvo.querySelectorAll(".fc-slide")) {
      const s = pptx.addSlide();
      s.background = { color: cor(getComputedStyle(sl).backgroundColor).hex };
      const R0 = sl.getBoundingClientRect(), k = R0.width / W;
      const pos = (el) => { const r = el.getBoundingClientRect(); return { x: (r.left - R0.left) / k / 96, y: (r.top - R0.top) / k / 96, w: r.width / k / 96, h: r.height / k / 96 }; };
      for (const el of sl.querySelectorAll("[data-pp]")) {
        const t = el.dataset.pp, p = pos(el), cs = getComputedStyle(el);
        if (t === "box") {
          const bg = cor(cs.backgroundColor), bd = cor(cs.borderTopColor), bw = parseFloat(cs.borderTopWidth) || 0, rad = parseFloat(cs.borderTopLeftRadius) || 0;
          const o = Object.assign({}, p, { fill: bg.a ? { color: bg.hex, transparency: Math.round((1 - bg.a) * 100) } : { type: "none" },
            line: bw ? { color: bd.hex, width: px2pt(bw) } : { type: "none" } });
          if (rad) o.rectRadius = Math.min(rad / 96, Math.min(p.w, p.h) / 2);
          if (cs.boxShadow && cs.boxShadow !== "none") o.shadow = { type: "outer", blur: 6, offset: 3, angle: 45, color: "000000", opacity: 0.25 };
          s.addShape(rad ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, o);
        } else if (t === "txt") {
          const va = el.classList.contains("vm") ? "middle" : "top";
          s.addText(runs(el), Object.assign({}, p, { margin: 0, valign: va, fit: "none", wrap: true, paraSpaceBefore: 0 }));
        } else if (t === "img") {
          s.addImage(Object.assign({ data: LOGO }, p));
        } else if (t === "chart") {
          chartPptx(pptx, s, S[el.dataset.ch], p);
        } else if (t === "table") {
          tabelaPptx(s, el, p, k);
        }
      }
    }
    await pptx.writeFile({ fileName: `${D.ym.slice(2, 4)}.${D.ym.slice(5, 7)} - Fechamento Arrecadacao ${D.sup === "LESTE" ? "SLE" : D.sup === "INTERIOR" ? "SLI" : D.sup}${D.reaj ? "" : " (sem reajuste)"}.pptx` });
  }
  function chartPptx(pptx, s, sp, p) {
    const base = { x: p.x, y: p.y, w: p.w, h: p.h, catAxisLabelColor: "64748B", catAxisLabelFontSize: 10, catAxisLabelFontFace: "Calibri",
      valAxisLabelColor: "64748B", valAxisLabelFontSize: 9, catAxisLineShow: true, catAxisLineColor: "9AA5B1",
      legendFontSize: 10, legendFontFace: "Calibri", legendColor: "17324A", dataLabelFontFace: "Calibri" };
    const nul = (v) => (v == null ? null : Math.round(v));
    if (sp.tipo === "orc" || sp.tipo === "acum") {
      const ehOrc = sp.tipo === "orc";
      const tipos = [{
        type: pptx.ChartType.bar,
        data: sp.barras.map((b) => ({ name: b.nome, labels: sp.labels, values: b.vals.map(nul) })),
        options: { barDir: "col", barGrouping: "clustered", barGapWidthPct: ehOrc ? 30 : 80, chartColors: sp.barras.map((b) => b.cor.slice(1)),
          showValue: true, dataLabelPosition: "inBase", dataLabelColor: ehOrc ? "FFFFFF" : "17324A", dataLabelFontSize: ehOrc ? 7 : 8, dataLabelFontBold: !ehOrc,
          dataLabelFormatCode: '0.0,,' },
      }];
      for (const l of sp.linhas) tipos.push({
        type: pptx.ChartType.line,
        data: [{ name: l.nome, labels: sp.labels, values: l.vals.map(nul) }],
        options: { chartColors: [l.cor.slice(1)], lineSize: 3, lineDataSymbol: ehOrc ? "none" : "circle", lineDataSymbolSize: 7, lineDash: l.tracejado ? "dash" : "solid",
          showValue: true, dataLabelPosition: "t", dataLabelColor: l.cor.slice(1), dataLabelFontSize: 9, dataLabelFontBold: true, dataLabelFormatCode: '0.0,," mi"' },
      });
      s.addChart(tipos, Object.assign(base, { showLegend: true, legendPos: "b", valAxisMinVal: ehOrc ? sp.minY : 0, valAxisHidden: !ehOrc,
        valAxisLabelFormatCode: '0,,"mi"', valGridLine: ehOrc ? { color: "E5E9EE", size: 0.75 } : { style: "none" }, catGridLine: { style: "none" }, displayBlanksAs: "gap" }));
    } else if (sp.tipo === "vol") {
      s.addChart(pptx.ChartType.bar, [{ name: sp.barras[0].nome, labels: sp.labels, values: sp.barras[0].vals.map(nul) }], Object.assign(base, {
        barDir: "col", barGapWidthPct: 14, chartColors: [sp.barras[0].cor.slice(1)], valAxisHidden: true, valAxisMinVal: sp.minY,
        valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: false,
        showValue: true, dataLabelPosition: "inBase", dataLabelColor: "FFFFFF", dataLabelFontSize: 8, dataLabelFormatCode: '0," mil"' }));
    } else {
      s.addChart(pptx.ChartType.doughnut, [{ name: "Composição", labels: sp.labels, values: sp.vals.map(nul) }], Object.assign(base, {
        holeSize: 50, chartColors: sp.cores.map((c) => c.slice(1)), showLegend: false, showPercent: true, showValue: false,
        dataLabelColor: "FFFFFF", dataLabelFontSize: 10, dataLabelFontBold: true, dataBorder: { pt: 0, color: "FFFFFF" } }));
    }
  }
  function tabelaPptx(s, el, p, k) {
    const tab = el.querySelector("table"), linhas = [];
    const colW = [...tab.rows[0].cells].map((c) => c.getBoundingClientRect().width / k / 96);
    const rowH = [...tab.rows].map((r) => r.getBoundingClientRect().height / k / 96);
    for (const tr of tab.rows) {
      linhas.push([...tr.cells].map((td) => {
        const cs = getComputedStyle(td), bg = cor(cs.backgroundColor), f = fonte(cs);
        const al = cs.textAlign;
        const partes = [];
        td.childNodes.forEach((nd) => {
          const t = nd.textContent; if (!t) return;
          partes.push({ text: t, options: nd.nodeType === 1 ? fonte(getComputedStyle(nd)) : f });
        });
        return { text: partes.length > 1 ? partes : td.textContent, options: Object.assign({}, f, {
          fill: bg.a ? { color: bg.hex } : undefined, align: al === "center" ? "center" : al === "left" || al === "start" ? "left" : "right", valign: "middle",
          margin: [0, 0.04, 0, 0.04] }) }; // polegadas (o PptxGenJS lê em polegadas quando o 1º valor é < 1)
      }));
    }
    s.addTable(linhas, { x: p.x, y: p.y, w: p.w, colW, rowH, autoPage: false, border: { type: "solid", pt: 0.75, color: "FFFFFF" } });
  }

  raiz.Fechamento = { render, calcular, specs };
})(typeof window !== "undefined" ? window : globalThis);
