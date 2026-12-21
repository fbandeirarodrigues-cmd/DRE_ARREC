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

  // Eventos conhecidos que explicam desvios fora do comum (nota no rodapé). O valor vem dos dados.
  // afeta: indicadores em que a nota aparece na aba DRE mês a mês.
  const EVENTOS = [
    { ym: "2026-09", k: "Cancelamentos", afeta: ["Cancelamentos", "Faturamento Líquido"],
      titulo: "cancelamento em massa", texto: "não previsto no orçamento. Puxa o acumulado de Cancelamentos e do Faturamento Líquido." },
  ];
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

  // ---------- orçamento RF em planilha (ex.: "i. RF3T26 AdR - RECEITA_v1.0_12.26.xlsx", aba CONSOLIDAÇÃO_DRE) ----------
  // Filtros: moeda Nominal; origem Original + Calibração; superintendências Leste e Interior.
  // DESCRIÇÃO COMERCIAL → linha da DRE (os totais são somados a partir das linhas).
  const MAPA_RF = {
    "FAT. BRUTO DE AGUA - DIRETO": "DIRETAS AGUA",
    "FAT. BRUTO DE ESGOTO - DIRETO": "DIRETAS - ESGOTO",
    "FAT. BRUTO DE AGUA - INDIRETO": "INDIRETAS AGUA",
    "FAT. BRUTO DE ESGOTO - INDIRETO": "INDIRETAS ESGOTO",
    "CANCELAMENTO": "CANCELAMENTOS",
    "CUT-OFF": "CUT-OFF",
    "VOLUME FATURADO - AGUA (M³)": "VOLUME - AGUA",
    "VOLUME FATURADO - ESGOTO (M³)": "VOLUME - ESGOTO",
    "ECONOMIAS FATURADAS - AGUA": "ECONOMIAS - AGUA",
    "ECONOMIAS FATURADAS - ESGOTO": "ECONOMIAS - ESGOTO",
  };
  const ORIGENS_RF = new Set(["ORIGINAL", "CALIBRACAO"]);
  const nomeRF = (arquivo) => { const m = /RF\s?(\d)\s?T\s?(\d\d)/i.exec(arquivo || ""); return m ? `RF${m[1]}T${m[2]}` : null; };

  async function extrairRF(blob, arquivo, aoProgresso) {
    const X = raiz.XlsxStream;
    const rf = nomeRF(arquivo);
    if (!rf) throw new Error(`Não identifiquei o RF no nome do arquivo "${arquivo}".`);
    const zip = await X.abrir(blob);
    const abas = await X.mapaAbas(zip);
    const aba = [...abas.keys()].find((n) => semAcento(n).replace(/\s/g, "").startsWith("CONSOLIDACAO_DRE"));
    if (!aba) throw new Error(`A planilha "${arquivo}" não tem a aba CONSOLIDAÇÃO_DRE.`);
    const sst = await X.lerTextosCompartilhados(zip);
    const dados = {}, arrec = {}; let col = null, ymMin = "9", ymMax = "0";
    await X.lerAba(zip, aba, sst, (c, n) => {
      if (n === 1) {
        const h = c.map((x) => semAcento(String(x || "")));
        col = { orig: h.indexOf("ORIGEM"), sup: h.indexOf("SUPERINTENDENCIAS"), ref: h.indexOf("REFERENCIA"), val: h.indexOf("ORCADO"),
          moeda: h.indexOf("MOEDA"), desc: h.indexOf("DESCRICAO COMERCIAL") };
        if (Object.values(col).some((i) => i < 0)) throw new Error("A aba CONSOLIDAÇÃO_DRE não tem as colunas esperadas (ORIGEM, SUPERINTENDÊNCIAS, REFERÊNCIA, ORÇADO, MOEDA, DESCRIÇÃO COMERCIAL).");
        return;
      }
      if (semAcento(String(c[col.moeda] || "")) !== "NOMINAL" || !ORIGENS_RF.has(semAcento(String(c[col.orig] || "")))) return;
      let sup = semAcento(String(c[col.sup] || ""));
      if (sup === "LAGOS") sup = "INTERIOR";
      if (sup !== "LESTE" && sup !== "INTERIOR") return;
      const desc = semAcento(String(c[col.desc] || ""));
      const ind = MAPA_RF[desc];
      if (!ind && desc !== "ARRECADACAO") return;
      const d = X.serialParaData(c[col.ref]);
      if (!d) return;
      if (desc === "ARRECADACAO") { // orçamento de arrecadação do mês (usado no lugar da aba ARQUIVO)
        const s = (arrec[sup] = arrec[sup] || {}); s[d.slice(0, 7)] = (s[d.slice(0, 7)] || 0) + (Number(c[col.val]) || 0);
        return;
      }
      const ym = d.slice(0, 7), v = Number(c[col.val]) || 0;
      if (ym < ymMin) ymMin = ym; if (ym > ymMax) ymMax = ym;
      const m = ((dados[sup] = dados[sup] || {})[ym] = dados[sup][ym] || {});
      m[ind] = (m[ind] || 0) + v;
    }, aoProgresso, 30);
    // totais da DRE a partir das linhas
    for (const sup of Object.keys(dados)) for (const m of Object.values(dados[sup])) {
      const g = (k) => m[k] || 0;
      m["FATURAMENTO DIRETO"] = g("DIRETAS AGUA") + g("DIRETAS - ESGOTO");
      m["FATURAMENTO INDIRETO"] = g("INDIRETAS AGUA") + g("INDIRETAS ESGOTO");
      m["FATURAMENTO BRUTO"] = m["FATURAMENTO DIRETO"] + m["FATURAMENTO INDIRETO"];
      m["FATURAMENTO LIQUIDO"] = m["FATURAMENTO BRUTO"] + g("CANCELAMENTOS");
    }
    return { rf, arquivo, dados, arrec, de: ymMin, ate: ymMax };
  }

  // fontes: { LESTE: textoCsv, INTERIOR: textoCsv }; extras: [{ rf, dados: {SUP: {ym: {IND: v}}} }] (orçamentos em planilha)
  function criar(fontes, meta, extras) {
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

    // Orçamentos em planilha: completam o que o CSV do BI não traz (o CSV tem prioridade quando já tem o valor)
    for (const ex of extras || []) {
      for (const [sup, porMes] of Object.entries(ex.dados || {})) {
        if (!orc[sup]) continue;
        const alvo = (orc[sup][ex.rf] = orc[sup][ex.rf] || {});
        for (const [ym, ind] of Object.entries(porMes)) {
          const m = (alvo[ym] = alvo[ym] || {});
          for (const [k, v] of Object.entries(ind)) if (m[k] == null) m[k] = v;
        }
      }
    }

    const diretorias = () => Object.keys(real);
    const meses = (sup) => Object.keys(real[sup] || {}).sort();
    const ultimoMes = (sup) => { const m = meses(sup); return m[m.length - 1]; };
    // RFs com algum orçado; padrão = o que tem mais meses orçados (empate: o mais recente)
    function rfs(sup) {
      const lista = Object.keys(orc[sup] || {}).map((rf) => ({
        // conta só meses que têm realizado: um RF que orça o futuro não vira o padrão por isso
        rf, n: Object.entries(orc[sup][rf]).filter(([ym, v]) => real[sup][ym] && v[semAcento("Faturamento Bruto")] != null).length,
      })).filter((x) => x.n > 0);
      return lista.sort((a, b) => ordemRF(b.rf) - ordemRF(a.rf));
    }
    function rfPadrao(sup) {
      const l = rfs(sup).slice().sort((a, b) => b.n - a.n || ordemRF(b.rf) - ordemRF(a.rf));
      return l[0] ? l[0].rf : null;
    }

    const bruto = (tab, ym, k) => { const v = tab && tab[ym]; return v ? v[semAcento(k)] : null; };

    // Valor de um mês: {o, r, semOrc}. Sem orçado no RF, o realizado vale como meta (semOrc marca o "*").
    function mes(sup, rf, k, ym) {
      const d = DEF[semAcento(k)], R = real[sup], O = (orc[sup] || {})[rf];
      let r, o;
      if (d.calc) {
        const [a, b] = d.calc;
        const ra = bruto(R, ym, a), rb = bruto(R, ym, b), oa = bruto(O, ym, a), ob = bruto(O, ym, b);
        r = ra != null && rb ? ra / rb : null; o = oa != null && ob ? oa / ob : null;
      } else { r = bruto(R, ym, k); o = bruto(O, ym, k); }
      const semOrc = o == null && r != null;
      return { r, o: semOrc ? r : o, semOrc };
    }

    // Primeiro mês do ano com orçado no RF (ex.: RF3T26 começa em out/26); usado só nas notas.
    function inicioRF(sup, rf, ano) {
      const O = (orc[sup] || {})[rf] || {};
      const ms = Object.keys(O).filter((m) => m.startsWith(ano) && O[m][semAcento("Faturamento Bruto")] != null).sort();
      return ms[0] || ano + "-01";
    }

    // Acumulado de Jan até ymAte. Mês sem orçado no RF: o realizado vale como meta (regra do negócio).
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

    return { extras: (extras || []).map((e) => ({ rf: e.rf, arquivo: e.arquivo, de: e.de, ate: e.ate })), ESTRUTURA, INDICADORES_MES, DEF, diretorias, meses, ultimoMes, rfs, rfPadrao, inicioRF, mes, acumulado, rotuloMes, meta: meta || {} };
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
  const pctS = (v) => (!ok(v) ? "—" : Math.abs(v) < 0.0005 ? "0,0%" : (v > 0 ? "+" : "") + N1.format(v * 100) + "%");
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

  function notasEventos(modelo, sup, ano, ym, ind) {
    return EVENTOS.filter((e) => e.ym.startsWith(ano) && e.ym <= ym && (!ind || e.afeta.includes(ind)))
      .map((e) => {
        const v = modelo.mes(sup, null, e.k, e.ym).r;
        return v == null ? "" : `<b>${rotuloMes(e.ym)}:</b> ${esc(e.titulo)} de ${v < 0 ? "-" : ""}R$ ${N1.format(Math.abs(v) / 1e6)} Mi no ${esc(sup)}, ${esc(e.texto)}`;
      }).filter(Boolean);
  }

  function renderDRE(el, modelo, est, aoMudar) {
    const { sup, rf, ym } = est, ano = ym.slice(0, 4);
    const ms = modelo.meses(sup).filter((m) => m.startsWith(ano));
    let faltou = false, semOrcMes = false;
    const linhas = modelo.ESTRUTURA.map((d) => {
      if (d.g) return `<tr class="grupo"><td colspan="9">${esc(d.g)}</td></tr>`;
      const m = modelo.mes(sup, rf, d.k, ym), a = modelo.acumulado(sup, rf, d.k, ym);
      if (a.faltou) faltou = true;
      if (m.semOrc) semOrcMes = true;
      const [dm, pm] = celDelta(d.t, m.r, m.o), [da, pa] = celDelta(d.t, a.r, a.o);
      return `<tr class="dre-${d.n || "linha"}"><td class="c-mes">${esc(rot(d))}${d.t === "eco" ? ' <span class="un">média no acum.</span>' : ""}</td>
        <td>${fmt(d.t, m.o)}${m.semOrc ? "*" : ""}</td><td>${fmt(d.t, m.r)}</td>${dm}${pm}
        <td class="ac sep">${fmt(d.t, a.o)}${a.faltou ? "*" : ""}</td><td class="ac">${fmt(d.t, a.r)}</td>${da.replace("<td>", '<td class="ac">')}${pa.replace("<td>", '<td class="ac">')}</tr>`;
    }).join("");
    const mesR = rotuloMes(ym), ini = modelo.inicioRF(sup, rf, ano);
    const acumR = `Acumulado até ${mesR}`;
    const notas = [
      ini > ano + "-01" ? `O ${rf} orça a partir de ${rotuloMes(ini)}: nos meses anteriores o realizado vale como meta.` : "",
      "Volume médio (m³/economia) e tarifa média (R$/m³) recalculados a partir do volume, economias e faturamento. No acumulado, economias = média do período.",
      ...notasEventos(modelo, sup, ano, ym),
      faltou || semOrcMes ? `* Sem orçado no ${rf}, o realizado vale como meta (desvio zero nesses meses).` : "",
    ].filter(Boolean);
    el.innerHTML = `
      <section class="cartao">
        <div class="cab"><div><h2>DRE: mês e acumulado</h2><div class="dica">Escolha o mês: o mês aparece à esquerda e o acumulado do ano até ele à direita</div></div></div>
        <div class="chips" role="group" aria-label="Mês">${chips(ms.map((m) => [m, rotuloMes(m)]), ym, "ym")}</div>
        <h3 class="cx-sub">${mesR} | ${acumR} · ${esc(sup)} · ${esc(rf)}</h3>
        <div class="tabela-rolagem"><table class="tabela caixa dre">
          <colgroup><col class="c-mes"><col span="4"><col span="4"></colgroup>
          <thead><tr class="g"><th rowspan="2" class="c-mes">Descrição</th><th colspan="4">${mesR}</th><th colspan="4" class="ac">${acumR}</th></tr>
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
    const ini = modelo.inicioRF(sup, rf, ano);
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
      return `<tr><td class="c-mes">${rotuloMes(m)}</td><td>${fmt(d.t, v.o)}${v.semOrc ? "*" : ""}</td><td>${fmt(d.t, v.r)}</td>${dd}${pp}<td>${barra(v.r, v.o)}</td></tr>`;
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
        <div class="dica dre-nota">${[...notasEventos(modelo, sup, ano, ym, ind), a.faltou || ms.some((m) => modelo.mes(sup, rf, ind, m).semOrc) ? `* Meses sem orçado no ${esc(rf)}${ini > ano + "-01" ? ` (antes de ${rotuloMes(ini)})` : ""} usam o realizado como meta: desvio zero nesses meses.` : ""].filter(Boolean).join("<br>")}</div>
      </section>`;
    el.querySelectorAll(".chips").forEach((c) => {
      c.onclick = (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.ind) aoMudar("ind", b.dataset.ind);
        if (b.dataset.ym) aoMudar("ym", b.dataset.ym);
      };
    });
  }


  // ---------- aba Receita ----------
  // Visão executiva da receita a partir da mesma DRE do BI: cards do acumulado, receita líquida mês a mês,
  // leitura automática (frases montadas com os números da base), eventos e composição do desvio.
  const mi = (v, delta) => (ok(v) ? `${v < 0 ? "-" : delta && v > 0 ? "+" : ""}R$ ${N1.format(Math.abs(v) / 1e6)} Mi` : "—");
  const classe = (d) => (!ok(d) || Math.abs(d) < 1e-9 ? "neutro" : d > 0 ? "bom" : "ruim");

  function renderReceita(el, modelo, est, aoMudar) {
    const { sup, rf, ym } = est, ano = ym.slice(0, 4);
    const serie = est.rcSerie === "bruta" ? "Faturamento Bruto" : "Faturamento Líquido";
    const acumV = est.rcVisao === "acum";
    const temProj = !!projecao(modelo, sup, serie, ym);
    const ac = (k) => modelo.acumulado(sup, rf, k, ym);
    const ms = modelo.meses(sup).filter((m) => m.startsWith(ano));
    const ate = ms.filter((m) => m <= ym);
    const periodo = `Jan a ${rotuloMes(ym)}`;

    // cards
    const KPIS = [["Faturamento Bruto", "Faturamento bruto"], ["Faturamento Líquido", "Faturamento líquido"],
      ["Faturamento Direto", "Faturamento direto"], ["Faturamento Indireto", "Faturamento indireto"]];
    let faltou = false;
    const cards = KPIS.map(([k, nome]) => {
      const a = ac(k), d = ok(a.r) && ok(a.o) ? a.r - a.o : null, p = relativo(a.r, a.o);
      if (a.faltou) faltou = true;
      return `<div class="kpi rc-kpi ${classe(d)}"><div class="rot">${nome} · acumulado</div><div class="val">${mi(a.r)}</div>
        <div class="rc-delta ${classe(d)}">${pctS(p)} vs ${esc(rf)} <span>(${mi(d, true)})</span></div>
        <div class="det">Orçado: ${mi(a.o)}${a.faltou ? "*" : ""}</div></div>`;
    }).join("");

    // leitura executiva
    const var_ = (k) => { const a = ac(k); return { a, d: ok(a.r) && ok(a.o) ? a.r - a.o : null, p: relativo(a.r, a.o) }; };
    const L = var_("Faturamento Líquido"), I = var_("Faturamento Indireto"), C = var_("Cancelamentos");
    const frases = [];
    frases.push({ c: classe(L.d), t: "Receita líquida acumulada", x: `${mi(L.a.r)}, desvio de ${pctS(L.p)} (${mi(L.d, true)}) frente ao ${esc(rf)}.` });
    for (const [nome, rs, vol, eco, tar] of [["Água", "Diretas Água", "Volume - Água", "Economias - Água", "Tarifa Média - Água"],
      ["Esgoto", "Diretas - Esgoto", "Volume - Esgoto", "Economias - Esgoto", "Tarifa Média - Esgoto"]]) {
      const R = var_(rs), V = var_(vol), E = var_(eco), T = var_(tar);
      const tit = !ok(R.d) || Math.abs(R.d) < 1 ? `${nome}: receita direta no orçado` : R.d < 0 ? `${nome} pressiona a receita direta` : `${nome} sustenta a receita direta`;
      frases.push({ c: classe(R.d), t: tit, x: `Receita direta de ${nome.toLowerCase()} em ${pctS(R.p)} (${mi(R.d, true)}): economias ${pctS(E.p)}, volume ${pctS(V.p)} e tarifa média ${pctS(T.p)}.` });
    }
    frases.push({ c: classe(I.d), t: "Faturamento indireto", x: `Acumulado em ${pctS(I.p)}, equivalente a ${mi(I.d, true)} versus orçamento.` });
    if (ok(C.d) && Math.abs(C.d) >= 1e5) frases.push({ c: classe(C.d), t: "Cancelamentos", x: `${mi(C.a.r)} no acumulado, ${mi(C.d, true)} versus orçamento (${pctS(C.p)}).` });
    // mês de maior desvio negativo na receita líquida (só meses com orçado no RF)
    const mesesL = ate.map((m) => ({ m, v: modelo.mes(sup, rf, "Faturamento Líquido", m) })).filter((x) => !x.v.semOrc && ok(x.v.r) && ok(x.v.o));
    const pior = mesesL.map((x) => ({ ...x, p: relativo(x.v.r, x.v.o) })).sort((a, b) => a.p - b.p)[0];
    if (pior) frases.push({ c: pior.p < 0 ? "alerta" : "bom", t: pior.p < 0 ? "Mês de maior desvio na receita líquida" : "Todos os meses no orçado ou acima",
      x: pior.p < 0 ? `${rotuloMes(pior.m)}: ${pctS(pior.p)}, com realizado de ${mi(pior.v.r)} contra ${mi(pior.v.o)} orçado.` : `Menor desvio em ${rotuloMes(pior.m)}: ${pctS(pior.p)}.` });

    // eventos
    const evs = EVENTOS.filter((e) => e.ym.startsWith(ano) && e.ym <= ym).map((e) => {
      const v = modelo.mes(sup, null, e.k, e.ym).r;
      return v == null ? "" : `<div class="rc-evento"><span class="rc-ev-ic" aria-hidden="true">i</span><div><b>Evento relevante | ${esc(e.titulo[0].toUpperCase() + e.titulo.slice(1))} (${rotuloMes(e.ym).toLowerCase()})</b>
        <p>${esc(rot(modelo.DEF[semAcento(e.k)]))} de ${mi(v)} em ${rotuloMes(e.ym)} no ${esc(sup)}, ${esc(e.texto)}</p></div></div>`;
    }).join("");

    // composição do desvio da receita líquida
    const D = var_("Faturamento Direto");
    const partes = [["Faturamento direto", D.d], ["Faturamento indireto", I.d], ["Cancelamentos", C.d]];
    const comp = partes.map(([n, d]) => `<div class="rc-bloco ${classe(d)}"><div class="rot">${n}</div><div class="val">${mi(d, true)}</div>
        <div class="det">Realizado menos ${esc(rf)}</div><div class="rc-part">Participação no desvio líquido: <b>${ok(d) && L.d ? N1.format((d / L.d) * 100) + "%" : "—"}</b></div></div>`).join("")
      + `<div class="rc-bloco total ${classe(L.d)}"><div class="rot">Desvio líquido consolidado</div><div class="val">${mi(L.d, true)}</div>
        <div class="det">Faturamento líquido realizado menos orçamento</div><div class="rc-part">Bruto ${mi(var_("Faturamento Bruto").d, true)} + cancelamentos ${mi(C.d, true)}</div></div>`;

    const semOrcMeses = ate.filter((m) => modelo.mes(sup, rf, "Faturamento Líquido", m).semOrc);
    el.innerHTML = `
      <section class="cartao rc-topo">
        <div class="cab"><div><h2>Receita</h2><div class="dica">Acumulado de ${periodo} · ${esc(sup)} · contra ${esc(rf)}</div></div></div>
        <div class="chips" role="group" aria-label="Até o mês">${chips(ms.map((m) => [m, rotuloMes(m)]), ym, "ym")}</div>
      </section>
      <div class="rc-kpis">${cards}</div>
      <div class="rc-grade">
        <section class="cartao"><div class="cab"><div><h2>Receita ${serie === "Faturamento Bruto" ? "bruta" : "líquida"} ${acumV ? "acumulada no ano" : "mensal"}</h2><div class="dica">${acumV
            ? `Barras = ${esc(rf)} acumulado · linha = realizado acumulado · ▲▼ realizado − orçado em R$ Mi`
            : `Orçado ${esc(rf)} × realizado, em R$ milhões · ▲▼ desvio % do mês`}${temProj ? ` · <span class="rc-proj">turquesa = projeção (média dos 3 últimos meses)</span>` : ""}</div></div>
          <div class="rc-botoes">
            <div class="pilulas claro rc-visao" role="group" aria-label="Visão do gráfico">${chips([["mensal", "Mensal"], ["acum", "Acumulado"]], acumV ? "acum" : "mensal", "visao")}</div>
            <div class="pilulas claro rc-serie" role="group" aria-label="Receita do gráfico">${chips([["liquida", "Líquida"], ["bruta", "Bruta"]], serie === "Faturamento Bruto" ? "bruta" : "liquida", "serie")}</div>
          </div></div>
          <div class="rc-graf"><canvas id="gReceita" role="img" aria-label="Receita mensal, orçado e realizado"></canvas></div></section>
        <section class="cartao"><div class="cab"><div><h2>Leitura executiva</h2><div class="dica">Frases montadas com os números da própria base</div></div></div>
          <div class="rc-leitura">${frases.map((f) => `<div class="rc-ins ${f.c}"><b>${f.t}</b><p>${f.x}</p></div>`).join("")}</div></section>
      </div>
      ${evs}
      <section class="cartao"><div class="cab"><div><h2>Composição do desvio de receita</h2><div class="dica">Quanto cada bloco explica do desvio do faturamento líquido no acumulado</div></div></div>
        <div class="rc-comp">${comp}</div></section>
      <div class="dica dre-nota">Fonte: ${esc(Object.values(modelo.meta.nomes || {}).join(" e ") || "DRE do BI")}${modelo.extras.some((e) => e.rf === rf) ? ` e planilha do ${esc(rf)} (moeda nominal)` : ""}. Valores acumulados de ${periodo}.
        ${faltou || semOrcMeses.length ? `<br>* Sem orçado no ${esc(rf)}${semOrcMeses.length ? ` (${semOrcMeses.map((m) => MESES[+m.slice(5, 7) - 1]).join(", ")})` : ""}, o realizado vale como meta: desvio zero nesses meses.` : ""}</div>`;

    el.querySelector(".chips").onclick = (e) => { const b = e.target.closest("button"); if (b && b.dataset.ym) aoMudar("ym", b.dataset.ym); };
    el.querySelector(".rc-serie").onclick = (e) => { const b = e.target.closest("button"); if (b && b.dataset.serie) aoMudar("rcSerie", b.dataset.serie); };
    el.querySelector(".rc-visao").onclick = (e) => { const b = e.target.closest("button"); if (b && b.dataset.visao) aoMudar("rcVisao", b.dataset.visao); };

    // gráfico: barras orçado × realizado; desvio % do mês numa faixa acima (sem segundo eixo)
    const G = raiz.Graficos;
    if (!G) return;
    // Projeção até dezembro: só quando o mês escolhido é o último realizado da base. Média dos 3 últimos meses
    // realizados, sem os meses de eventos que afetam a série (ex.: cancelamento em massa na receita líquida).
    const P = projecao(modelo, sup, serie, ym);
    const todos = P ? [...ate, ...P.meses] : ate;
    const nReal = ate.length;
    const vs = todos.map((m) => modelo.mes(sup, rf, serie, m));
    const rotulos = todos.map((m) => MESES[+m.slice(5, 7) - 1]);
    const COR_PROJ = "#17E3CB", COR_PROJ_TXT = "#0B8F80"; // Turquesa Rio: tudo o que é projeção (texto num tom mais escuro, para leitura)
    const tipProj = P ? `Projeção: média de ${P.base.map((m) => MESES[+m.slice(5, 7) - 1]).join(", ")} (R$ ${N1.format(P.media / 1e6)} Mi/mês)${P.fora.length ? ` · sem ${P.fora.map((m) => rotuloMes(m).toLowerCase()).join(", ")} (evento)` : ""}` : "";
    const legenda = { position: "bottom", labels: { filter: (it, d) => d.datasets[it.datasetIndex].data.some((v) => v != null) } };
    if (acumV) {
      // acumulado: barras cinza = orçado acumulado; linha azul = realizado acumulado; linha laranja tracejada = projeção
      let so = 0, sr = 0, temO = true;
      const oa = [], ra = [], pa = [];
      vs.forEach((v, i) => {
        if (ok(v.o)) so += v.o; else if (i >= nReal) temO = false;
        oa.push(temO ? so / 1e6 : null);
        if (i < nReal) { if (ok(v.r)) sr += v.r; ra.push(sr / 1e6); pa.push(i === nReal - 1 && P ? sr / 1e6 : null); }
        else { sr += P.media; ra.push(null); pa.push(sr / 1e6); }
      });
      G.desenhar("gReceita", {
        type: "bar",
        data: { labels: rotulos, datasets: [
          G.linha("Realizado acumulado", ra, G.COR.real, { tension: 0 }),
          G.linha("Projeção", pa, COR_PROJ, { tension: 0, borderDash: [6, 4], pointBackgroundColor: COR_PROJ }),
          G.barra(`${rf} acumulado`, oa, G.COR.anterior)] },
        options: {
          maintainAspectRatio: false, layout: { padding: { top: 28 } }, interaction: { mode: "index", intersect: false },
          plugins: { legend: legenda, tooltip: { callbacks: {
            label: (c) => (c.parsed.y == null || (c.datasetIndex === 1 && c.dataIndex === nReal - 1) ? null : `${c.dataset.label}: R$ ${N1.format(c.parsed.y)} Mi`),
            afterBody: (it) => { const i = it[0].dataIndex, x = i < nReal ? ra[i] : pa[i];
              return [ok(x) && ok(oa[i]) ? `${i < nReal ? "Realizado" : "Projeção"} − orçado: ${mi((x - oa[i]) * 1e6, true)} (${pctS(relativo(x, oa[i]))})` : "", i >= nReal ? tipProj : ""].filter(Boolean).join("\n"); },
          } } },
          scales: { y: { beginAtZero: true, grace: "10%", ticks: { callback: (v) => N0.format(v) + " Mi" }, grid: { color: G.COR.grade }, border: { display: false } }, x: { grid: { display: false } } },
        },
        plugins: [
          G.pluginDeltas((i) => (i < nReal && ok(ra[i]) && ok(oa[i]) ? { texto: N1.format(Math.abs(ra[i] - oa[i])), positivo: ra[i] - oa[i] >= 0, forte: i === nReal - 1 } : null), { dataset: 2, alto: 10 }),
          G.pluginRotulos(0, (i, v) => N1.format(v)),
          G.pluginRotulos(1, (i, v) => (i === todos.length - 1 ? N1.format(v) : null), COR_PROJ_TXT),
        ],
      });
      return;
    }
    const o = vs.map((v) => (ok(v.o) ? v.o / 1e6 : null));
    const r = vs.map((v, i) => (i < nReal && ok(v.r) ? v.r / 1e6 : null));
    const pj = vs.map((v, i) => (i >= nReal ? P.media / 1e6 : null));
    G.desenhar("gReceita", {
      type: "bar",
      data: { labels: rotulos, datasets: [
        G.barra(`Orçado ${rf}`, o, G.COR.anterior, { stack: "orc" }), G.barra("Realizado", r, G.COR.real, { stack: "real" }),
        G.barra("Projeção", pj, COR_PROJ, { stack: "real" })] },
      options: {
        maintainAspectRatio: false, layout: { padding: { top: 24 } }, interaction: { mode: "index", intersect: false },
        plugins: { legend: legenda, tooltip: { callbacks: {
          label: (c) => (c.parsed.y == null ? null : `${c.dataset.label}: R$ ${N1.format(c.parsed.y)} Mi`),
          afterBody: (it) => { const i = it[0].dataIndex, v = vs[i];
            if (i >= nReal) return [ok(v.o) ? `Projeção − orçado: ${mi(P.media - v.o, true)}` : "", tipProj].filter(Boolean).join("\n");
            const p = relativo(v.r, v.o); return [ok(p) ? `Desvio: ${pctS(p)} (${mi(v.r - v.o, true)})` : "", v.semOrc ? `Sem ${rf} neste mês: orçado = realizado` : ""].filter(Boolean).join("\n"); },
        } } },
        // realizado e projeção nunca caem no mesmo mês: empilhados na mesma posição, ao lado do orçado
        scales: { y: { stacked: true, beginAtZero: true, grace: "8%", ticks: { callback: (v) => N0.format(v) + " Mi" }, grid: { color: G.COR.grade }, border: { display: false } }, x: { stacked: true, grid: { display: false } } },
      },
      plugins: [
        // mês sem orçamento no RF: orçado = realizado, desvio 0,0% marcado com *
        G.pluginDeltas((i) => { if (i >= nReal) return null; const v = vs[i], p = relativo(v.r, v.o); if (!ok(p)) return null;
          return v.semOrc ? { texto: "0,0%*", neutro: true } : { texto: N1.format(Math.abs(p) * 100) + "%", positivo: p >= 0 }; }, { dataset: 1 }),
        G.pluginRotulos(1, (i, v) => N1.format(v)),
        G.pluginRotulos(2, (i, v) => N1.format(v), COR_PROJ_TXT)],
    });
  }

  // Meses que faltam até dezembro e média dos 3 últimos meses realizados (sem meses de evento que afetam a série)
  function projecao(modelo, sup, serie, ym) {
    if (ym !== modelo.ultimoMes(sup) || ym.endsWith("-12")) return null;
    const ano = ym.slice(0, 4);
    const fora = EVENTOS.filter((e) => e.ym.startsWith(ano) && e.ym <= ym && e.afeta.includes(serie)).map((e) => e.ym);
    const base = modelo.meses(sup).filter((m) => m <= ym && !fora.includes(m) && ok(modelo.mes(sup, null, serie, m).r)).slice(-3);
    if (!base.length) return null;
    const media = base.reduce((a, m) => a + modelo.mes(sup, null, serie, m).r, 0) / base.length;
    const meses = [];
    for (let k = +ym.slice(5, 7) + 1; k <= 12; k++) meses.push(`${ano}-${String(k).padStart(2, "0")}`);
    return { meses, media, base, fora: fora.filter((m) => base[0] && m >= base[0]) };
  }

  raiz.DRE = { criar, extrairRF, nomeRF, numero, linhasCsv, renderControles, renderDRE, renderMesAMes, renderReceita };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.DRE;
})(typeof window !== "undefined" ? window : globalThis);
