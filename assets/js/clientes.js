/*
 * clientes.js
 * Bases por cliente (matrícula) para o Top 5 do OnePage. Ficam em HOST_BASES\HTML_ANL_PG (mesma pasta do Anl_Pagantes):
 *   - Base de matrículas (BD_MATRICULAS\Base_Mat.*.xlsx): NUM_LIGACAO, MACROCLUSTER.MACRO CLUSTER (carteira),
 *     MACROCLUSTER.CURVA CLIENTE, CLASSIFICACAO, SUPERINTENDENCIA (LAGOS entra como INTERIOR).
 *   - Acompanhamento de arrecadação mensal ("26.12 - Acomp. de Arrecadação.csv", ; e windows-1252):
 *     Nº Ligação, Mês, Ano (referência paga), Data Crédito, Val. Autenticado, Cliente, Situação Pagto.
 *   - Fatura de ciclo ("Fatura de ciclo 12-2026.csv", UTF-8 com "sep=;"): N. da Ligacao, Nome Cliente, Valor Parcela,
 *     Referencia de Leitura (o ciclo), Data de Vencimento, Situacao Conta (só LIBERADA conta).
 * Regras:
 *   - Top pagantes do mês M: soma do Val. Autenticado dos pagamentos válidos (Quitada, a maior, a menor) com Data Crédito
 *     em M, por matrícula, de todas as carteiras.
 *   - Top não pagantes do mês M: carteiras 1. Empresarial, 3. Público, 5. MCMV e 7. Privado; faturas das referências
 *     M-1 e M já vencidas (vencimento antes de hoje, em M-1 ou M); nenhum pagamento dessas referências, em qualquer
 *     mês lido; ordem pela soma das faturas vencidas.
 *   - Saldo de contas vencido (SDC - Att\"Saldo de contas - Vencido DD.MM.xlsx"): NUM_LIGACAO, Contas_por_cliente,
 *     SumVALOR_MULTA, SumVALOR_JUROS, Saldo_total. Só informa o saldo vencido de cada cliente na lista de inadimplentes.
 *   - Carteira Executiva (pasta "Carteira Executiva"): Judicial (MATRICULA_INDIVIDUAL, ANALISTAS), GC Privado (aba Carteira:
 *     Matrícula, Executivo) e Pública (NUM_LIGACAO, FATURAO). Só informa o responsável de cada cliente nas listas.
 * A leitura é por partes e guardada no navegador (IndexedDB) por arquivo: no dia a dia só o CSV do mês corrente é relido.
 */
(function (raiz) {
  "use strict";

  const VERSAO = 9; // (perfil de pagamento e escorregões: relê só os 3 meses mais recentes que ainda não os têm) 9: executivo de contas (pasta Carteira Executiva). 8: 8: data do 1º crédito de cada referência paga (média de dias de pagamento); até 6 ciclos de fatura e 7 meses de arrecadação. 7: 7: guarda os 50 maiores pagantes (Excel Top 50). 6: 6: economias (Eco_total da Base_Mat). 5: 5: localidade e categoria do cliente (lista detalhada). 4: 4: linhas com ";" no endereço realinhadas. 3: pagamentos por referência e mês de crédito (regra dos inadimplentes)
  const VALIDO = new Set(["quitada", "quitada a maior", "quitada a menor"]);
  const CARTEIRAS_NP = /^\s*[1357]\s*\./; // 1. Empresarial, 3. Público, 5. MCMV, 7. Privado
  const REFS_DIAS = 6; // ciclos usados na média de dias de pagamento
  const TOP_GUARDA = 50; // maiores pagantes guardados por diretoria e mês (popup Top 30 e Excel Top 50)
  const p2 = (n) => String(n).padStart(2, "0");
  const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const num = (s) => {
    if (typeof s === "number") return s;
    const t = String(s == null ? "" : s).trim();
    if (!t) return 0;
    const v = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return isFinite(v) ? v : 0;
  };
  // "dd/mm/aaaa[ hh:mm]" ou "aaaa/mm/dd" ou "aaaa-mm-dd" -> "aaaa-mm-dd"
  const data = (s) => {
    const t = String(s == null ? "" : s).trim();
    let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t);
    if (m) return `${m[3]}-${p2(m[2])}-${p2(m[1])}`;
    m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(t);
    return m ? `${m[1]}-${p2(m[2])}-${p2(m[3])}` : "";
  };
  // Referência de leitura: "09/2026", "9/2026", "set/26", "set/2026" -> "2026-09"
  const MES_ABR = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const refLeitura = (s) => {
    const t = String(s == null ? "" : s).trim().toLowerCase();
    let m = /^(\d{1,2})\/(\d{4})$/.exec(t);
    if (m) return `${m[2]}-${p2(m[1])}`;
    m = /^([a-zç]{3})[a-zç]*[/.\- ](\d{2}|\d{4})$/.exec(t);
    const i = m ? MES_ABR.indexOf(m[1]) : -1;
    return i >= 0 ? `${m[2].length === 2 ? "20" + m[2] : m[2]}-${p2(i + 1)}` : null;
  };
  // Conserta nomes com acento "duplo" vindos do sistema (ex.: "ANTÃ”NIO" -> "ANTÔNIO"): texto UTF-8 lido como windows-1252.
  let CP1252 = null;
  const consertaNome = (s) => {
    s = String(s == null ? "" : s).trim();
    if (!/[ÃÂ][\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013-\u203A\u20AC\u2122]/.test(s)) return s;
    try {
      if (!CP1252) { CP1252 = new Map(); const d = new TextDecoder("windows-1252"); for (let b = 0; b < 256; b++) CP1252.set(d.decode(new Uint8Array([b])), b); }
      const bytes = [...s].map((ch) => { const b = CP1252.get(ch); if (b == null) throw 0; return b; });
      return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
    } catch (e) { return s; }
  };
  // "16-SAO GONCALO" -> "SAO GONCALO"; "100-RESIDENCIAL NORMAL" -> "RESIDENCIAL NORMAL"
  const semCodigo = (s) => consertaNome(String(s == null ? "" : s).replace(/^\s*\d+\s*-\s*/, ""));
  const mesSeg = (ym) => { let [a, m] = ym.split("-").map(Number); m++; if (m > 12) { m = 1; a++; } return `${a}-${p2(m)}`; };
  const mesAnt = (ym) => { let [a, m] = ym.split("-").map(Number); m--; if (!m) { m = 12; a--; } return `${a}-${p2(m)}`; };
  const supDe = (s) => { const n = norm(s); return n === "leste" ? "LESTE" : n === "interior" || n === "lagos" ? "INTERIOR" : null; };
  const nomeArq = (c) => String(c).replace(/\\/g, "/").split("/").pop();

  // ---------------- CSV por streaming ----------------
  function campos(linha) {
    if (linha.endsWith("\r")) linha = linha.slice(0, -1);
    if (linha.startsWith('"')) return linha.slice(1, linha.endsWith('"') ? -1 : undefined).split('";"');
    return linha.split(";");
  }
  async function codificacao(blob) {
    const b = new Uint8Array(await blob.slice(0, 1 << 18).arrayBuffer());
    if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return "utf-8"; // BOM: UTF-8 mesmo com algum byte inválido adiante
    try { new TextDecoder("utf-8", { fatal: true }).decode(b.subarray(0, b.length - 4)); return "utf-8"; } catch (e) { return "windows-1252"; }
  }
  async function cabecalho(blob) {
    const enc = await codificacao(blob);
    const txt = new TextDecoder(enc).decode(new Uint8Array(await blob.slice(0, 1 << 16).arrayBuffer())).replace(/^(\uFEFF|\u00EF\u00BB\u00BF)/, "");
    const linhas = txt.split("\n");
    let i = 0;
    if (/^"?sep=/i.test(linhas[0])) i = 1;
    const cab = campos(linhas[i] || "").map(norm);
    return { enc, cab, inicio: i + 1, amostra: linhas.slice(i + 1, i + 200).map(campos) };
  }
  // aoLinha(campos) para cada linha de dados; aoBytes(lidos, total)
  async function lerCsv(blob, h, aoLinha, aoBytes) {
    const leitor = blob.stream().pipeThrough(new TextDecoderStream(h.enc)).getReader();
    let resto = "", n = 0, lidos = 0, primeiro = true;
    for (;;) {
      const { value, done } = await leitor.read();
      if (done) break;
      lidos += value.length;
      let txt = resto + value;
      if (primeiro) { txt = txt.replace(/^﻿/, ""); primeiro = false; }
      const ls = txt.split("\n");
      resto = ls.pop();
      for (const l of ls) { if (n++ >= h.inicio && l.length > 1) aoLinha(campos(l)); }
      if (aoBytes) aoBytes(Math.min(lidos, blob.size), blob.size);
    }
    if (resto && n >= h.inicio) aoLinha(campos(resto));
  }

  // ---------------- identificar arquivos ----------------
  // itens: [{ nome (caminho relativo), modificado, tamanho?, abrir: () => Promise<Blob> }]
  const ehBaseMat = (caminho) => /\.xlsx$/i.test(caminho) && !nomeArq(caminho).startsWith("~$")
    && (/^base[\s_.-]*mat/i.test(nomeArq(caminho)) || /(^|\/)[^/]*matr[ií]cula[^/]*\//i.test(String(caminho).replace(/\\/g, "/")));
  const ehSaldo = (caminho) => /\.xlsx$/i.test(caminho) && !nomeArq(caminho).startsWith("~$") && /saldo[\s_.-]*de[\s_.-]*contas/i.test(nomeArq(caminho));
  // Carteira Executiva (pasta "Carteira Executiva" ou arquivos "Judicial…", "GC Privado…", "Pública…"): responsável por matrícula
  //   g = GC Privado (Matrícula · Executivo, colunas A e D), j = Judicial (MATRICULA_INDIVIDUAL · ANALISTAS, B e C),
  //   p = Pública (NUM_LIGACAO · FATURAO, A e C)
  const tipoCarteira = (caminho) => {
    if (!/\.xlsx$/i.test(caminho) || nomeArq(caminho).startsWith("~$")) return null;
    const n = norm(nomeArq(caminho)), naPasta = /carteiraexecutiva/.test(norm(String(caminho).replace(/\\/g, "/").split("/").slice(0, -1).join("/")));
    if (/^judicial/.test(n)) return "j";
    if (/^gcprivado/.test(n) || (naPasta && /privado/.test(n))) return "g";
    if (/^publica/.test(n) || (naPasta && /publica/.test(n))) return "p";
    return null;
  };
  const ehCarteira = (caminho) => !!tipoCarteira(caminho);
  function juntarTop(a, b) {
    if (!a || !a.length) return b;
    if (!b || !b.length) return a;
    const m = new Map();
    for (const x of a.concat(b)) {
      const o = m.get(x.l);
      if (!o) m.set(x.l, Object.assign({}, x));
      else { o.v += x.v; o.q = (o.q || 0) + (x.q || 0); }
    }
    return [...m.values()].sort((p, q) => q.v - p.v).slice(0, TOP_GUARDA);
  }
  async function identificar(itens) {
    const mat = [], arr = [], fat = [], sdc = [], car = [], sem = [];
    for (const it of itens) {
      const nome = nomeArq(it.nome);
      if (nome.startsWith("~$")) continue;
      if (ehBaseMat(it.nome)) { mat.push({ it }); continue; }
      if (ehSaldo(it.nome)) { sdc.push({ it }); continue; }
      const tc = tipoCarteira(it.nome);
      if (tc) { car.push({ it, tipo: tc }); continue; }
      if (!/\.(csv|txt)$/i.test(nome) || /^DRE_/i.test(nome)) continue;
      // reconhece pelo nome antes de abrir (evita ler cabeçalho de todo CSV da pasta)
      if (!/arrecada|fatura|ciclo/i.test(norm(nome))) continue;
      let h; try { h = await cabecalho(await it.abrir()); } catch (e) { continue; }
      const c = h.cab;
      if (c.includes("valautenticado") && c.includes("datacredito")) {
        const iC = c.indexOf("datacredito"), cont = {};
        h.amostra.forEach((l) => { const d = data(l[iC]); if (d) cont[d.slice(0, 7)] = (cont[d.slice(0, 7)] || 0) + 1; });
        let mes = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0];
        const mn = /(\d{2})\.(\d{2})\s*-/.exec(nome);
        if (mn) mes = `20${mn[1]}-${mn[2]}`;
        if (mes) arr.push({ it, h, mes });
      } else if (c.includes("valorparcela") && c.includes("referenciadeleitura")) {
        const iR = c.indexOf("referenciadeleitura");
        const r0 = h.amostra.map((l) => refLeitura(l[iR])).find(Boolean);
        const mn = /(\d{1,2})-(\d{4})/.exec(nome);
        const ref = r0 || (mn ? `${mn[2]}-${p2(mn[1])}` : null);
        if (ref) fat.push({ it, h, ref });
      } else if (/acomp/i.test(norm(nome))) {
        // ex.: parte de um arquivo dividido sem a linha de cabeçalho: não dá para ler e o valor ficaria de fora
        sem.push(`${nome}: sem o cabeçalho do Acomp (VAL_AUTENTICADO, DATA_CREDITO…), não foi lido`);
      }
    }
    const maisRecente = (L, k) => { const m = new Map(); L.forEach((x) => { const o = m.get(k(x)); if (!o || (x.it.modificado || 0) > (o.it.modificado || 0)) m.set(k(x), x); }); return [...m.values()]; };
    // arrecadação: um mês pode vir em vários arquivos (ex.: "26.12 - Acomp. de Arrecadação R1" e "… R4"), que são somados;
    // o mesmo nome em duas pastas conta uma vez. Ficam os 7 meses mais recentes (média de dias de pagamento dos 6 últimos ciclos).
    const arrTodos = maisRecente(arr, (x) => x.mes + "|" + nomeArq(x.it.nome).toLowerCase());
    const mesesA = [...new Set(arrTodos.map((x) => x.mes))].sort().slice(-(REFS_DIAS + 1));
    const arrs = arrTodos.filter((x) => mesesA.includes(x.mes)).sort((a, b) => a.mes.localeCompare(b.mes));
    // fatura: um ciclo pode ter vários arquivos (somados); o mesmo nome em duas pastas conta uma vez
    const fats = maisRecente(fat, (x) => x.ref + "|" + nomeArq(x.it.nome).toLowerCase());
    const refs = [...new Set(fats.map((x) => x.ref))].sort().slice(-REFS_DIAS);
    return {
      mat: mat.sort((a, b) => (b.it.modificado || 0) - (a.it.modificado || 0))[0] || null,
      sdc: sdc.sort((a, b) => (b.it.modificado || 0) - (a.it.modificado || 0) || nomeArq(b.it.nome).localeCompare(nomeArq(a.it.nome)))[0] || null,
      arr: arrs, fat: fats.filter((x) => refs.includes(x.ref)).sort((a, b) => a.ref.localeCompare(b.ref)),
      // carteira executiva: o arquivo mais recente de cada tipo
      car: maisRecente(car, (x) => x.tipo),
      sem,
    };
  }

  // ---------------- cache (IndexedDB) ----------------
  const DB = "dre_arrec_clientes";
  function abreDb() {
    return new Promise((ok, falha) => {
      if (typeof indexedDB === "undefined") { falha(new Error("sem IndexedDB")); return; }
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("p");
      r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error);
    });
  }
  async function cache(modo, fn) {
    try {
      const db = await abreDb();
      return await new Promise((ok, falha) => {
        const tx = db.transaction("p", modo), s = tx.objectStore("p"), r = fn(s);
        tx.oncomplete = () => { db.close(); ok(r && r.result); }; tx.onerror = () => { db.close(); falha(tx.error); };
      });
    } catch (e) { return undefined; }
  }
  const ler = (k) => cache("readonly", (s) => s.get(k));
  const gravar = (k, v) => cache("readwrite", (s) => s.put(v, k));
  const limparExceto = (manter) => cache("readwrite", (s) => {
    const r = s.getAllKeys();
    r.onsuccess = () => r.result.forEach((k) => { if (!manter.has(k)) s.delete(k); });
    return null;
  });
  const assinatura = (it) => `${it.nome}|${it.tamanho || 0}|${it.modificado || 0}|v${VERSAO}`;

  // ---------------- Base de matrículas ----------------
  async function lerBaseMat(blob, aoProg) {
    const X = raiz.XlsxStream;
    if (!X) throw new Error("leitor de .xlsx não carregado");
    const zip = await X.abrir(blob), sst = await X.lerTextosCompartilhados(zip), abas = await X.mapaAbas(zip);
    const aba = [...abas.keys()][0];
    const cl = ["-"], cu = ["-"], idx = (L, v) => { v = String(v == null || v === "" ? "-" : v).trim(); let i = L.indexOf(v); if (i < 0) { L.push(v); i = L.length - 1; } return i; };
    const ligs = [], cods = [], ecos = [], nomes = [];
    let col = null;
    await X.lerAba(zip, aba, sst, (c) => {
      if (!col) {
        const m = {}; c.forEach((v, i) => { if (v != null) m[norm(v)] = i; });
        if (m.numligacao == null || m.superintendencia == null) return;
        col = { l: m.numligacao, s: m.superintendencia, c: m.macroclustermacrocluster, k: m.macroclustercurvacliente, e: m.ecototal, n: m.nomcliente };
        return;
      }
      const l = Math.round(num(c[col.l])), s = supDe(c[col.s]);
      if (!l || !s) return;
      ligs.push(l); ecos.push(col.e != null ? Math.max(0, Math.round(num(c[col.e]))) : 0);
      nomes.push(col.n != null && c[col.n] != null ? String(c[col.n]).replace(/\s+/g, " ").trim().slice(0, 48) : "");
      cods.push((s === "LESTE" ? 1 : 2) | (idx(cl, col.c != null ? c[col.c] : "-") << 2) | (idx(cu, col.k != null ? c[col.k] : "-") << 8));
    }, aoProg, 20);
    if (!col) throw new Error('a base de matrículas não tem as colunas NUM_LIGACAO e SUPERINTENDENCIA');
    const ord = ligs.map((_, i) => i).sort((a, b) => ligs[a] - ligs[b]);
    const L = new Float64Array(ord.length), C = new Uint16Array(ord.length), E = new Uint32Array(ord.length);
    ord.forEach((o, i) => { L[i] = ligs[o]; C[i] = cods[o]; E[i] = ecos[o]; });
    // nomes numa string só (uma linha por ligação, na mesma ordem): lidos só para os clientes das listas
    return { ligs: L, cods: C, ecos: E, carteiras: cl, curvas: cu, nomes: ord.map((o) => nomes[o].replace(/\n/g, " ")).join("\n") };
  }
  function consulta(mat) {
    const { ligs, cods, ecos, carteiras, curvas } = mat;
    return (lig) => {
      let lo = 0, hi = ligs.length - 1;
      while (lo <= hi) {
        const m = (lo + hi) >> 1, v = ligs[m];
        if (v === lig) { const c = cods[m]; return { s: (c & 3) === 1 ? "LESTE" : "INTERIOR", c: carteiras[(c >> 2) & 63], k: curvas[c >> 8], e: ecos ? ecos[m] : null }; }
        if (v < lig) lo = m + 1; else hi = m - 1;
      }
      return null;
    };
  }

  // ---------------- Saldo de contas vencido ----------------
  // Guarda só as ligações da Base_Mat (Leste e Interior) com saldo: [ligação, saldo, contas, multa, juros]
  async function lerSaldo(blob, busca, aoProg) {
    const X = raiz.XlsxStream;
    if (!X) throw new Error("leitor de .xlsx não carregado");
    const zip = await X.abrir(blob), sst = await X.lerTextosCompartilhados(zip), abas = await X.mapaAbas(zip);
    const out = [];
    let col = null;
    await X.lerAba(zip, [...abas.keys()][0], sst, (c) => {
      if (!col) {
        const m = {}; c.forEach((v, i) => { if (v != null) m[norm(v)] = i; });
        if (m.numligacao == null || m.saldototal == null) return;
        col = { l: m.numligacao, s: m.saldototal, q: m.contasporcliente, mu: m.sumvalormulta, ju: m.sumvalorjuros };
        return;
      }
      const l = Math.round(num(c[col.l])), s = num(c[col.s]);
      if (!l || !(s > 0.005) || !busca(l)) return;
      const v = (i) => (i == null ? 0 : Math.round(num(c[i]) * 100) / 100);
      out.push([l, Math.round(s * 100) / 100, col.q == null ? 0 : Math.round(num(c[col.q])), v(col.mu), v(col.ju)]);
    }, aoProg, 8);
    if (!col) throw new Error("sem as colunas NUM_LIGACAO e Saldo_total");
    return out;
  }
  // ---------------- Carteira Executiva ----------------
  // nomes em MAIÚSCULAS viram "Nome Sobrenome"; guarda [ligação, responsável] só das ligações da Base_Mat
  const nomeProprio = (s) => (/[a-zà-ú]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s(.\-])([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase()));
  async function lerCarteira(blob, tipo, busca, aoProg) {
    const X = raiz.XlsxStream;
    if (!X) throw new Error("leitor de .xlsx não carregado");
    const zip = await X.abrir(blob), sst = await X.lerTextosCompartilhados(zip), abas = await X.mapaAbas(zip);
    const nomes = [...abas.keys()], aba = nomes.find((n) => norm(n) === "carteira") || nomes[0];
    // cabeçalho esperado; se o nome mudar, vale a coluna combinada (A/D, B/C, A/C)
    const ESP = { g: [["matricula"], ["executivo"], 0, 3], j: [["matriculaindividual", "matricula"], ["analistas", "analista"], 1, 2], p: [["numligacao", "matricula"], ["faturao"], 0, 2] }[tipo];
    const out = [];
    let col = null;
    await X.lerAba(zip, aba, sst, (c) => {
      if (!col) {
        const m = {}; c.forEach((v, i) => { if (v != null) m[norm(v)] = i; });
        const a = ESP[0].map((k) => m[k]).find((i) => i != null), b = ESP[1].map((k) => m[k]).find((i) => i != null);
        if (a == null && b == null && !c.some((v) => v != null && /matr|liga|faturao|executivo|analista/i.test(norm(v)))) return;
        col = { l: a != null ? a : ESP[2], r: b != null ? b : ESP[3] };
        return;
      }
      const l = Math.round(num(c[col.l])), r = String(c[col.r] == null ? "" : c[col.r]).replace(/\s+/g, " ").trim();
      if (!l || !r || /^(sem agrupamento|erro\b)/i.test(r) || !busca(l)) return;
      out.push([l, tipo === "p" ? r : nomeProprio(r)]);
    }, aoProg, 8);
    if (!col) throw new Error("não encontrei a coluna da matrícula");
    return out;
  }
  // faturão da Pública abreviado para a tela: "99 - SECRETARIA DE EDUCAÇÃO SÃO GONÇALO" -> "99 · Sec. Educação SG" (cidades com as siglas da Localidade)
  /* mesma função em carteira.js dos painéis Anl_Pagantes e Anl_Condominos */
  function abrevFaturao(s) {
    s = String(s || "").replace(/\s+/g, " ").trim(); if (!s) return "";
    const m = /^(\d+)\s*-\s*(.*)$/.exec(s), cod = m ? m[1] : "", r0 = m ? m[2] : s;
    const sa = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    // faturões estaduais (Bloco 1): sigla do órgão em vez do nome longo
    const EST = {SECRETARIADEESTADOEDUCACAOUENAOCOMPARTILHADA: "SEEDUC UE", DEGASE: "DEGASE", IMOVEISDASMERJUSADOSPELASEEDUCCOMPARTILHADA: "SEEDUC Imóveis SME", POLICIAMILITARDOESTADORJ: "PMERJ", POLICIACIVILDOESTADORJ: "PCERJ", SECRETARIAESTADUALDESAUDE: "SES", RIOPREVIDENCIA: "Rioprevidência", SECRETARIADEESTDEAGRICULEPECUARIA: "Sec. Est. Agricultura", SECRETARIADEESTADODECULTURA: "Sec. Est. Cultura", FUNARJ: "FUNARJ", SECDEESTADODEADMINISTPENITENCIARIA: "SEAP", FUNDACAOSANTACABRINI: "Fund. Santa Cabrini", TRIBUNALDEJUSTICADOESTADODORJ: "TJRJ", DERRJ: "DER-RJ", SECRETARIADEESTADODACASACIVIL: "Casa Civil", DETRANRJ: "DETRAN-RJ", SUBSECRETARIAMILITARDACASACIVIL: "Subsec. Militar Casa Civil", UERJADMCENTRAL2TESOURO: "UERJ Adm. 2", UENF: "UENF", FAETEC: "FAETEC", CEPERJ: "CEPERJ", SECRETARIADEESTADODETURISMO: "Sec. Est. Turismo", MINISTERIOPUBLICODORIODEJANEIRO: "MPRJ", FUNDACAOLEAOXIII: "Fund. Leão XIII", SECDEESTASSISTSOCIALEDIRHUMANOS: "Sec. Est. Assist. Social", FUNDACAOPARAAINFANCIAEADOLESCENCIA: "FIA", INEA: "INEA", DEFENSORIAPUBLICADORJ: "DPRJ", SUDERJ: "SUDERJ", CORPODEBOMBEIROSDORJ: "CBMERJ", EMOP: "EMOP", PESAGRORIO: "PESAGRO", EMATERRIO: "EMATER", RIOTRILHOS: "Riotrilhos", CEDAEPROPRIO: "CEDAE", SAUDECONTRATODEGESTAO: "SES Contr. Gestão", SECRETARIADEESTADOEDUCACAOUNIDADEADM: "SEEDUC Adm.", UERJADMCENTRAL1FIDC: "UERJ Adm. 1", FUNDACAOSAUDE: "Fund. Saúde RJ", CEASA: "CEASA", CEHAB: "CEHAB"};
    const est = EST[sa(r0).replace(/[^A-Z0-9]/g, "")];
    if (est) return (cod ? cod + " · " : "") + est;
    let r = " " + sa(r0).replace(/[.\-–]/g, " ").replace(/\s+/g, " ") + " ";
    const T = [
      [/ (DO )?(MUNICIPIO|CIDADE) (DE |DO )?RIO DE JANEIRO | RIO DE JANEIRO | (DO )?RJ /g, " RJ "], [/ (DE |DA )?SAO GONCALO | (DE )?SG /g, " SG "], [/ (DE )?MARICA /g, " MAR "], [/ (DE )?ITABORAI /g, " ITA "],
      [/ (DE )?TANGUA /g, " TAN "], [/ (DE )?SAQUAREMA /g, " SAQ "], [/ (DE )?NITEROI /g, " NIT "],
      [/ SECRETARIAS /g, " SECRETARIAS# "], [/ (SECRETARIA|SEC) (MUNICIPAL |MUN )?(DE |DA |DO |DOS |DAS )?/g, " SEC# "],
      [/ PREFEITURA (MUNICIPAL )?(DE )?| PREF (MUNICIPAL )?(DE )?/g, " PREF# "], [/ FUNDO MUNICIPAL (DE )?/g, " FUNDO# MUN# "],
      [/ MUNICIPIO (DE )?/g, " MUN# "], [/ AGRUPAMENTO /g, " AGRUP# "], [/ ASSI(STENCIA)? SOCIAL /g, " ASSIST# SOCIAL "],
      [/ DESENVOLVIMENTO /g, " DESENV# "], [/ ADMINISTRACAO /g, " ADM# "], [/ INSTITUTO /g, " INST# "], [/ COMPANHIA /g, " CIA# "],
      [/ CENTRO DE REFER(ENCIA)? /g, " CENTRO REF# "], [/ (DE|DA|DO|DOS|DAS|E) /g, " "],
    ];
    let a; do { a = r; T.forEach(([re, b]) => { r = r.replace(re, b); }); } while (a !== r);
    const SIG = new Set(["SG", "MAR", "ITA", "TAN", "SAQ", "RJ", "NIT", "CRE", "SEOP", "CODEMAR", "SEGOVI", "ACOSAL", "CEOM", "SA", "I", "II", "III", "IV"]);
    const AC = { SAUDE: "Saúde", EDUCACAO: "Educação", PUBLICA: "Pública", ESPORTE: "Esporte", SEGURANCA: "Segurança", CONSERVACAO: "Conservação", PROTECAO: "Proteção",
      BASICA: "Básica", COMUNICACAO: "Comunicação", HABITACAO: "Habitação", LICITACAO: "Licitação", ECONOMIA: "Economia", SOLIDARIA: "Solidária", PREVIDENCIA: "Previdência",
      SUSTENTAVEL: "Sustentável", CAMARA: "Câmara", SERVICOS: "Serviços", SERV: "Serv.", ESPEC: "Esp.", SOC: "Soc.", INTEGRIDADE: "Integridade", CEMITERIO: "Cemitério", FAMILIA: "Família", PROGR: "Progr.", SERVICO: "Serviço", ASSISTENCIA: "Assistência", ASSOCIACAO: "Assoc.", COMUNITARIA: "Comunitária", MUNICIPAL: "Mun." };
    const out = r.trim().split(" ").filter(Boolean).map((w) => {
      if (w.endsWith("#")) { const b = w.slice(0, -1); return b.charAt(0) + b.slice(1).toLowerCase() + (["SECRETARIAS", "FUNDO", "CENTRO"].includes(b) ? "" : "."); }
      if (SIG.has(w) || /\d/.test(w)) return w;
      if (AC[w]) return AC[w];
      return w.charAt(0) + w.slice(1).toLowerCase();
    }).join(" ");
    return (cod ? cod + " · " : "") + out;
  }
  // texto do responsável: "Isabella Celio" (GC Privado) · "Jurídico: Rebeca Caroline" · "Faturão 99 - SECRETARIA…" (Pública)
  function executivo(res, l) {
    const x = res && res.ex && res.ex[l];
    if (!x) return null;
    return { g: x[0] || "", j: x[1] || "", p: x[2] || "",
      txt: [x[0], x[1] && "Jurídico: " + x[1], x[2] && "Faturão " + abrevFaturao(x[2])].filter(Boolean).join(" · "),
      longo: [x[0], x[1] && "Jurídico: " + x[1], x[2] && "Faturão " + x[2]].filter(Boolean).join(" · ") };
  }
  // dias corridos entre duas datas "aaaa-mm-dd" (b - a)
  const dias = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5);
  // "Saldo de contas - Vencido 10.12.xlsx" -> "10/12"
  const dataSaldo = (nome) => { const m = /(\d{1,2})[.\-/](\d{1,2})(?:[.\-/](\d{2,4}))?\s*\.xlsx$/i.exec(nomeArq(nome)); return m ? `${p2(m[1])}/${p2(m[2])}` : ""; };

  // ---------------- Arrecadação por cliente (um mês) ----------------
  // dia: "SUP|aaaa-mm-dd|carteira|curva|bloco" -> [valor, faturas, clientes, economias], de TODOS os pagamentos com valor
  // (qualquer situação: quitada, duplicado, conta cancelada…), como a aba ARREC da Arrecadação Diária (diferença ~0,4%).
  async function lerArrecadacao(blob, h, mes, busca, aoBytes, bloco, comPagos) {
    const c = h.cab, ix = (n) => c.indexOf(n);
    const iL = ix("nligacao"), iMes = ix("mes"), iAno = ix("ano"), iDc = ix("datacredito"), iVa = ix("valautenticado"), iCli = ix("cliente"), iS = ix("situacaopagto"),
      iZ = ix("zonalocalidade"), iU = ix("utilizacaosubcateg"), iVe = ix("vencimento");
    if ([iL, iMes, iAno, iDc, iVa, iS].some((i) => i < 0)) throw new Error("o Acompanhamento de Arrecadação não tem as colunas esperadas");
    const soma = new Map(), nomes = new Map(), qtd = new Map(), pg = {}, extra = new Map(), dc = {};
    const dia = {}, cliDia = {};
    // perfil de pagamento (só nos meses recentes): atraso = crédito − vencimento, por superintendência e carteira
    const perf = {}, perfQ = {}, perfLs = {}, virada = {}, esc = new Map(); // perfQ: faturas pagas por faixa; perfLs: ligações distintas por faixa
    const dias1 = new Map(); // ligação -> [1º dia, último dia] de crédito no mês (taxas de recuperação natural)
    await lerCsv(blob, h, (f) => {
      const va = num(f[iVa]);
      if (!(va > 0)) return;
      const l = Math.round(num(f[iL])), x = busca(l);
      if (!x) return; // fora das superintendências da base de matrículas
      const dCred = data(f[iDc]);
      if (bloco && dCred.slice(0, 7) === mes) {
        const k = `${x.s}|${dCred}|${x.c}|${x.k}|${bloco || "1"}`, a = dia[k] || (dia[k] = [0, 0, 0, 0]);
        a[0] += va; a[1]++;
        const S = cliDia[k] || (cliDia[k] = new Set());
        if (!S.has(l)) { S.add(l); a[2]++; a[3] += x.e || 0; }
      }
      if (!VALIDO.has(String(f[iS]).trim().toLowerCase())) return;
      if (bloco && iVe >= 0 && dCred.slice(0, 7) === mes) {
        const dv = data(f[iVe]);
        if (dv) {
          const at = dias(dv, dCred), kp = x.s + "|" + x.c;
          const hp = perf[kp] || (perf[kp] = new Array(73).fill(0));
          const ih = at < -10 ? 71 : at > 60 ? 72 : at + 10;
          hp[ih] += va; (perfQ[kp] || (perfQ[kp] = new Array(73).fill(0)))[ih]++;
          // ligações distintas: 8 faixas do detalhe, 4 cores da barra e o total (uma ligação pode cair em mais de uma faixa)
          const fx = ih === 71 ? 0 : ih <= 9 ? 1 : ih === 10 ? 2 : ih <= 15 ? 3 : ih <= 20 ? 4 : ih <= 40 ? 5 : ih <= 70 ? 6 : 7;
          const LS = perfLs[kp] || (perfLs[kp] = Array.from({ length: 13 }, () => new Set()));
          LS[fx].add(l); LS[fx <= 2 ? 8 : fx === 3 ? 9 : fx <= 5 ? 10 : 11].add(l); LS[12].add(l);
          const vm = dv.slice(0, 7), vr = virada[kp] || (virada[kp] = [0, 0, 0]); // [vence no mês, vencida antes, vence depois]
          vr[vm === mes ? 0 : vm < mes ? 1 : 2] += va;
          if (vm <= mes) { const s = esc.get(l) || [0, 0, 0]; if (vm < mes) { s[0] += va; s[1]++; } else s[2] += va; esc.set(l, s); }
        }
      }
      if (data(f[iDc]).slice(0, 7) === mes) {
        soma.set(l, (soma.get(l) || 0) + va); qtd.set(l, (qtd.get(l) || 0) + 1);
        if (comPagos) { const dd = +dCred.slice(8, 10), e = dias1.get(l); if (!e) dias1.set(l, [dd, dd]); else { if (dd < e[0]) e[0] = dd; if (dd > e[1]) e[1] = dd; } }
        if (!nomes.has(l) && iCli >= 0) nomes.set(l, consertaNome(f[iCli]));
        if (!extra.has(l)) extra.set(l, [semCodigo(f[iZ]), semCodigo(f[iU])]);
      }
      if (CARTEIRAS_NP.test(x.c)) {
        const ref = `${String(f[iAno]).trim()}-${p2(String(f[iMes]).trim())}`;
        // referência paga e mês do crédito: "2026-11@2026-12" = ref. 11 paga com crédito em dezembro
        const d = data(f[iDc]), mc = d.slice(0, 7), L = pg[l] || (pg[l] = []), k = `${ref}@${mc}`;
        if (!L.includes(k)) L.push(k);
        // data do primeiro crédito de cada referência (média de dias de pagamento)
        if (d) { const D = dc[l] || (dc[l] = {}); if (!D[ref] || d < D[ref]) D[ref] = d; }
      }
    }, aoBytes);
    const top = { LESTE: [], INTERIOR: [] };
    for (const [l, v] of soma) { const x = busca(l); top[x.s].push({ l, v }); }
    for (const s of Object.keys(top)) {
      top[s] = top[s].sort((a, b) => b.v - a.v).slice(0, TOP_GUARDA).map((o) => { const x = busca(o.l); const e = extra.get(o.l) || ["", ""]; return { l: o.l, n: nomes.get(o.l) || "", c: x.c, k: x.k, e: x.e, z: e[0], u: e[1], v: Math.round(o.v * 100) / 100, q: qtd.get(o.l) }; });
    }
    for (const a of Object.values(dia)) a[0] = Math.round(a[0] * 100) / 100;
    // quem pagou no mês (lista de ligações em diferenças, leve no cache) e o nome de quem pagou R$ 200 ou mais
    let pagos = null, nm = null;
    if (comPagos) {
      const ls = [...soma.keys()].sort((a, b) => a - b); pagos = ls.map((l, i) => (i ? l - ls[i - 1] : l));
      // dias do 1º e do último crédito, alinhados com "pagos" (2 números pequenos por ligação)
      pagos = { d: pagos, p: ls.map((l) => (dias1.get(l) || [0])[0]), u: ls.map((l) => (dias1.get(l) || [0, 0])[1]) };
      nm = {}; for (const [l, v] of soma) if (v >= 200 && nomes.get(l)) nm[l] = nomes.get(l).slice(0, 48);
    }
    if (!bloco) return { mes, top, pg, dc, dia, pagos, nm };
    // "escorregou": no mesmo mês pagou conta vencida em mês anterior E a conta do mês (pagou duas)
    const escStats = {}, escorrega = [];
    for (const [l, s] of esc) {
      if (!(s[0] > 0 && s[2] > 0)) continue;
      const x = busca(l), kp = x.s + "|" + x.c, e = escStats[kp] || (escStats[kp] = [0, 0]);
      e[0]++; e[1] += s[0];
      if (s[0] >= 1000) escorrega.push([l, Math.round(s[0] * 100) / 100, s[1], Math.round(s[2] * 100) / 100, nomes.get(l) || ""]);
    }
    const perfL = {}; for (const [kp, LS] of Object.entries(perfLs)) perfL[kp] = LS.map((s) => s.size);
    return { mes, top, pg, dc, dia, perf, perfQ, perfL, virada, escStats, escorrega, pagos, nm };
  }

  // ---------------- Fatura de ciclo (uma referência, um arquivo) ----------------
  async function lerFatura(blob, h, busca, aoBytes) {
    const c = h.cab, ix = (n) => { const i = c.indexOf(n); return i >= 0 ? i : c.findIndex((x) => x.endsWith(n)); };
    const iL = ix("ndaligacao") >= 0 ? ix("ndaligacao") : ix("ligacao"), iV = ix("valorparcela"), iVe = ix("datadevencimento"), iN = ix("nomecliente"), iSc = ix("situacaoconta"),
      iLo = ix("nomedalocalidade"), iCa = ix("categoria"), iRu = ix("rubrica");
    const falta = [["N. da Ligacao", iL], ["Valor Parcela", iV], ["Data de Vencimento", iVe]].filter((x) => x[1] < 0).map((x) => x[0]);
    if (falta.length) throw new Error(`sem a coluna ${falta.join(", ")}`);
    const ft = {};
    // ";" dentro do endereço (arquivo sem aspas) empurra as colunas: as que vêm depois do endereço são lidas
    // contando do fim da linha.
    const nCab = c.length, iEnd = Math.max(ix("enderecoligacao"), ix("nomedobairro"), ix("desccomplemento"), ix("nomelogradouro"));
    await lerCsv(blob, h, (f0) => {
      let f = f0;
      if (f0.length > nCab && iEnd >= 0) { const d = f0.length - nCab; f = f0.slice(0, iEnd + 1).concat(f0.slice(iEnd + 1 + d)); }
      const l = Math.round(num(f[iL])), x = busca(l);
      if (!x || !CARTEIRAS_NP.test(x.c)) return;
      if (iSc >= 0 && f[iSc] && norm(f[iSc]) !== "liberada") return;
      const o = ft[l] || (ft[l] = [0, "", iN >= 0 ? consertaNome(f[iN]) : "", semCodigo(f[iLo]), semCodigo(f[iCa]), 0]);
      o[0] += num(f[iV]);
      // "Crédito/Débito de arrecadação": saldo da conta anterior levado para esta (a anterior fica "Quitada a Menor")
      if (iRu >= 0 && norm(f[iRu]).includes("debitodearrecadacao")) o[5] = (o[5] || 0) + num(f[iV]);
      const v = data(f[iVe]); if (v > o[1]) o[1] = v;
    }, aoBytes);
    return ft;
  }

  // bloco (região) do arquivo: "… Acomp. de Arrecadação R4.csv" -> "4"; sem sufixo, "1"
  const blocoDe = (nome) => { const m = /\bR\s*(\d)\b[^/]*$/i.exec(nomeArq(nome)); return m ? m[1] : "1"; };

  // ---------------- Atualização parcial da Arrecadação Diária pelo Acomp. de Arrecadação ----------------
  // A Arrecadação Diária manda até o último dia completo dela. O primeiro dia em que o Acomp passa a Diária em mais de 2%
  // (e de R$ 20 mil) marca onde a Diária ficou incompleta: daí em diante, por superintendência, valem os totais do Acomp
  // (valor, faturas, clientes e economias; reajuste = valor, como na planilha no mês corrente).
  // Metas, orçamento, repasse, Desconto SAC, notas e perfil de pagamento continuam só da Diária.
  // Devolve null quando o Acomp não traz nada além da Diária.
  function completarDiaria(base, res) {
    if (!base || !base.ARREC || !res || !res.dia || !Object.keys(res.dia).length) return null;
    const linhas = base.ARREC.linhas, CAL = (base.CAL && base.CAL.dias) || {};
    const sa = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
    // carteira/curva da Base_Mat escritas como na planilha (ignora acento e caixa)
    const dims = [{}, {}];
    for (const k of Object.keys(linhas)) { const p = k.split("|"); dims[0][sa(p[3])] = p[3]; dims[1][sa(p[4])] = p[4]; }
    const nomesNovos = {};
    const dimDe = (i, v) => { const s = sa(v); if (dims[i][s] != null) return dims[i][s]; const u = String(v).trim().toUpperCase(); nomesNovos[u] = String(v).trim(); return (dims[i][s] = u); };
    const porDia = (fonte, sup) => {
      const o = {};
      for (const [k, v] of Object.entries(fonte)) { const p = k.split("|"); if (p[0] === sup) o[p[1]] = (o[p[1]] || 0) + v[0]; }
      return o;
    };
    const novas = Object.assign({}, linhas), info = {};
    for (const sup of ["LESTE", "INTERIOR"]) {
      const D = porDia(linhas, sup), A = porDia(res.dia, sup);
      // só perto do fim da Diária (10 dias antes do último dia com mais de R$ 100 mil): meses antigos não disparam a troca
      const grandes = Object.keys(D).filter((d) => D[d] >= 100000).sort(), ult = grandes[grandes.length - 1];
      if (!ult) continue;
      const desde = new Date(ult + "T12:00:00Z"); desde.setUTCDate(desde.getUTCDate() - 10);
      const piso = desde.toISOString().slice(0, 10);
      const ini = Object.keys(A).sort().find((d) => d >= piso && A[d] - (D[d] || 0) > Math.max(0.02 * (D[d] || 0), 20000));
      if (!ini) continue;
      for (const k of Object.keys(novas)) { const p = k.split("|"); if (p[0] === sup && p[1] >= ini) delete novas[k]; }
      for (const [k, v] of Object.entries(res.dia)) {
        const p = k.split("|");
        if (p[0] !== sup || p[1] < ini) continue;
        const kk = `${sup}|${p[1]}|${CAL[p[1]] || 0}|${dimDe(0, p[2])}|${dimDe(1, p[3])}|${p[4]}`;
        const a = novas[kk] || (novas[kk] = [0, 0, 0, 0, 0]);
        a[0] += v[0]; a[1] += v[0]; a[2] += v[1]; a[3] += v[2]; a[4] += v[3];
      }
      const ant = Object.keys(D).filter((d) => d < ini).sort();
      info[sup] = { de: ini, diariaAte: ant[ant.length - 1] || null };
    }
    if (!Object.keys(info).length) return null;
    const arqs = ((res.arquivos && res.arquivos.arr) || []).slice().sort((a, b) => (a.mes < b.mes ? 1 : -1));
    const mesNovo = arqs.length ? arqs[0].mes : null;
    info.arquivos = arqs.filter((a) => a.mes === mesNovo);
    return { base: Object.assign({}, base, { ARREC: Object.assign({}, base.ARREC, { linhas: novas, nomes: Object.assign({}, nomesNovos, base.ARREC.nomes) }) }), info };
  }

  // ---------------- montar ----------------
  // Devolve um resumo pequeno: tops por mês e os candidatos a não pagantes, com faturas e referências pagas.
  async function montar(itens, aoProgresso) {
    const prog = aoProgresso || (() => {});
    prog("Procurando as bases por cliente...", 0);
    const id = await identificar(itens);
    if (!id.mat) throw new Error("não encontrei a base de matrículas (arquivo \"Base_Mat….xlsx\" ou Excel numa pasta com \"Matrículas\" no nome)");
    const tarefas = [id.mat, ...(id.sdc ? [id.sdc] : []), ...id.car, ...id.arr, ...id.fat];
    const total = tarefas.reduce((a, x) => a + (x.it.tamanho || 1), 0);
    let feito = 0;
    const avanca = (rot, tam) => (lidos, t) => prog(rot, Math.min(0.99, (feito + (tam || 1) * (lidos / (t || 1))) / total));
    const manter = new Set();

    const kMat = "mat|" + assinatura(id.mat.it);
    manter.add(kMat);
    const kNm = "matnm|" + assinatura(id.mat.it);
    manter.add(kNm);
    let mat = await ler(kMat);
    // os nomes ficam numa chave à parte (pesada): base antiga sem nomes é relida uma vez
    if (!mat || !(await ler(kNm + "|ok"))) {
      mat = await lerBaseMat(await id.mat.it.abrir(), avanca("Lendo a base de matrículas (só na primeira vez ou quando ela mudar)...", id.mat.it.tamanho));
      const nm = mat.nomes; delete mat.nomes;
      await gravar(kMat, mat); await gravar(kNm, nm); await gravar(kNm + "|ok", 1);
    }
    manter.add(kNm + "|ok");
    feito += id.mat.it.tamanho || 1;
    const busca = consulta(mat);

    const top = { LESTE: {}, INTERIOR: {} }, pg = {}, dc = {}, avisos = [...(id.sem || [])], falhou = new Set(), mesesArr = [], dia = {};
    let saldo = null;
    if (id.sdc) {
      const k = `sdc|${assinatura(id.sdc.it)}|${kMat}`;
      manter.add(k);
      saldo = await ler(k);
      if (!saldo) {
        try { saldo = await lerSaldo(await id.sdc.it.abrir(), busca, avanca("Lendo o saldo de contas vencido...", id.sdc.it.tamanho)); await gravar(k, saldo); }
        catch (e) { avisos.push(`${nomeArq(id.sdc.it.nome)}: ${e.message || e}`); saldo = null; }
      }
      feito += id.sdc.it.tamanho || 1;
    }
    const carteira = {}; // ligação -> [GC Privado, Judicial, Pública]
    const carLidos = [];
    for (const x of id.car) {
      const k = `car|${assinatura(x.it)}|${kMat}`;
      manter.add(k);
      let r = await ler(k);
      if (!r) {
        try { r = await lerCarteira(await x.it.abrir(), x.tipo, busca, avanca("Lendo a carteira executiva...", x.it.tamanho)); await gravar(k, r); }
        catch (e) { avisos.push(`${nomeArq(x.it.nome)}: ${e.message || e}`); feito += x.it.tamanho || 1; continue; }
      }
      feito += x.it.tamanho || 1;
      const pos = { g: 0, j: 1, p: 2 }[x.tipo];
      for (const [l, nome] of r) { const c = carteira[l] || (carteira[l] = ["", "", ""]); if (!c[pos]) c[pos] = nome; }
      carLidos.push({ tipo: x.tipo, nome: x.it.nome, modificado: x.it.modificado });
    }
    // totais diários (atualização parcial da Diária) só do mês vigente e do anterior: os meses antigos seguem no cache como estão
    const agora = new Date(), mesVig = `${agora.getFullYear()}-${p2(agora.getMonth() + 1)}`, mesAntVig = mesAnt(mesVig), mesAnt2Vig = mesAnt(mesAntVig);
    const perfil = {}, perfilQ = {}, perfilL = {}, virada = {}, escStats = {}, escL = new Map(), perfilMeses = [];
    // lista para fechar a meta: quem pagou em cada um dos 4 meses mais recentes (o vigente e os 3 anteriores)
    const mesAnt3Vig = mesAnt(mesAnt2Vig), pagouMes = {}, nomeLig = {}, diasMes = {};
    for (const a of id.arr) {
      const k = `arr|${assinatura(a.it)}|${kMat}`;
      manter.add(k);
      const comDia = a.mes === mesVig || a.mes === mesAntVig || a.mes === mesAnt2Vig, comPagos = comDia || a.mes === mesAnt3Vig;
      let r = await ler(k);
      if (r && comDia && (!r.dia || !r.perf || !r.perfL)) r = null; // lido antes desta versão: relê só este arquivo (totais diários e perfil)
      if (r && comPagos && !(r.pagos && r.pagos.d)) r = null; // idem: quem pagou no mês e em que dias (lista para fechar a meta)
      if (!r) {
        try { r = await lerArrecadacao(await a.it.abrir(), a.h, a.mes, busca, avanca(`Lendo a arrecadação por cliente de ${a.mes.slice(5)}/${a.mes.slice(0, 4)}...`, a.it.tamanho), comDia ? blocoDe(a.it.nome) : null, comPagos); await gravar(k, r); }
        catch (e) { avisos.push(`${nomeArq(a.it.nome)}: ${e.message || e}`); feito += a.it.tamanho || 1; continue; }
      }
      feito += a.it.tamanho || 1;
      // vários arquivos do mesmo mês: junta os maiores pagantes de cada um (somando a mesma ligação)
      for (const s of Object.keys(top)) top[s][r.mes] = juntarTop(top[s][r.mes], r.top[s]);
      for (const [l, refs] of Object.entries(r.pg)) { const L = pg[l] || (pg[l] = []); refs.forEach((x) => { if (!L.includes(x)) L.push(x); }); }
      for (const [l, D] of Object.entries(r.dc || {})) { const A = dc[l] || (dc[l] = {}); for (const [ref, d] of Object.entries(D)) if (!A[ref] || d < A[ref]) A[ref] = d; }
      if (!mesesArr.includes(r.mes)) mesesArr.push(r.mes);
      // totais diários (atualização parcial da arrecadação): arquivos do mesmo mês somam (R1 + R4)
      if (comDia && r.perf) {
        if (!perfilMeses.includes(r.mes)) perfilMeses.push(r.mes);
        for (const [kp, h] of Object.entries(r.perf)) { const s = perfil[kp] || (perfil[kp] = new Array(73).fill(0)); h.forEach((v, i) => { s[i] += v; }); }
        for (const [kp, h] of Object.entries(r.perfL || {})) { const s = perfilL[kp] || (perfilL[kp] = new Array(13).fill(0)); h.forEach((v, i) => { s[i] += v; }); }
        for (const [kp, h] of Object.entries(r.perfQ || {})) { const s = perfilQ[kp] || (perfilQ[kp] = new Array(73).fill(0)); h.forEach((v, i) => { s[i] += v; }); }
        const V = virada[r.mes] || (virada[r.mes] = {}), E = escStats[r.mes] || (escStats[r.mes] = {});
        for (const [kp, v] of Object.entries(r.virada)) { const s = V[kp] || (V[kp] = [0, 0, 0]); v.forEach((x, i) => { s[i] += x; }); }
        for (const [kp, v] of Object.entries(r.escStats)) { const s = E[kp] || (E[kp] = [0, 0]); s[0] += v[0]; s[1] += v[1]; }
        for (const [l, at, n, noMes, nome] of r.escorrega) {
          const o = escL.get(l) || { l, n: nome, meses: [], at: 0, contas: 0 };
          if (!o.meses.includes(r.mes)) o.meses.push(r.mes);
          o.at += at; o.contas += n; if (!o.n) o.n = nome; escL.set(l, o);
        }
      }
      if (comPagos && r.pagos) {
        const S = pagouMes[r.mes] || (pagouMes[r.mes] = new Set()), Dm = diasMes[r.mes] || (diasMes[r.mes] = new Map()); let l = 0;
        r.pagos.d.forEach((d, i) => { l += d; S.add(l); const p = r.pagos.p[i], u = r.pagos.u[i], e = Dm.get(l);
          if (!e) Dm.set(l, [p, u]); else { if (p < e[0]) e[0] = p; if (u > e[1]) e[1] = u; } });
        for (const [x, n] of Object.entries(r.nm || {})) if (!nomeLig[x]) nomeLig[x] = n;
      }
      if (comDia) for (const [kd, v] of Object.entries(r.dia || {})) { const s = dia[kd] || (dia[kd] = [0, 0, 0, 0]); for (let i = 0; i < 4; i++) s[i] += v[i]; }
    }
    const ft = {}; // ref -> lig -> [valor, venc, nome]
    for (const f of id.fat) {
      const k = `fat2|${assinatura(f.it)}|${kMat}`; // fat2: guarda o débito levado da conta anterior
      manter.add(k);
      let r = await ler(k);
      if (!r) {
        try { r = await lerFatura(await f.it.abrir(), f.h, busca, avanca(`Lendo a fatura do ciclo ${f.ref.slice(5)}/${f.ref.slice(0, 4)}...`, f.it.tamanho)); await gravar(k, r); }
        catch (e) { avisos.push(`${nomeArq(f.it.nome)}: ${e.message || e}`); falhou.add(f); feito += f.it.tamanho || 1; continue; }
      }
      feito += f.it.tamanho || 1;
      const T = ft[f.ref] || (ft[f.ref] = {});
      for (const [l, o] of Object.entries(r)) { const t = T[l] || (T[l] = [0, "", o[2], o[3], o[4], 0]); t[0] += o[0]; t[5] += o[5] || 0; if (o[1] > t[1]) t[1] = o[1]; if (!t[2]) t[2] = o[2]; if (!t[3]) t[3] = o[3]; if (!t[4]) t[4] = o[4]; }
    }
    // candidatos: carteiras do filtro com alguma fatura lida
    const cand = {};
    for (const [ref, T] of Object.entries(ft)) for (const [l, o] of Object.entries(T)) {
      const x = busca(+l);
      const c = cand[l] || (cand[l] = { n: o[2], c: x.c, k: x.k, e: x.e, s: x.s, z: o[3] || "", u: o[4] || "", pg: pg[l] || [], ft: {} });
      c.ft[ref] = [Math.round(o[0] * 100) / 100, o[1], Math.round((o[5] || 0) * 100) / 100];
      if (!c.n) c.n = o[2];
    }
    // média de dias de pagamento: para cada ciclo com fatura e pagamento, dias entre o vencimento da fatura e o
    // primeiro crédito daquela referência (positivo = pagou com atraso); média dos últimos 6 ciclos disponíveis
    for (const [l, c] of Object.entries(cand)) {
      const D = dc[l]; if (!D) continue;
      const det = Object.keys(c.ft).sort().filter((r) => c.ft[r][1] && D[r]).slice(-REFS_DIAS).map((r) => [r, c.ft[r][1], D[r], dias(c.ft[r][1], D[r])]);
      if (det.length) c.dp = [Math.round(det.reduce((a, x) => a + x[3], 0) / det.length), det];
    }
    if (saldo) for (const [l, s, q, mu, ju] of saldo) { const c = cand[l]; if (c) c.sd = [s, q, mu, ju]; }
    // responsável só das ligações que podem aparecer nas listas (candidatos e maiores pagantes): mantém o resultado leve
    const ex = {};
    const poe = (l) => { if (carteira[l] && !ex[l]) ex[l] = carteira[l]; };
    Object.keys(cand).forEach(poe);
    // clientes que escorregam: os 300 maiores valores atrasados pagos junto com a conta do mês (meses recentes)
    const escorregam = [...escL.values()].map((o) => { const x = busca(o.l) || {}; return Object.assign(o, { s: x.s, c: x.c, k: x.k, at: Math.round(o.at * 100) / 100 }); })
      .sort((a, b) => b.meses.length - a.meses.length || b.at - a.at).slice(0, 300);
    escorregam.forEach((o) => poe(o.l));
    // Lista para fechar a meta: não pagou no mês vigente (quem já pagou algo no mês deixa o resto para o mês seguinte),
    // pagou em pelo menos 1 dos 3 meses anteriores e tem de 1 a 6 contas vencidas por ligação. Régua por linha: R$ 3 mil na
    // Leste e R$ 1 mil no Interior. Faturão (Pública) entra inteiro, somando as ligações dele nessa condição.
    // "Desafiador": jurídico (Projuris/Judicial), pagamento irregular (pagou em menos da metade dos meses anteriores) ou 4 a 6 contas vencidas.
    const REGUA = { LESTE: 3000, INTERIOR: 1000 };
    const fechar = { LESTE: [], INTERIOR: [] }, proteger = { LESTE: [], INTERIOR: [] };
    const ant3 = [mesAnt3Vig, mesAnt2Vig, mesAntVig], nAnt = ant3.filter((m) => pagouMes[m]).length;
    const hojeIso = `${agora.getFullYear()}-${p2(agora.getMonth() + 1)}-${p2(agora.getDate())}`;
    if (saldo && pagouMes[mesVig]) {
      const grupos = new Map(), sdL = {};
      // faturão = 1 cliente: se qualquer unidade pagou no mês, o faturão já pagou e fica de fora inteiro
      const fatPagou = new Set(); for (const l of pagouMes[mesVig]) if (carteira[l] && carteira[l][2]) fatPagou.add(carteira[l][2]);
      for (const [l, s, q, mu, ju] of saldo) {
        if (pagouMes[mesVig].has(l) || !(q >= 1 && q <= 6)) continue;
        if (carteira[l] && carteira[l][2] && fatPagou.has(carteira[l][2])) continue;
        const x = busca(l); if (!x || !fechar[x.s]) continue;
        const fat = carteira[l] && carteira[l][2] ? carteira[l][2] : "";
        const chave = fat ? `F|${x.s}|${fat}` : `L|${l}`;
        const g = grupos.get(chave) || { s: x.s, fat, l, c: x.c, k: x.k, saldo: 0, multa: 0, juros: 0, contas: 0, maxQ: 0, ligs: 0, meses: new Set(), jur: false, mb: [] };
        g.saldo += s; g.multa += mu || 0; g.juros += ju || 0; g.contas += q; g.maxQ = Math.max(g.maxQ, q); g.ligs++;
        if (fat) g.mb.push([l, Math.round(s * 100) / 100, q]);
        ant3.forEach((m) => { if (pagouMes[m] && pagouMes[m].has(l)) g.meses.add(m); });
        if (/projuris/i.test(x.c) || (carteira[l] && carteira[l][1])) g.jur = true;
        grupos.set(chave, g);
        sdL[l] = 1;
      }
      for (const g of grupos.values()) {
        if (!g.meses.size || g.saldo < REGUA[g.s]) continue;
        const motivos = [];
        if (g.jur) motivos.push("jurídico");
        if (g.meses.size * 2 < nAnt) motivos.push(`pagou em ${g.meses.size} de ${nAnt} meses`); // menos da metade dos meses anteriores
        if (g.maxQ >= 4) motivos.push(`${g.maxQ} contas vencidas`);
        const dp = !g.fat && cand[g.l] && cand[g.l].dp ? cand[g.l].dp[0] : null;
        const r2 = (v) => Math.round(v * 100) / 100;
        fechar[g.s].push({ l: g.l, fat: g.fat, n: g.fat || nomeLig[g.l] || (cand[g.l] && cand[g.l].n) || "", c: g.c, k: g.k, saldo: r2(g.saldo), multa: r2(g.multa), juros: r2(g.juros),
          contas: g.contas, ligs: g.ligs, meses: ant3.filter((m) => g.meses.has(m)), jur: g.jur, des: motivos.length ? motivos : null, dp,
          mb: g.fat ? g.mb.sort((a, b) => b[1] - a[1]).map(([l, s, q]) => [l, nomeLig[l] || (cand[l] && cand[l].n) || "", s, q]) : null });
      }
      for (const s of Object.keys(fechar)) {
        fechar[s] = fechar[s].sort((a, b) => b.saldo - a.saldo).slice(0, 200); // ranking pelo valor vencido
        fechar[s].forEach((o) => { if (!o.fat) poe(o.l); });
      }
    }
    // Taxas de recuperação natural, medidas no mês anterior até o mesmo dia do mês de hoje (acompanham cada atualização):
    // natural = de quem pagou no mês retrasado e nada até o dia D do mês anterior, quantos pagaram depois de D;
    // repete = de quem já tinha pago algo até D, quantos pagaram de novo depois de D.
    const taxas = {};
    {
      const Dm = diasMes[mesAntVig], Sant = pagouMes[mesAnt2Vig];
      // dia de corte = último dia com crédito no Acomp do mês vigente (até hoje)
      let D = 0; for (const e of (diasMes[mesVig] || new Map()).values()) if (e[1] > D && e[1] <= agora.getDate()) D = e[1];
      if (!D) D = agora.getDate();
      if (Dm && Sant) for (const s of ["LESTE", "INTERIOR"]) {
        let base = 0, rec = 0, baseR = 0, rep = 0;
        for (const l of Sant) { const x = busca(l); if (!x || x.s !== s) continue; const e = Dm.get(l);
          if (!e || e[0] > D) { base++; if (e) rec++; } }
        for (const [l, e] of Dm) { if (e[0] > D) continue; const x = busca(l); if (!x || x.s !== s) continue; baseR++; if (e[1] > D) rep++; }
        taxas[s] = { natural: base ? rec / base : null, repete: baseR ? rep / baseR : null, base, baseR, dia: D, mes: mesAntVig };
      }
    }
    // Proteger o forecast: conta do mês vigente ainda a vencer (vencimento de hoje até o fim do mês), sem pagamento no mês,
    // de cliente que costuma pagar em dia (média de até 3 dias de atraso em 2 ciclos ou mais). Faturão soma as ligações.
    if (pagouMes[mesVig]) {
      const grupos = new Map();
      for (const [l, c] of Object.entries(cand)) {
        // conta que vence no mês, de qualquer referência: o grupo 65 (GC) é faturado no fim do mês,
        // então a conta que vence em dezembro vem da "Fatura de ciclo" de novembro
        let f = null;
        for (const o of Object.values(c.ft)) if (o && o[1] && o[1] >= hojeIso && o[1].slice(0, 7) === mesVig && o[0] > 0.5) f = f ? [f[0] + o[0], o[1] < f[1] ? o[1] : f[1]] : [o[0], o[1]];
        if (!f) continue;
        if (pagouMes[mesVig].has(+l) || !proteger[c.s]) continue;
        if (!c.dp || c.dp[1].length < 2 || c.dp[0] > 3) continue;
        const fat = carteira[l] && carteira[l][2] ? carteira[l][2] : "";
        const chave = fat ? `F|${c.s}|${fat}` : `L|${l}`;
        const g = grupos.get(chave) || { s: c.s, fat, l: +l, n: fat || c.n, c: c.c, k: c.k, v: 0, venc: f[1], ligs: 0, dp: c.dp[0], mb: [] };
        g.v += f[0]; g.ligs++; if (f[1] < g.venc) g.venc = f[1]; g.dp = Math.max(g.dp, c.dp[0]);
        if (fat) g.mb.push([+l, c.n || "", Math.round(f[0] * 100) / 100, f[1]]);
        grupos.set(chave, g);
      }
      for (const g of grupos.values()) if (g.v >= REGUA[g.s]) proteger[g.s].push(Object.assign(g, { v: Math.round(g.v * 100) / 100, mb: g.fat ? g.mb.sort((a, b) => b[2] - a[2]) : null }));
      for (const s of Object.keys(proteger)) {
        proteger[s] = proteger[s].sort((a, b) => b.v - a.v).slice(0, 60);
        proteger[s].forEach((o) => { if (!o.fat) poe(o.l); });
      }
    }
    // nome do cliente pela Base_Mat (NOM_CLIENTE) para quem ficou sem nome nas listas de fechar a meta e proteger o forecast
    {
      const falta = [];
      for (const s of Object.keys(fechar)) for (const o of fechar[s].concat(proteger[s])) {
        if (!o.fat && !o.n) falta.push([o, "n", o.l]);
        (o.mb || []).forEach((m) => { if (!m[1]) falta.push([m, 1, m[0]]); });
      }
      if (falta.length) {
        const txt = await ler(kNm);
        if (txt) {
          const nomesM = txt.split("\n"), L = mat.ligs;
          const idxDe = (lig) => { let lo = 0, hi = L.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m] === lig) return m; if (L[m] < lig) lo = m + 1; else hi = m - 1; } return -1; };
          for (const [o, k, l] of falta) { const i = idxDe(+l); if (i >= 0 && nomesM[i]) o[k] = nomesM[i]; }
        }
      }
    }
    for (const s of Object.keys(top)) for (const L of Object.values(top[s])) (L || []).forEach((x) => poe(x.l));
    limparExceto(manter);
    prog("Pronto", 1);
    return {
      versao: VERSAO, geradoEm: new Date().toISOString(),
      arquivos: {
        mat: { nome: id.mat.it.nome, modificado: id.mat.it.modificado },
        arr: id.arr.map((a) => ({ mes: a.mes, nome: a.it.nome, modificado: a.it.modificado })),
        sdc: id.sdc && saldo ? { nome: id.sdc.it.nome, modificado: id.sdc.it.modificado, data: dataSaldo(id.sdc.it.nome) } : null,
        fat: id.fat.filter((f) => !falhou.has(f)).map((f) => ({ ref: f.ref, nome: f.it.nome, modificado: f.it.modificado })),
        car: carLidos,
      },
      top, cand, avisos, mesesArr, ex, dia,
      perfil: { meses: perfilMeses.sort(), porCarteira: perfil, qtdCarteira: perfilQ, ligCarteira: perfilL, virada, escStats, escorregam },
      fechar: { lista: fechar, proteger, regua: REGUA, taxas, mesesPg: ant3.filter((m) => pagouMes[m]), mes: mesVig, temMes: !!pagouMes[mesVig], hoje: hojeIso },
    };
  }

  // ---------------- rankings ----------------
  function topPagantes(res, sup, mes, n) {
    const L = res && res.top[sup] && res.top[sup][mes];
    return L ? L.slice(0, n || 5) : null;
  }
  // hoje: "aaaa-mm-dd". Débito vencido em aberto: faturas das referências M-1 e M (Fatura de ciclo) vencidas até
  // ontem e SEM pagamento daquela referência em nenhum Acomp. de Arrecadação lido (crédito em qualquer mês até hoje).
  // O valor do cliente é a soma dessas faturas em aberto.
  // situação de um cliente (ligação) nas referências M-1 e M: débito vencido em aberto, faturas e meses com pagamento
  function cliente(res, l, mes, hoje) {
    const c = res && res.cand[l];
    if (!c) return null;
    const refs = [mesAnt(mes), mes];
    const pago = (r) => c.pg.some((k) => k.startsWith(r + "@") && k.slice(-7) <= hoje.slice(0, 7));
    // conta "Quitada a Menor" no SCAE: o cliente pagou parte e a diferença foi cobrada na conta seguinte (linha
    // "Crédito/Débito de arrecadação" positiva na Fatura de ciclo seguinte). A diferença vence com a nova conta, então
    // a conta antiga não conta como vencida. (O pagamento parcial nem sempre aparece no Acomp com a referência da conta.)
    // a diferença não pode passar do valor da conta: se passar, veio de outra conta mais antiga
    const transf = (r) => { const s = c.ft[mesSeg(r)], x = c.ft[r]; return !!(s && x && s[2] > 0.5 && s[2] <= x[0] + 1); };
    const venc = refs.filter((r) => c.ft[r] && c.ft[r][0] > 0.5 && c.ft[r][1] && c.ft[r][1] < hoje && !pago(r) && !transf(r));
    // detalhe por referência (lista do popup): valor, vencimento e situação
    const det = refs.map((r) => {
      const x = c.ft[r];
      if (!x || !(x[0] > 0.5)) return { ref: r, st: "sem" };
      return { ref: r, v: x[0], venc: x[1], st: pago(r) ? "paga" : transf(r) ? "menor" : x[1] && x[1] < hoje ? "vencida" : "avencer", para: transf(r) ? mesSeg(r) : "", dif: transf(r) ? c.ft[mesSeg(r)][2] : 0 };
    });
    const pagouEm = (m) => c.pg.some((k) => k.endsWith("@" + m));
    const pagouRefEm = (r, m) => c.pg.includes(r + "@" + m); // referência r paga com crédito no mês m
    return { l: +l, n: c.n, c: c.c, k: c.k, e: c.e, s: c.s, z: c.z || "", u: c.u || "", v: venc.reduce((a, r) => a + c.ft[r][0], 0),
      f: Object.fromEntries(venc.map((r) => [r, c.ft[r]])), det, pagou: pagouEm, pagouRefEm, sd: c.sd || null, dp: c.dp || null, ex: executivo(res, l) };
  }
  function naoPagantes(res, sup, mes, hoje, n) {
    if (!res) return null;
    const refs = [mesAnt(mes), mes];
    const faltam = refs.filter((r) => !res.arquivos.fat.some((f) => f.ref === r));
    const out = [];
    for (const [l, c] of Object.entries(res.cand)) {
      if (c.s !== sup) continue;
      const x = cliente(res, l, mes, hoje);
      if (x && x.v > 0) out.push(x);
    }
    out.sort((a, b) => b.v - a.v);
    // arrecadação necessária: de M-1 até o mês de hoje (pagamentos feitos depois do mês analisado também contam)
    const precisa = []; for (let m = refs[0]; m <= hoje.slice(0, 7); m = mesSeg(m)) precisa.push(m);
    const faltamArr = precisa.filter((m) => !(res.mesesArr || []).includes(m));
    return { lista: out.slice(0, n || 5), total: out.length, refs, faltam, faltamArr };
  }

  raiz.Clientes = { identificar, montar, completarDiaria, topPagantes, naoPagantes, cliente, executivo, abrevFaturao, ehBaseMat, ehSaldo, ehCarteira, mesAnt, _interno: { lerCarteira, tipoCarteira, lerSaldo, dataSaldo, consertaNome, refLeitura, lerCsv, cabecalho, lerBaseMat, lerArrecadacao, lerFatura, consulta, data, num } };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.Clientes;
})(typeof window !== "undefined" ? window : globalThis);
