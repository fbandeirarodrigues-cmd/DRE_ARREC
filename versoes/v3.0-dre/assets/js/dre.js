/*
 * dre.js
 * Abas "DRE" e "DRE mês a mês" a partir dos CSVs exportados do BI (pasta "DRE - BI"):
 *   DRE_LESTE_MM.AA.csv e DRE_INTERIOR_MM.AA.csv
 *   colunas: Mês/Ano, Indicadores, REVISAO, Orçado, Realizado, ▲ %   (a coluna ▲ % é ignorada: o painel recalcula)
 *
 * Regras:
 *  - Volume médio e tarifa média são recalculados a partir dos componentes (o CSV traz o realizado arredondado).
 *  - Acumulado: somas para R$ e volumes; economias = média do período; volume médio e tarifa = razão dos acumulados.
 *  - Mês sem orçado no RF escolhido: o acumulado usa o realizado no lugar (mesma convenção das abas Caixa e Arrecadação).
 *  - Desvio favorável = realizado − orçado ≥ 0 (vale também para Cancelamentos, que são negativos).
 */
(function (raiz) {
  "use strict";

  const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const rotuloMes = (ym) => MESES[+ym.slice(5, 7) - 1] + "/" + ym.slice(0, 4);
  const ordemRF = (rf) => { const m = /RF(\d)T(\d\d)/.exec(rf); return m ? +m[2] * 10 + +m[1] : 0; };
  const semAcento = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

  // Estrutura da DRE. t = tipo (rs, vol, eco, vmed, tar); n = nível (total, linha, driver); calc = [numerador, denominador]
  const ESTRUTURA = [
    { g: "Receita bruta" },
    { k: "Faturamento Bruto", t: "rs", n: "total" },
    { g: "Faturamento direto" },
    { k: "Faturamento Direto", t: "rs", n: "total" },
    { k: "Diretas Água", t: "rs" },
    { k: "Volume - Água", t: "vol", n: "driver" },
    { k: "Economias - Água", t: "eco", n: "driver" },
    { k: "Volume Médio - Água", t: "vmed", n: "driver", calc: ["Volume - Água", "Economias - Água"] },
    { k: "Tarifa Média - Água", t: "tar", n: "driver", calc: ["Diretas Água", "Volume - Água"] },
    { k: "Diretas - Esgoto", t: "rs", rot: "Diretas Esgoto" },
    { k: "Volume - Esgoto", t: "vol", n: "driver" },
    { k: "Economias - Esgoto", t: "eco", n: "driver" },
    { k: "Volume Médio - Esgoto", t: "vmed", n: "driver", calc: ["Volume - Esgoto", "Economias - Esgoto"] },
    { k: "Tarifa Média - Esgoto", t: "tar", n: "driver", calc: ["Diretas - Esgoto", "Volume - Esgoto"] },
    { g: "Faturamento indireto" },
    { k: "Faturamento Indireto", t: "rs", n: "total" },
    { k: "Indiretas Água", t: "rs" },
    { k: "Indiretas Esgoto", t: "rs" },
    { g: "Deduções" },
    { k: "Cancelamentos", t: "rs" },
    { g: "Receita líquida" },
    { k: "Faturamento Líquido", t: "rs", n: "total" },
    { g: "Cut-off" },
    { k: "Cut-Off", t: "rs" },
  ];
  // Indicadores dos botões da aba "DRE mês a mês" (financeiros)
  const INDICADORES_MES = ["Faturamento Bruto", "Faturamento Direto", "Diretas Água", "Diretas - Esgoto", "Faturamento Indireto",
    "Indiretas Água", "Indiretas Esgoto", "Cancelamentos", "Faturamento Líquido", "Cut-Off"];
  const DEF = Object.fromEntries(ESTRUTURA.filter((x) => x.k).map((x) => [semAcento(x.k), x]));
  // Nomes do CSV que diferem da estrutura (ex.: erro de digitação "Voluma Médio")
  const ALIAS = { "VOLUMA MEDIO - AGUA": "VOLUME MEDIO - AGUA" };

  // ---------- leitura do CSV ----------
  function linhasCsv(texto) {
    const out = [];
    for (const bruta of texto.replace(/^﻿/, "").split(/\r?\n/)) {
      if (!bruta.trim()) continue;
      const cel = []; let atual = "", aspas = false;
      for (let i = 0; i < bruta.length; i++) {
        const ch = bruta[i];
        if (ch === '"') { if (aspas && bruta[i + 1] === '"') { atual += '"'; i++; } else aspas = !aspas; }
        else if (ch === "," && !aspas) { cel.push(atual); atual = ""; }
        else atual += ch;
      }
      cel.push(atual);
      out.push(cel.map((c) => c.trim()));
    }
    return out;
  }
  // "14316858,37" | "1.611.562" | "-579032" | "--" | "" → número ou null
  function numero(s) {
    if (s == null) return null;
    s = String(s).trim();
    if (!s || s === "--" || s === "-") return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const v = Number(s);
    return isFinite(v) ? v : null;
  }

  // fontes: { LESTE: textoCsv, INTERIOR: textoCsv }
  function criar(fontes, meta) {
    const real = {}, orc = {}; // real[sup][ym][IND], orc[sup][rf][ym][IND]
    for (const [sup, texto] of Object.entries(fontes)) {
      const L = linhasCsv(texto);
      const cab = L.shift().map(semAcento);
      const iMes = cab.findIndex((c) => c.startsWith("MES")), iInd = cab.indexOf("INDICADORES"),
        iRf = cab.indexOf("REVISAO"), iO = cab.indexOf("ORCADO"), iR = cab.indexOf("REALIZADO");
      if ([iMes, iInd, iRf, iO, iR].some((i) => i < 0)) throw new Error(`O arquivo da DRE de ${sup} não tem as colunas esperadas (Mês/Ano, Indicadores, REVISAO, Orçado, Realizado).`);
      real[sup] = {}; orc[sup] = {};
      for (const c of L) {
        const m = /^(\d{1,2})\/(\d{4})$/.exec(c[iMes] || "");
        if (!m) continue;
        const ym = m[2] + "-" + m[1].padStart(2, "0");
        let ind = semAcento(c[iInd] || ""); ind = ALIAS[ind] || ind;
        const rf = (c[iRf] || "").toUpperCase();
        const r = numero(c[iR]), o = numero(c[iO]);
        (real[sup][ym] = real[sup][ym] || {})[ind] = r;
        if (rf) (((orc[sup][rf] = orc[sup][rf] || {})[ym] = orc[sup][rf][ym] || {}))[ind] = o;
      }
    }

    const diretorias = () => Object.keys(real);
    const meses = (sup) => Object.keys(real[sup] || {}).sort();
    const ultimoMes = (sup) => { const m = meses(sup); return m[m.length - 1]; };
    // RFs com algum orçado; padrão = o que tem mais meses orçados (empate: o mais recente)
    function rfs(sup) {
      const lista = Object.keys(orc[sup] || {}).map((rf) => ({
        rf, n: Object.values(orc[sup][rf]).filter((v) => v[semAcento("Faturamento Bruto")] != null).length,
      })).filter((x) => x.n > 0);
      return lista.sort((a, b) => ordemRF(b.rf) - ordemRF(a.rf));
    }
    function rfPadrao(sup) {
      const l = rfs(sup).slice().sort((a, b) => b.n - a.n || ordemRF(b.rf) - ordemRF(a.rf));
      return l[0] ? l[0].rf : null;
    }

    const bruto = (tab, ym, k) => { const v = tab && tab[ym]; return v ? v[semAcento(k)] : null; };

    // Valor de um mês: {o, r, semOrc}
    function mes(sup, rf, k, ym) {
      const d = DEF[semAcento(k)], R = real[sup], O = (orc[sup] || {})[rf];
      if (d.calc) {
        const [a, b] = d.calc;
        const ra = bruto(R, ym, a), rb = bruto(R, ym, b), oa = bruto(O, ym, a), ob = bruto(O, ym, b);
        return { r: ra != null && rb ? ra / rb : null, o: oa != null && ob ? oa / ob : null, semOrc: oa == null || !ob };
      }
      const o = bruto(O, ym, k);
      return { r: bruto(R, ym, k), o, semOrc: o == null };
    }

    // Acumulado de Jan (do ano de ymAte) até ymAte
    function acumulado(sup, rf, k, ymAte) {
      const d = DEF[semAcento(k)], ano = ymAte.slice(0, 4);
      const lista = meses(sup).filter((m) => m.startsWith(ano) && m <= ymAte);
      const R = real[sup], O = (orc[sup] || {})[rf];
      let faltou = false;
      const soma = (kk) => {
        let r = 0, o = 0, temR = false;
        for (const m of lista) {
          const rv = bruto(R, m, kk), ov = bruto(O, m, kk);
          if (rv != null) { r += rv; temR = true; }
          if (ov != null) o += ov; else { o += rv || 0; if (rv != null) faltou = true; }
        }
        return { r: temR ? r : null, o };
      };
      let out;
      if (d.calc) {
        const a = soma(d.calc[0]), b = soma(d.calc[1]);
        out = { r: a.r != null && b.r ? a.r / b.r : null, o: b.o ? a.o / b.o : null };
      } else if (d.t === "eco") {
        const s = soma(k); out = { r: s.r != null ? s.r / lista.length : null, o: s.o / lista.length };
      } else out = soma(k);
      out.faltou = faltou;
      out.meses = lista.length;
      return out;
    }

    return { ESTRUTURA, INDICADORES_MES, DEF, diretorias, meses, ultimoMes, rfs, rfPadrao, mes, acumulado, rotuloMes, meta: meta || {} };
  }

  // ---------- formatação ----------
  const nf = (d) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const N0 = nf(0), N1 = nf(1), N2 = nf(2);
  const ok = (v) => v != null && isFinite(v);
  function fmt(t, v, delta) {
    if (!ok(v)) return "—";
    const s = v < 0 ? "-" : (delta && v > 0 ? "+" : "");
    const a = Math.abs(v);
    if (t === "rs") return `${s}R$ ${N0.format(a)}`;
    if (t === "vol") return `${s}${N0.format(a)} m³`;
    if (t === "eco") return `${s}${N0.format(a)}`;
    if (t === "vmed") return `${s}${N1.format(a)} m³`;
    if (t === "tar") return `${s}R$ ${N2.format(a)}`;
    return s + N0.format(a);
  }
  const pctS = (v) => (ok(v) ? (v >= 0 ? "+" : "") + N1.format(v * 100) + "%" : "—");
  // desvio relativo sobre o orçado em módulo: o sinal acompanha o desvio em R$ (positivo = favorável), inclusive em linhas negativas como Cancelamentos
  const relativo = (r, o) => (ok(r) && ok(o) && o !== 0 ? (r - o) / Math.abs(o) : null);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const rot = (d) => d.rot || d.k;

  function chips(lista, valor, attr) {
    return lista.map(([v, r]) => `<button type="button" data-${attr}="${esc(v)}" class="${v === valor ? "ativo" : ""}">${esc(r)}</button>`).join("");
  }
  function celDelta(t, r, o) {
    if (!ok(r) || !ok(o)) return ["<td>—</td>", "<td>—</td>"];
    const d = r - o, p = relativo(r, o), bom = d >= 0;
    return [`<td><span class="${bom ? "cx-p" : "cx-n"}">${fmt(t, d, true)}</span></td>`,
      `<td>${ok(p) ? `<span class="cx-pill ${bom ? "p" : "n"}">${pctS(p)}</span>` : "—"}</td>`];
  }

  // ---------- render ----------
  // estado: { sup, rf, ym, ind }; aoMudar(chave, valor)
  function renderControles(el, modelo, est, aoMudar) {
    const sups = modelo.diretorias(), rfs = modelo.rfs(est.sup).map((x) => x.rf);
    el.innerHTML = `
      <div><h2 class="cx-titulo">DRE Comercial e Receita</h2>
        <div class="dica">Realizado × orçamento (${esc(est.rf || "—")}) · ${esc(est.sup)} · base do BI até ${rotuloMes(modelo.ultimoMes(est.sup))}</div></div>
      <div class="cx-controles">
        <div class="pilulas claro" role="group" aria-label="Diretoria">${chips(sups.map((s) => [s, s]), est.sup, "sup")}</div>
        <div class="pilulas claro" role="group" aria-label="Referência">${chips(rfs.map((r) => [r, r]), est.rf, "rf")}</div>
      </div>`;
    el.onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.sup) aoMudar("sup", b.dataset.sup);
      if (b.dataset.rf) aoMudar("rf", b.dataset.rf);
    };
  }

  function renderDRE(el, modelo, est, aoMudar) {
    const { sup, rf, ym } = est, ano = ym.slice(0, 4);
    const ms = modelo.meses(sup).filter((m) => m.startsWith(ano));
    let faltou = false, semOrcMes = false;
    const linhas = modelo.ESTRUTURA.map((d) => {
      if (d.g) return `<tr class="grupo"><td colspan="9">${esc(d.g)}</td></tr>`;
      const m = modelo.mes(sup, rf, d.k, ym), a = modelo.acumulado(sup, rf, d.k, ym);
      if (a.faltou) faltou = true;
      if (m.semOrc && ok(m.r)) semOrcMes = true;
      const [dm, pm] = celDelta(d.t, m.r, m.o), [da, pa] = celDelta(d.t, a.r, a.o);
      return `<tr class="dre-${d.n || "linha"}"><td class="c-mes">${esc(rot(d))}${d.t === "eco" ? ' <span class="un">média no acum.</span>' : ""}</td>
        <td>${fmt(d.t, m.o)}</td><td>${fmt(d.t, m.r)}</td>${dm}${pm}
        <td class="ac sep">${fmt(d.t, a.o)}${a.faltou ? "*" : ""}</td><td class="ac">${fmt(d.t, a.r)}</td>${da.replace("<td>", '<td class="ac">')}${pa.replace("<td>", '<td class="ac">')}</tr>`;
    }).join("");
    const mesR = rotuloMes(ym);
    const notas = [
      "Volume médio (m³/economia) e tarifa média (R$/m³) recalculados a partir do volume, economias e faturamento. No acumulado, economias = média do período.",
      faltou ? `* Meses sem ${rf} entram no acumulado com o realizado no lugar do orçado (desvio zero nesses meses).` : "",
      semOrcMes ? `${mesR} não tem orçado no ${rf}: escolha outro RF para comparar o mês.` : "",
    ].filter(Boolean);
    el.innerHTML = `
      <section class="cartao">
        <div class="cab"><div><h2>DRE: mês e acumulado</h2><div class="dica">Escolha o mês: o mês aparece à esquerda e o acumulado do ano até ele à direita</div></div></div>
        <div class="chips" role="group" aria-label="Mês">${chips(ms.map((m) => [m, rotuloMes(m)]), ym, "ym")}</div>
        <h3 class="cx-sub">${mesR} | Acumulado até ${mesR} · ${esc(sup)} · ${esc(rf)}</h3>
        <div class="tabela-rolagem"><table class="tabela caixa dre">
          <colgroup><col class="c-mes"><col span="4"><col span="4"></colgroup>
          <thead><tr class="g"><th rowspan="2" class="c-mes">Descrição</th><th colspan="4">${mesR}</th><th colspan="4" class="ac">Acumulado até ${mesR}</th></tr>
          <tr><th>Orçado</th><th>Realizado</th><th>(−) Absoluto</th><th>(%) Relativo</th><th class="ac sep">Orçado</th><th class="ac">Realizado</th><th class="ac">(−) Absoluto</th><th class="ac">(%) Relativo</th></tr></thead>
          <tbody>${linhas}</tbody></table></div>
        <div class="dica dre-nota">${notas.join("<br>")}</div>
      </section>`;
    el.querySelector(".chips").onclick = (e) => { const b = e.target.closest("button[data-ym]"); if (b) aoMudar("ym", b.dataset.ym); };
  }

  function renderMesAMes(el, modelo, est, aoMudar) {
    const { sup, rf, ym } = est, ano = ym.slice(0, 4);
    const ind = modelo.INDICADORES_MES.includes(est.ind) ? est.ind : modelo.INDICADORES_MES[0];
    const d = modelo.DEF[semAcento(ind)];
    const ms = modelo.meses(sup).filter((m) => m.startsWith(ano) && m <= ym);
    // atingimento = realizado ÷ orçado; a cor segue o desvio (verde = favorável), o que vale também para linhas negativas
    const barra = (r, o) => {
      if (!ok(r) || !ok(o) || o === 0) return "—";
      const at = r / o;
      return `<div class="ating"><div class="ating-trilho"><div class="ating-barra ${r - o >= 0 ? "bom" : ""}" style="width:${Math.max(0, Math.min(100, at * 100))}%"></div></div><span>${N1.format(at * 100)}%</span></div>`;
    };
    const linhas = ms.map((m) => {
      const v = modelo.mes(sup, rf, ind, m);
      const [dd, pp] = celDelta(d.t, v.r, v.o);
      return `<tr><td class="c-mes">${rotuloMes(m)}</td><td>${fmt(d.t, v.o)}</td><td>${fmt(d.t, v.r)}</td>${dd}${pp}<td>${barra(v.r, v.o)}</td></tr>`;
    }).join("");
    const a = modelo.acumulado(sup, rf, ind, ym);
    const [da, pa] = celDelta(d.t, a.r, a.o);
    el.innerHTML = `
      <section class="cartao">
        <div class="cab"><div><h2>DRE aberta mês a mês</h2><div class="dica">Selecione um indicador para ver orçado, realizado e desvios de cada mês até ${rotuloMes(ym)}</div></div></div>
        <div class="chips" data-tipo="ind" role="group" aria-label="Indicador">${chips(modelo.INDICADORES_MES.map((k) => [k, rot(modelo.DEF[semAcento(k)])]), ind, "ind")}</div>
        <div class="chips pequeno" data-tipo="ym" role="group" aria-label="Até o mês"><span class="chips-rot">Até</span>${chips(modelo.meses(sup).filter((m) => m.startsWith(ano)).map((m) => [m, rotuloMes(m).slice(0, 3)]), ym, "ym")}</div>
        <h3 class="cx-sub">${esc(rot(d))} · ${esc(sup)}</h3>
        <div class="tabela-rolagem"><table class="tabela caixa dre-mes">
          <colgroup><col class="c-mes"><col span="4"><col class="c-ating"></colgroup>
          <thead><tr><th class="c-mes">Mês</th><th>Orçado ${esc(rf)}</th><th>Realizado</th><th>Desvio</th><th>Desvio %</th><th>Atingimento</th></tr></thead>
          <tbody>${linhas}<tr class="total"><td class="c-mes">Acumulado${a.faltou ? " *" : ""}</td><td>${fmt(d.t, a.o)}</td><td>${fmt(d.t, a.r)}</td>${da}${pa}<td>${barra(a.r, a.o)}</td></tr></tbody></table></div>
        <div class="dica dre-nota">${a.faltou ? `* Meses sem ${esc(rf)} entram no acumulado com o realizado no lugar do orçado.` : ""}</div>
      </section>`;
    el.querySelectorAll(".chips").forEach((c) => {
      c.onclick = (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.ind) aoMudar("ind", b.dataset.ind);
        if (b.dataset.ym) aoMudar("ym", b.dataset.ym);
      };
    });
  }

  raiz.DRE = { criar, numero, linhasCsv, renderControles, renderDRE, renderMesAMes };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.DRE;
})(typeof window !== "undefined" ? window : globalThis);
