/* painel.js — monta o Dashboard de Arrecadação a partir do Modelo (calculos.js). */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const G = window.Graficos, COR = G.COR;
  // Versão do painel (código). Ao mudar, registre no CHANGELOG.md.
  const VERSAO_PAINEL = "3.38.2";
  // abas fixas no topo ao rolar; os filtros ficam logo abaixo delas
  (function abasFixas() {
    const abas = document.getElementById("abas"); if (!abas || typeof ResizeObserver === "undefined") return;
    new ResizeObserver(() => document.documentElement.style.setProperty("--alt-abas", abas.offsetHeight + "px")).observe(abas);
  })();
  const CHAVE_FILTROS = window.__BASE_EMBUTIDA ? "dre_arrec::filtros_independente" : "dre_arrec::filtros";

  // ---------------- formatação ----------------
  const nf = (d) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const N0 = nf(0), N1 = nf(1), N2 = nf(2);
  const ok = (v) => v != null && isFinite(v);
  const moeda = (v) => !ok(v) ? "—" : Math.abs(v) >= 1e6 ? "R$ " + N2.format(v / 1e6) + " Mi" : Math.abs(v) >= 1e3 ? "R$ " + N1.format(v / 1e3) + " mil" : "R$ " + N0.format(v);
  const moedaInt = (v) => !ok(v) ? "—" : "R$ " + N0.format(v);
  const inteiro = (v) => !ok(v) ? "—" : N0.format(v);
  const pct = (v) => !ok(v) ? "—" : N1.format(v * 100) + "%";
  const pctSinal = (v) => !ok(v) ? "—" : (v >= 0 ? "+" : "") + N1.format(v * 100) + "%";
  const var_ = (a, b) => (ok(a) && ok(b) && b ? a / b - 1 : null);
  const sinal = (v, texto) => !ok(v) ? '<span class="sem-seta">—</span>' : `<span class="${v >= 0 ? "pos" : "neg"}">${texto != null ? texto : pctSinal(v)}</span>`;
  const dataBR = (d) => d ? d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) : "";
  const diaMes = (d) => d.slice(8, 10) + "/" + d.slice(5, 7);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // Todo número negativo exibido no relatório fica em vermelho (texto em .neg já é vermelho).
  // Exceção: média de dias de pagamento (.op-dpg), onde negativo = pagou antes do vencimento; ali só o atraso é vermelho.
  const RE_NEG = /(?<![\w\d.,])(R\$\s?)?[-−]\s?\d[\d.,]*(\s?(Mi|mil|%|p\.p\.))?/g;
  function marcaNegativos(raiz) {
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        const pai = n.parentElement;
        if (!pai || pai.closest(".neg, .vneg, .cx-pill, .op-dpg, script, style, select, option, canvas, input, textarea")) return NodeFilter.FILTER_REJECT;
        RE_NEG.lastIndex = 0;
        return RE_NEG.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nos = [];
    while (w.nextNode()) nos.push(w.currentNode);
    for (const n of nos) {
      const t = n.nodeValue, frag = document.createDocumentFragment();
      let ult = 0;
      t.replace(RE_NEG, (achado, ...r) => {
        const pos = r[r.length - 2];
        if (pos > ult) frag.append(t.slice(ult, pos));
        const sp = document.createElement("span");
        sp.className = "vneg"; sp.textContent = achado;
        frag.append(sp); ult = pos + achado.length;
        return achado;
      });
      if (ult < t.length) frag.append(t.slice(ult));
      n.replaceWith(frag);
    }
  }
  new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType === 1 && !n.classList.contains("vneg")) marcaNegativos(n);
      else if (n.nodeType === 3 && n.parentElement) marcaNegativos(n.parentElement);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: false });

  // ---------------- estado ----------------
  let modelo = null, arquivoAtual = null, candidatos = [], baseAtual = null, dre = null, dreFontes = null;
  const F = Object.assign({ sup: "LESTE", ano: null, ym: null, car: "TODOS", cur: "TODOS", rf: null, reaj: true, duMax: null, visao: "acumulado", aba: "arrecadacao" },
    (() => { try { return JSON.parse(localStorage.getItem(CHAVE_FILTROS)) || {}; } catch (_) { return {}; } })());
  const salvaFiltros = () => { try { localStorage.setItem(CHAVE_FILTROS, JSON.stringify(F)); } catch (_) {} };
  const filtro = () => ({ sup: F.sup, car: F.car, cur: F.cur, reaj: F.reaj, duMax: F.duMax });

  // ---------------- avisos e progresso ----------------
  let tempoAviso;
  function avisar(texto, erro) {
    const a = $("#aviso");
    a.textContent = texto; a.className = "aviso" + (erro ? " erro" : ""); a.hidden = false;
    clearTimeout(tempoAviso);
    if (!erro) tempoAviso = setTimeout(() => { a.hidden = true; }, 7000);
  }
  function progresso(frac, texto) {
    const p = $("#progresso");
    if (frac == null) { p.hidden = true; return; }
    p.hidden = false;
    $("#progressoBarra").style.width = Math.round(frac * 100) + "%";
    $("#progressoTexto").textContent = texto || "Lendo a planilha… " + Math.round(frac * 100) + "%";
  }

  // ---------------- pasta e arquivo ----------------
  const pasta = window.criaPastaConectada({ escopo: "dre_arrec", extensoes: [".xlsx", ".xlsm", ".csv"] });
  window.PastaPainel = pasta; // usada pelo One Page para gravar as tratativas na pasta
  pasta.aoAvisar = (t, e) => avisar(t, e);

  async function arquivoDe(c) {
    if (c.handle instanceof Blob) return c.handle;
    for (let i = 0; i < 4; i++) {
      try { return await c.handle.getFile(); }
      catch (e) { if (i === 0) avisar(`Aguardando o OneDrive baixar "${c.arquivo}"…`); await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }
    }
    throw new Error(`Não foi possível abrir "${c.nome}". No Explorer, clique com o botão direito na planilha e escolha "Sempre manter neste dispositivo".`);
  }

  // DRE do BI: o CSV mais recente de cada diretoria (DRE_LESTE_MM.AA.csv, DRE_INTERIOR_MM.AA.csv), fora de Fechamentos
  const RE_DRE = /(^|\/)DRE_(LESTE|INTERIOR|LAGOS)[^/]*\.csv$/i;
  // Orçamento RF em planilha (ex.: "i. RF3T26 AdR - RECEITA_v1.0_12.26.xlsx"), na mesma pasta da DRE
  const ehPlanilhaRF = (a) => /\.xlsx$/i.test(a.nome) && !!window.DRE.nomeRF(a.arquivo) && !/arrecada/i.test(a.arquivo.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  async function lerPlanilhaRF(a) {
    const f = await arquivoDe(a);
    const chave = `dre_arrec::rf::v2|${a.arquivo}|${f.size}|${f.lastModified}`; // v2: inclui a arrecadação do RF
    try { const c = localStorage.getItem(chave); if (c) return JSON.parse(c); } catch (_) {}
    avisar(`Lendo o orçamento ${window.DRE.nomeRF(a.arquivo)} em "${a.arquivo}"…`);
    const ex = await window.DRE.extrairRF(f, a.arquivo);
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith("dre_arrec::rf::") && k.includes(a.arquivo.split(" ")[0])) localStorage.removeItem(k);
      localStorage.setItem(chave, JSON.stringify(ex));
    } catch (_) {}
    avisar(`Orçamento ${ex.rf} lido (moeda nominal), de ${ex.de.slice(5, 7)}/${ex.de.slice(0, 4)} a ${ex.ate.slice(5, 7)}/${ex.ate.slice(0, 4)}.`);
    return ex;
  }
  async function carregarDRE(arquivos) {
    const porSup = {}, porRF = {};
    for (const a of arquivos) {
      if (window.Base.emFechamentos(a.nome)) continue;
      const m = RE_DRE.exec(a.nome);
      if (m) {
        const sup = m[2].toUpperCase() === "LAGOS" ? "INTERIOR" : m[2].toUpperCase();
        if (!porSup[sup] || (a.modificado || 0) > (porSup[sup].modificado || 0)) porSup[sup] = a;
      } else if (ehPlanilhaRF(a)) {
        const rf = window.DRE.nomeRF(a.arquivo);
        if (!porRF[rf] || (a.modificado || 0) > (porRF[rf].modificado || 0)) porRF[rf] = a;
      }
    }
    if (!Object.keys(porSup).length && !Object.keys(porRF).length) return false;
    let fontes, nomes;
    if (Object.keys(porSup).length) {
      fontes = {}; nomes = {};
      for (const [sup, a] of Object.entries(porSup)) { fontes[sup] = await (await arquivoDe(a)).text(); nomes[sup] = a.arquivo; }
    } else if (dreFontes) ({ fontes, nomes } = dreFontes);
    // planilhas RF novas substituem as do mesmo RF; as demais já lidas continuam
    const extras = (dreFontes && dreFontes.extras || []).filter((e) => !porRF[e.rf]);
    for (const a of Object.values(porRF)) {
      try { extras.push(await lerPlanilhaRF(a)); }
      catch (e) { console.error(e); avisar(`Não foi possível ler o orçamento em "${a.arquivo}": ${e.message || e}`, true); }
    }
    if (!fontes) { dreFontes = { fontes: null, nomes: null, extras }; recriarModelo(); avisar("Orçamento lido. Falta abrir os CSVs da DRE (DRE_LESTE e DRE_INTERIOR)."); return true; }
    usarDRE({ fontes, nomes, extras });
    return true;
  }
  function usarDRE(pacote) {
    try {
      dre = window.DRE.criar(pacote.fontes, { nomes: pacote.nomes }, pacote.extras || []);
      dreFontes = pacote;
      recriarModelo(true);
      mostrarPainel();
      render();
    } catch (e) { console.error(e); avisar("Não foi possível ler a DRE: " + (e.message || e), true); }
  }

  // ---------------- bases por cliente (OnePage) ----------------
  let itensClientes = [];
  const cli = { res: null, estado: null, msg: "", frac: null, assinatura: "" };
  const ehBaseCliente = (a) => window.Clientes.ehBaseMat(a.nome) || window.Clientes.ehSaldo(a.nome) || window.Clientes.ehCarteira(a.nome) || (/\.(csv|txt)$/i.test(a.nome) && !RE_DRE.test(a.nome) && /arrecada|fatura|ciclo/i.test(a.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
  let tempoCli = 0;
  async function carregarClientes() {
    if (!itensClientes.length || cli.estado === "lendo") return;
    const assin = itensClientes.map((a) => `${a.nome}|${a.tamanho}|${a.modificado}`).sort().join(";");
    if (cli.res && cli.assinatura === assin) return;
    Object.assign(cli, { estado: "lendo", msg: "Procurando as bases por cliente...", frac: 0 });
    if (F.aba === "onepage") render();
    try {
      const itens = itensClientes.map((a) => ({ nome: a.nome, tamanho: a.tamanho, modificado: a.modificado, abrir: () => arquivoDe(a) }));
      cli.res = await window.Clientes.montar(itens, (msg, frac) => {
        cli.msg = msg; cli.frac = frac;
        const agora = Date.now();
        if (F.aba === "onepage" && agora - tempoCli > 800) { tempoCli = agora; render(); }
      });
      cli.assinatura = assin; cli.estado = "ok";
    } catch (e) { console.error(e); cli.estado = "erro"; cli.msg = e.message || String(e); }
    // o Acomp pode completar os dias que faltam na Arrecadação Diária: refaz o modelo com ele
    if (baseAtual && cli.res) { recriarModelo(); return; }
    if (F.aba === "onepage") render(); else renderFrescor();
  }

  function processaPasta(r) {
    itensClientes = r.arquivos.filter(ehBaseCliente);
    cli.res = null; cli.estado = null;
    carregarClientes(); // em qualquer aba: o Acomp também atualiza a arrecadação quando a Diária está atrasada
    carregarDRE(r.arquivos).catch((e) => avisar("Não foi possível ler os arquivos da DRE: " + (e.message || e), true));
    candidatos = window.Base.candidatos(r.arquivos.filter((a) => !/\.csv$/i.test(a.nome) && !ehPlanilhaRF(a)));
    if (!candidatos.length) {
      avisar("Nenhuma planilha de Arrecadação Diária encontrada fora da pasta Fechamentos. Escolha a pasta HOST_BASES.", true);
      return;
    }
    abrirCandidato(candidatos[0]);
  }

  async function abrirCandidato(c) {
    try { await carregarArquivo(await arquivoDe(c), c.nome); }
    catch (e) { progresso(null); avisar(e.message || String(e), true); }
  }

  let carregando = false;
  async function carregarArquivo(file, caminho) {
    if (carregando) return;
    if (arquivoAtual && arquivoAtual.name === file.name && arquivoAtual.size === file.size && arquivoAtual.lastModified === file.lastModified && modelo) return;
    carregando = true;
    try {
      progresso(0, "Abrindo " + file.name + "…");
      const base = await window.Base.carregar(file, (fr) => progresso(fr));
      progresso(null);
      arquivoAtual = file;
      base.meta.caminho = caminho || file.name;
      mostrarBase(base);
      avisar(base.meta.doCache ? `Base "${file.name}" aberta (já lida antes neste navegador).` : `Base "${file.name}" lida em ${base.meta.segundos}s.`);
    } catch (e) {
      progresso(null);
      console.error(e);
      avisar("Não foi possível ler a planilha: " + (e.message || e), true);
    } finally { carregando = false; }
  }

  function mostrarPainel() {
    $("#vazio").hidden = true; $("#painel").hidden = false; $("#btnImprimir").hidden = false;
    $("#btnBaixar").hidden = !!window.__BASE_EMBUTIDA || typeof CompressionStream === "undefined";
  }
  // Modelo da arrecadação; o orçamento de arrecadação vem da planilha do RF quando ela estiver carregada.
  // Histórico da estimativa: guarda neste navegador o valor que o Acomp estimou para cada dia em atualização parcial.
  // Quando a Arrecadação Diária chega com esses dias completos, a barra mostra a diferença (estimativa ÷ Diária − 1).
  const CHAVE_EST = "dre_arrec:estimativas";
  const lerEst = () => { try { return JSON.parse(localStorage.getItem(CHAVE_EST) || "{}"); } catch (e) { return {}; } };
  const somaDiaSup = (linhas, sup) => { const o = {}; for (const [k, v] of Object.entries(linhas || {})) { const p = k.split("|"); if (p[0] === sup) o[p[1]] = (o[p[1]] || 0) + v[0]; } return o; };
  function registrarEstimativas(comp) {
    if (!comp) return;
    const hoje = isoLocal(new Date()), est = lerEst(), lim = isoLocal(new Date(Date.now() - 90 * 864e5));
    for (const sup of ["LESTE", "INTERIOR"]) {
      const pc = comp.info[sup]; if (!pc) continue;
      const A = somaDiaSup(comp.base.ARREC.linhas, sup);
      for (const [d, v] of Object.entries(A)) if (d >= pc.de && d <= hoje && v > 0) est[`${sup}|${d}`] = Math.round(v);
    }
    for (const k of Object.keys(est)) if (k.split("|")[1] < lim) delete est[k];
    localStorage.setItem(CHAVE_EST, JSON.stringify(est));
  }
  // Estimativa × Diária nos dias que a Diária já tem completos (o último dia dela pode estar incompleto e fica de fora)
  function conferirEstimativas(sup) {
    if (!baseAtual) return null;
    const est = lerEst(), D = somaDiaSup(baseAtual.ARREC.linhas, sup);
    const grandes = Object.keys(D).filter((d) => D[d] >= 100000).sort(), ult = grandes[grandes.length - 1];
    const pc = parcial && parcial[sup], ate = pc ? pc.de : ult;
    let e = 0, r = 0, n = 0;
    for (const [k, v] of Object.entries(est)) {
      const [s, d] = k.split("|");
      if (s !== sup || !(d < ate) || !(D[d] > 0)) continue;
      e += v; r += D[d]; n++;
    }
    return n ? { pct: e / r - 1, dias: n } : null;
  }
  // Atualização parcial: os dias que a Arrecadação Diária ainda não tem completos vêm do Acomp. de Arrecadação (bases por cliente).
  let parcial = null; // { LESTE: {de, diariaAte}, INTERIOR: {...}, arquivos: [...] } ou null
  // Forecast do fechamento do mês (forecast.js): criado sob demanda a partir da mesma base do modelo
  let baseModelo = null, fcMotor = null;
  const fcCache = new Map();
  const CHAVE_FC = "dre_arrec:forecast";
  // linha do forecast inicial nos gráficos: sempre desligada ao abrir o painel; aparece só depois de clicar no botão
  // (vale para a aba Arrecadação e a aba Forecast enquanto a página estiver aberta)
  const COR_FC_INI = "#FE952B", COR_FC_INI_TXT = "#B55E00";
  let fcIniLigado = false;
  const verFcIni = () => fcIniLigado;
  const alternarFcIni = () => { fcIniLigado = !fcIniLigado; };
  window.FcInicial = { ver: verFcIni, alternar: alternarFcIni, cor: COR_FC_INI, corTxt: COR_FC_INI_TXT };
  // forecast do mês: no mês em andamento, realizado + projeção dos dias que faltam; num mês fechado (fechado: true),
  // o que o forecast previu (inicial no 1º DU e final no penúltimo DU) contra o realizado, para medir a acurácia
  function forecast(sup, ym) {
    if (!modelo || !window.Forecast || !baseModelo || !baseModelo.VENC) return null;
    const c = modelo.corte(sup);
    if (!c || ym > c.ym) return null;
    const f = { sup, car: "TODOS", cur: "TODOS", reaj: F.reaj, duMax: null }, m = modelo.mensal(f, ym);
    if (!m.du || !(m.arr > 0)) return null;
    const emAndamento = ym === c.ym && m.parcial;
    const k = sup + "|" + ym + "|" + m.du + "|" + m.arr + "|" + emAndamento;
    if (fcCache.has(k)) return fcCache.get(k);
    let r = null;
    try {
      if (!fcMotor) fcMotor = window.Forecast.criar(baseModelo);
      const n = fcMotor.diasUteis(ym);
      // comparação: "realizado + orçado restante" do RF mais recente de cada mês (calculado com os mesmos dados)
      const ordRF = (rf) => { const x = /RF(\d)T(\d\d)/.exec(rf); return x ? +x[2] * 10 + +x[1] : 0; };
      const orcDu = (y) => {
        const rfs = modelo.rfsDoAno(sup, y.slice(0, 4)).map((x) => x.rf).filter((rf) => orcRef(f, rf, y).total != null).sort((a, b) => ordRF(b) - ordRF(a));
        if (!rfs.length) return null;
        const od = modelo.orcamentoDiario(f, rfs[0], y), nd = fcMotor.diasUteis(y), out = new Array(nd).fill(0);
        for (const [d, v] of Object.entries(od)) { let j = 1; while (j < nd && fcMotor.primeiraData(y, j) && fcMotor.primeiraData(y, j) < d) j++; out[j - 1] += v; }
        return out;
      };
      // forecast inicial: a mesma conta feita só com o 1º dia útil do mês (sem os créditos dos dias seguintes como piso),
      // fica fixo no mês e é comparado com o forecast "vivo" e, no fechamento, com o realizado
      const inicial = (ac, kAte) => {
        const p1 = fcMotor.prever(sup, ym, 1, { semPiso: true }), fx1 = fcMotor.faixaDe(ac, 1) || {};
        if (!p1) return null;
        // nos meses fechados anteriores: erro do inicial (1º DU) e do vivo (penúltimo DU) contra o realizado
        const hist = (ac.meses || []).map((x) => { const a = x.pts.find((q) => q.k === 1), z = x.pts[x.pts.length - 1];
          const dd = fcMotor.acuraciaDiaria(sup, x.ym);
          return a && z ? { ym: x.ym, real: x.total, ini: x.total * (1 + a.e), eIni: a.e, vivo: x.total * (1 + z.e), eVivo: z.e, acDia: dd ? dd.ac : null } : null; }).filter(Boolean);
        const mAbs = (q) => (hist.length ? hist.reduce((s, x) => s + Math.abs(x[q]), 0) / hist.length : null);
        // acurácia diária: do mês até o dia da atualização e a média dos meses fechados (ponderada pelo realizado)
        const hd = hist.filter((x) => x.acDia != null), pr = hd.reduce((s, x) => s + x.real, 0);
        return { total: p1.total, realizado: p1.realizado, data: fcMotor.primeiraData(ym, 1), dias: p1.dias, mae: fx1.mae,
          hist, maeIni: mAbs("eIni"), maeVivo: mAbs("eVivo"), diaria: fcMotor.acuraciaDiaria(sup, ym, kAte),
          acDiaHist: pr ? hd.reduce((s, x) => s + x.acDia * x.real, 0) / pr : null };
      };
      const ac = fcMotor.acuracia(sup, ym, 12, orcDu);
      if (emAndamento) {
        // corte num fim de semana/feriado (crédito antecipado): o dia útil seguinte ainda não aconteceu
        let kd = m.du; const dBiz = fcMotor.primeiraData(ym, kd); if (dBiz && c.data < dBiz && kd > 1) kd--;
        const p = fcMotor.prever(sup, ym, kd);
        if (p) {
          const fx = fcMotor.faixaDe(ac, kd) || {}, total = m.arr + p.restante, e = fx.p80 || 0.05;
          r = { sup, ym, du: kd, n: p.n, realizado: m.arr, restante: p.restante, total, min: total * (1 - e), max: total * (1 + e),
            mae: fx.mae, p80: fx.p80, faixa: fx.rot, acuracia: ac, dias: p.dias, porCarteira: p.porCarteira, data: c.data };
          r.inicial = inicial(ac, kd);
        }
      } else if (n > 1) {
        // mês fechado: forecast final = o feito no penúltimo dia útil; erros contra o realizado do mês
        const pf = fcMotor.prever(sup, ym, n - 1, { semPiso: true }), fx = fcMotor.faixaDe(ac, n - 1) || {};
        if (pf) {
          r = { sup, ym, fechado: true, du: n, n, realizado: m.arr, restante: 0, total: pf.total, final: pf.total, eFinal: pf.total / m.arr - 1,
            mae: fx.mae, p80: fx.p80, faixa: fx.rot, acuracia: ac, dias: [], porCarteira: pf.porCarteira,
            data: fcMotor.primeiraData(ym, n) || c.data };
          r.inicial = inicial(ac, n);
          if (r.inicial) r.inicial.eIniMes = r.inicial.total / m.arr - 1;
        }
      }
    } catch (e) { console.warn("Forecast não calculado:", e); }
    fcCache.set(k, r);
    return r;
  }
  // ---------- Forecast do ano ----------
  // Reajuste tarifário aprovado por ano: vale a partir da referência "desde" (pro rata dos dias nessa referência).
  // Matrícula que começa com 1 = Bloco 1; com 4 = Bloco 4 (na Leste só Paquetá, ~0,3% das ligações; o Interior é todo Bloco 1).
  // proRata: parte do reajuste que já veio na referência "desde" (faturas 12/26: de +0,4% no grupo 401 a +4,8% no 420, média ≈ 47%).
  // 2026: reajuste de 9,8% (informado pela gerência; na base aparece como 9,7% na Leste e 9,8% no Interior), desde a ref. 12/25
  const REAJUSTES = { 2026: { desde: "2025-12", bloco1: 0.098, bloco4: 0.098, proRata: 0.47 },
    2027: { desde: "2026-12", bloco1: 0.052684, bloco4: 0.066113, proRata: 0.47 } };
  const PESO_BLOCO4 = { LESTE: 0.003, INTERIOR: 0 };
  // de que referência vem o caixa de um mês (Acomp. out e nov/26): 17% do próprio mês, 45% do anterior, 30% de 2 meses, 8% de 3 ou mais
  const MIX_REF = [0.17, 0.45, 0.30, 0.08];
  const reajusteDo = (sup, ano) => { const R = REAJUSTES[ano]; if (!R) return null; const w4 = PESO_BLOCO4[sup] || 0; return Object.assign({ r: R.bloco1 * (1 - w4) + R.bloco4 * w4 }, R); };
  // parte do reajuste que já chega ao caixa no mês ym (mistura de referências + pro rata da referência "desde")
  const rampa = (R, ym) => MIX_REF.reduce((s, w, L) => { const ref = modelo.somaMes(ym, -L); return s + w * (ref > R.desde ? 1 : ref === R.desde ? R.proRata : 0); }, 0);
  const anualCache = new Map();
  // forecast inicial do ano = cada mês do ano anterior (trazido à tarifa vigente antes do reajuste) × (1 + reajuste × rampa);
  // atual = realizado nos meses fechados + forecast do mês em andamento + meses futuros × (1 + desvio do ano até agora)
  // Previsão do ano (testada em 2025 e 2026 contra 4 alternativas; ver Premissas): cada mês = média de
  //   (a) o mesmo mês do ano anterior e (b) a sazonalidade média dos anos completos da base × a média mensal do ano anterior,
  //   tudo à mesma tarifa; depois × (1 + reajuste × parte do reajuste que já chega ao caixa no mês).
  // Forecast atual = realizado dos meses fechados + forecast do mês em andamento + meses futuros × (1 + metade do desvio do ano).
  // O mês do ano anterior ainda em andamento (ex.: dezembro) entra pelo forecast dele.
  function forecastAnual(sup, ano) {
    if (!modelo) return null;
    const c = modelo.corte(sup); if (!c) return null;
    const k = sup + "|" + ano + "|" + c.data;
    if (anualCache.has(k)) return anualCache.get(k);
    const fN = { sup, car: "TODOS", cur: "TODOS", reaj: false, duMax: null }, fR = Object.assign({}, fN, { reaj: true });
    const nom = (ym) => modelo.mensal(fN, ym), T = (ym) => { const a = nom(ym).arr, b = modelo.mensal(fR, ym).arr; return a > 0 && b > 0 ? b / a : null; };
    const mm = (m) => String(m).padStart(2, "0");
    // valor do mês (fechado; o mês em andamento pelo forecast) e o mesmo valor à tarifa atual
    const valor = (ym) => { const x = nom(ym); if (!x.parcial) return x.arr > 0 ? x.arr : null; if (ym !== c.ym) return null; const v = forecast(sup, ym); return v && !v.fechado ? v.total : null; };
    const aTarifa = (ym) => { const v = valor(ym), t = T(ym); return v && t ? v * t : null; };
    const ant = ano - 1, R = reajusteDo(sup, ano), meses = [];
    const anoAnt = []; for (let m = 1; m <= 12; m++) anoAnt.push(aTarifa(ant + "-" + mm(m)));
    if (anoAnt.some((v) => !v)) { anualCache.set(k, null); return null; }
    // sazonalidade: média, nos anos completos até o ano anterior, de (mês ÷ média mensal do ano)
    const prim = +((modelo.meses(sup)[0] || ant + "-01").slice(0, 4)), saz = new Array(12).fill(0); let nAnos = 0;
    for (let y = prim; y <= ant; y++) {
      const v = []; for (let m = 1; m <= 12; m++) v.push(aTarifa(y + "-" + mm(m)));
      if (v.some((q) => !q)) continue;
      const med = v.reduce((a, b) => a + b, 0) / 12; v.forEach((q, i) => { saz[i] += q / med; }); nAnos++;
    }
    const medAnt = anoAnt.reduce((a, b) => a + b, 0) / 12;
    // tarifa de referência: o mês antes do reajuste (com reajuste cadastrado) ou a do próprio mês (sem cadastro)
    const refT = R ? T(modelo.somaMes(R.desde, -1)) : null;
    let motor = null; try { motor = fcMotor || (window.Forecast && baseModelo && baseModelo.VENC ? (fcMotor = window.Forecast.criar(baseModelo)) : null); } catch (e) { motor = null; }
    for (let m = 1; m <= 12; m++) {
      const ym = ano + "-" + mm(m), yp = ant + "-" + mm(m);
      const base = (anoAnt[m - 1] + (saz[m - 1] / nAnos) * medAnt) / 2;
      let prev;
      if (R && refT) prev = base / refT * (1 + R.r * rampa(R, ym));
      else { const ty = ym <= c.ym ? T(ym) : T(c.ym); prev = ty ? base / ty : base; }
      const x = { ym, ini: prev, ant: valor(yp), antProj: !!nom(yp).parcial, real: null, vivo: null, iniMes: null, fechado: false, andamento: false, rampa: R ? rampa(R, ym) : null };
      if (ym < c.ym || (ym === c.ym && !nom(ym).parcial)) { x.real = nom(ym).arr; x.fechado = true; }
      else if (ym === c.ym) { const v = forecast(sup, ym); x.andamento = true; x.parcial = nom(ym).arr; x.vivo = v && !v.fechado ? v.total : null; }
      // forecast inicial do mês (1º dia útil, pelas faturas), nos meses que já começaram
      if (motor && ym <= c.ym) { try { const p1 = motor.prever(sup, ym, 1, { semPiso: true }); x.iniMes = p1 ? p1.total : null; } catch (e) { x.iniMes = null; } }
      meses.push(x);
    }
    const fe = meses.filter((x) => x.fechado), sI = fe.reduce((s, x) => s + x.ini, 0), sR = fe.reduce((s, x) => s + x.real, 0);
    const desvio = sI ? sR / sI - 1 : 0, corr = desvio / 2;
    for (const x of meses) x.atual = x.fechado ? x.real : x.andamento && x.vivo != null ? x.vivo : x.ini * (1 + corr);
    const soma = (q) => meses.reduce((s, x) => s + (x[q] || 0), 0);
    const fm = fe.filter((x) => x.iniMes);
    const r = { sup, ano, meses, reajuste: R, desvio, corr, nAnos, nFech: fe.length, totIni: soma("ini"), totAtual: soma("atual"), totAnt: soma("ant"),
      realAno: sR, iniFech: sI, acAte: sI ? 1 - Math.abs(sI / sR - 1) : null,
      acMes: fe.length ? 1 - fe.reduce((s, x) => s + Math.abs(x.ini / x.real - 1), 0) / fe.length : null,
      acIniMes: fm.length ? 1 - fm.reduce((s, x) => s + Math.abs(x.iniMes / x.real - 1), 0) / fm.length : null };
    anualCache.set(k, r);
    return r;
  }
  // mês futuro: total = forecast anual atual do mês; dias = formato do mesmo mês do ano anterior (participação por dia útil)
  function forecastFuturo(sup, ym) {
    const A = forecastAnual(sup, +ym.slice(0, 4)); if (!A) return null;
    const x = A.meses.find((q) => q.ym === ym); if (!x) return null;
    const util = (d) => window.Feriados.diaUtil(d), datasDo = (y) => { const out = []; const [a, m] = y.split("-").map(Number);
      for (let d = 1; d <= 31; d++) { const dt = new Date(Date.UTC(a, m - 1, d)); if (dt.getUTCMonth() !== m - 1) break; const s = dt.toISOString().slice(0, 10); if (util(s)) out.push(s); } return out; };
    const alvo = datasDo(ym), yp = modelo.somaMes(ym, -12), fonte = datasDo(yp);
    const dia = modelo.diario({ sup, car: "TODOS", cur: "TODOS", reaj: false, duMax: null }, yp), part = fonte.map(() => 0);
    for (const [d, v] of Object.entries(dia)) { let j = fonte.findIndex((q) => q >= d); if (j < 0) j = fonte.length - 1; if (j >= 0) part[j] += v.arr; }
    const tot = part.reduce((a, b) => a + b, 0) || 1, acum = [0]; part.forEach((v) => acum.push(acum[acum.length - 1] + v / tot));
    // reamostra a curva acumulada para o número de dias úteis do mês futuro
    const curva = (u) => { const p = u * fonte.length, i = Math.floor(p); return i >= fonte.length ? 1 : acum[i] + (acum[i + 1] - acum[i]) * (p - i); };
    const dias = alvo.map((d, i) => ({ data: d, v: x.atual * (curva((i + 1) / alvo.length) - curva(i / alvo.length)) }));
    return { sup, ym, futuro: true, du: 0, n: alvo.length, realizado: 0, restante: x.atual, total: x.atual, ini: x.ini, ant: x.ant, rampa: x.rampa,
      reajuste: A.reajuste, desvio: A.desvio, corr: A.corr, nFech: A.nFech, dias, data: modelo.somaMes(ym, 0) + "-00", inicial: null };
  }

  // histórico: a projeção do mês feita em cada dia (para medir o erro quando o mês fechar)
  function lerHistFc() { try { return JSON.parse(localStorage.getItem(CHAVE_FC) || "{}"); } catch (e) { return {}; } }
  function registrarForecast() {
    if (window.__BASE_EMBUTIDA || !modelo) return;
    const h = lerHistFc();
    for (const s of ["LESTE", "INTERIOR"]) {
      const c = modelo.corte(s); if (!c) continue;
      const r = forecast(s, c.ym); if (!r || r.fechado) continue;
      h[`${s}|${c.ym}|${c.data}`] = Math.round(r.total);
    }
    const lim = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 7);
    for (const k of Object.keys(h)) if (k.split("|")[1] < lim) delete h[k];
    try { localStorage.setItem(CHAVE_FC, JSON.stringify(h)); } catch (e) { /* sem espaço: segue sem histórico */ }
  }
  function criarModelo() {
    const E = window.__BASE_EMBUTIDA;
    let comp = null;
    try { comp = cli.res && window.Clientes.completarDiaria ? window.Clientes.completarDiaria(baseAtual, cli.res) : null; }
    catch (e) { console.warn("Atualização parcial pelo Acomp não aplicada:", e); }
    parcial = comp ? comp.info : null;
    if (!E) try { registrarEstimativas(comp); } catch (e) { console.warn("Histórico da estimativa não gravado:", e); }
    const repasseAte = {};
    if (parcial) for (const s of ["LESTE", "INTERIOR"]) if (parcial[s] && parcial[s].diariaAte) repasseAte[s] = parcial[s].diariaAte;
    baseModelo = comp ? comp.base : baseAtual; fcMotor = null; fcCache.clear(); anualCache.clear();
    modelo = window.Modelo.criar(baseModelo, { repasseAte, hoje: E && E.hoje ? E.hoje : isoLocal(new Date()),
      rfMensal: (dreFontes && dreFontes.extras || []).filter((e) => e.arrec) });
    if (!E) try { registrarForecast(); } catch (e) { console.warn("Histórico do forecast não gravado:", e); }
  }
  function recriarModelo(semRender) {
    if (!baseAtual) return;
    criarModelo();
    if (!semRender) render();
  }
  function mostrarBase(base, manterSelecao) {
    baseAtual = base;
    // mês corrente travado em hoje (no HTML independente, o "hoje" de quando foi gerado)
    criarModelo();
    window.__baseNova = !manterSelecao;
    mostrarPainel();
    prepararFiltros();
    render();
  }

  // ---------------- conferência das bases (faixa no topo) ----------------
  // Check das bases: um item por ARQUIVO, cada um com a regra de atualização dele.
  //  - Planilha de arrecadação: diária. Cada dia útil novo pede atualização.
  //  - DRE do BI (um CSV por superintendência): mensal. Espera o mês anterior fechado.
  //  - Planilha do RF: trimestral. Só informa o período orçado.
  const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function duEntreSemCal(a, b) {
    let n = 0;
    for (let d = new Date(a + "T12:00:00"); ; ) { d.setDate(d.getDate() + 1); const iso = isoLocal(d); if (iso > b) break; if (window.Feriados.diaUtil(iso)) n++; }
    return n;
  }
  /* Exceções pontuais da barra de atualização: no dia "dia", se a planilha de arrecadação tiver dados só até "dadosAte",
     ela fica "atualizar hoje" mesmo salva no dia (arquivo de correção do dia anterior, não a base do dia).
     Vale só para o arquivo de correção: o painel guarda neste navegador a hora em que ele foi salvo, e qualquer versão salva
     depois volta a contar como atualizada. Vale só naquele dia. Pode apagar a entrada depois. */
  const CORRECOES_ARREC = [
    { dia: "2026-12-24", dadosAte: "2026-12-23", motivo: "correção da base de 23/12 (aguardando a base de hoje)" },
  ];
  function checkBases() {
    const hoje = new Date(), hojeIso = isoLocal(hoje);
    const dia = (d) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const hora = (d) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const itens = [];

    // 1) Planilha de arrecadação (diária)
    if (modelo) {
      const meta = modelo.meta || {}, c = modelo.corte(F.sup), mod = meta.modificado ? new Date(meta.modificado) : null;
      const atraso = mod ? modelo.duEntre(isoLocal(mod), hojeIso) : null;
      // abas que só alimentam o Fechamento só avisam quando o mês já fechou na planilha (hora de gerar o fechamento)
      const internos = modelo.frescor(F.sup).slice(1).filter((x) => !x.ok && (!x.soFechamento || !c.parcial)).map((x) => `${x.nome} ${x.texto}${x.soFechamento ? " (usada no Fechamento)" : ""}`);
      const corr = mod && CORRECOES_ARREC.find((x) => {
        if (x.dia !== hojeIso || !c.data || c.data > x.dadosAte) return false;
        const k = "dre_arrec:correcao:" + x.dia; let salvo = null;
        try { salvo = localStorage.getItem(k); if (!salvo) { salvo = String(+mod); localStorage.setItem(k, salvo); } } catch (e) { salvo = String(+mod); }
        return +salvo === +mod; // a correção é o 1º arquivo visto no dia; um arquivo salvo depois já é a base nova
      });
      const estado = corr && atraso === 0 ? "atencao" : atraso == null ? "atencao" : atraso === 0 ? (internos.length ? "atencao" : "ok") : atraso === 1 ? "atencao" : "velha";
      const salva = !mod ? "data de gravação desconhecida" : atraso === 0 ? `salva ${isoLocal(mod) === hojeIso ? "hoje" : "em " + dia(mod)} ${hora(mod)}` : `salva em ${dia(mod)}`;
      const alerta = atraso >= 2 ? `${atraso} dias úteis sem atualizar` : atraso === 1 ? "atualizar hoje" : corr ? corr.motivo : internos.length ? "incompleta: " + internos.join(", ") : "";
      const pc = parcial && parcial[F.sup];
      itens.push({ nome: "Arrecadação", freq: "diária", estado, arq: [meta.arquivo || "nome do arquivo desconhecido"],
        alerta: [alerta, pc ? `parcial pelo Acomp. de Arrecadação até ${c.data.slice(8, 10)}/${c.data.slice(5, 7)}` : ""].filter(Boolean).join(" · "),
        texto: pc ? `Diária até ${pc.diariaAte ? pc.diariaAte.slice(8, 10) + "/" + pc.diariaAte.slice(5, 7) : "—"} · ${salva}` : `dados até ${c.data.slice(8, 10)}/${c.data.slice(5, 7)} (${c.du}º DU) · ${salva}`,
        dica: `Atualização diária: a cada dia útil novo a planilha precisa ser salva de novo.\nTraz arrecadação diária, notas pagas, perfil de pagamento, vencimentos, descontos, orçamento RF da arrecadação e calendário de dias úteis.` });
    } else itens.push({ nome: "Arrecadação", freq: "diária", estado: "falta", alerta: "não carregada", texto: "", arq: [], dica: "Esperado: a planilha Arrecadação Diária mais recente em qualquer subpasta da HOST_BASES (com \"Arrecadação\" no nome do arquivo), fora das pastas de Fechamento." });

    // 2) DRE do BI (mensal), um arquivo por superintendência
    const mesAtras = (n) => isoLocal(new Date(hoje.getFullYear(), hoje.getMonth() - n, 1)).slice(0, 7);
    const esperado = mesAtras(1);
    for (const sup of ["LESTE", "INTERIOR"]) {
      const nome = `DRE ${sup === "LESTE" ? "Leste" : "Interior"}`;
      if (!dre || !dre.diretorias().includes(sup)) { itens.push({ nome, freq: "mensal", estado: "falta", alerta: "não carregada", texto: "", arq: [], dica: `Esperado: "DRE_${sup}_MM.AA.csv" em qualquer subpasta da HOST_BASES` }); continue; }
      const ult = dre.ultimoMes(sup), falta = ult < esperado;
      itens.push({ nome, freq: "mensal", estado: !falta ? "ok" : ult >= mesAtras(2) ? "atencao" : "velha",
        alerta: falta ? `falta ${dre.rotuloMes(esperado).toLowerCase()}` : "",
        texto: `até ${dre.rotuloMes(ult).toLowerCase()}`, arq: [(dre.meta.nomes || {})[sup] || "nome do arquivo desconhecido"],
        dica: `Atualização mensal: espera o mês anterior fechado (${dre.rotuloMes(esperado)}).` });
    }

    // 3) Bases por cliente do One Page (diárias): Acomp. de Arrecadação e Faturas de ciclo, na pasta HTML_ANL_PG
    const semAcento = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const grupos = [
      { nome: "Acomp. de Arrecadação", re: /arrecada/i, dica: "\"AA.MM - Acomp. de Arrecadação.csv\" (qualquer subpasta da HOST_BASES)\nAtualização diária: alimenta o Top 5 pagantes e a baixa das faturas pagas." },
      { nome: "Faturamento", re: /fatura|ciclo/i, dica: "\"Fatura de ciclo MM-AAAA ….csv\" (qualquer subpasta da HOST_BASES)\nAtualização diária: alimenta o Top 5 inadimplentes." },
      { nome: "Saldo de contas", re: /saldo[\s_.-]*de[\s_.-]*contas/i, dica: "\"Saldo de contas - Vencido DD.MM.xlsx\" (qualquer subpasta da HOST_BASES)\nAtualização diária: saldo vencido dos clientes na lista de inadimplentes." },
    ];
    for (const g of grupos) {
      const L = itensClientes.filter((a) => !window.Clientes.ehBaseMat(a.nome) && g.re.test(semAcento(a.nome)));
      if (!L.length) { itens.push({ nome: g.nome, freq: "diária", estado: "falta", alerta: "não carregada", texto: "", arq: [], dica: g.dica }); continue; }
      const mod = new Date(Math.max(...L.map((a) => a.modificado || 0)));
      const atraso = mod.getTime() ? modelo ? modelo.duEntre(isoLocal(mod), hojeIso) : (isoLocal(mod) === hojeIso ? 0 : 1) : null;
      const ruins = ((cli.res && cli.res.avisos) || []).filter((x) => g.re.test(semAcento(x)));
      // Acomp: dois arquivos do mesmo mês, da mesma região (R1, R4…) e da mesma parte somam em dobro; quase sempre é cópia esquecida
      let copias = [], resumoArq = "";
      if (g.nome === "Acomp. de Arrecadação") {
        const grupo = {}, porMes = {};
        for (const a of L) {
          const n = a.nome.split("/").pop(), m = /(\d{2})\.(\d{2})\s*-\s*Acomp/i.exec(semAcento(n)); if (!m) continue;
          // arquivo dividido por tamanho ("… R4 1", "… R4 2", "… R4 3"): cada parte é um arquivo próprio, não cópia
          const r = /\bR\s*(\d)\b[^/]*$/i.exec(n), parte = /\bR\s*\d\s+(\d{1,2})\s*\.(csv|txt)$/i.exec(n);
          const k = `${m[1]}.${m[2]} R${r ? r[1] : "1"}${parte ? " parte " + parte[1] : ""}`;
          (grupo[k] = grupo[k] || []).push(n);
          // resumo para o detalhe: mês -> região -> nº de partes
          const mk = `${m[2]}/${m[1]}`, rk = r ? "R" + r[1] : "";
          ((porMes[mk] = porMes[mk] || {})[rk] = porMes[mk][rk] || new Set()).add(parte ? parte[1] : "");
        }
        copias = Object.entries(grupo).filter(([, v]) => v.length > 1);
        resumoArq = Object.keys(porMes).sort((a, b) => b.slice(3) + b.slice(0, 2) < a.slice(3) + a.slice(0, 2) ? -1 : 1).map((mk) => {
          const regs = Object.entries(porMes[mk]).sort().map(([rk, s]) => { const q = [...s].filter(Boolean).length; return rk + (q > 1 ? ` em ${q} partes` : ""); }).filter(Boolean);
          return mk + (regs.length ? ": " + regs.join(", ") : "");
        }).join("; ");
      }
      const cmp = g.nome === "Acomp. de Arrecadação" ? conferirEstimativas(F.sup) : null;
      const estado = atraso == null || ruins.length || copias.length ? "atencao" : atraso === 0 ? "ok" : atraso === 1 ? "atencao" : "velha";
      itens.push({ nome: g.nome, freq: "diária", estado,
        alerta: copias.length ? `possível cópia (soma em dobro): ${copias.map(([, v]) => v.join(" e ")).join("; ")}`
          : ruins.length ? `${ruins.length} arquivo(s) com problema` : atraso >= 2 ? `${atraso} dias úteis sem atualizar` : atraso === 1 ? "atualizar hoje" : "",
        texto: `${L.length} arquivo${L.length > 1 ? "s" : ""}${resumoArq ? ` (${resumoArq})` : ""} · ${!mod.getTime() ? "data desconhecida" : isoLocal(mod) === hojeIso ? "salvo hoje " + hora(mod) : "salvo em " + dia(mod)}`
          + (cmp ? ` · estimativa × Diária: ${(cmp.pct * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "always" })}% (${cmp.dias} dia${cmp.dias > 1 ? "s" : ""})` : ""),
        arq: L.slice().sort((a, b) => (b.modificado || 0) - (a.modificado || 0)).map((a) => `${a.nome}${a.modificado ? " (salvo em " + dia(new Date(a.modificado)) + ")" : ""}`),
        dica: `${g.dica}${ruins.length ? "\nCom problema: " + ruins.join("; ") : ""}` });
    }

    // 3a) Base de matrículas (mensal): espera uma base gravada no mês corrente
    {
      const bd = itensClientes.filter((a) => window.Clientes.ehBaseMat(a.nome)).sort((a, b) => (b.modificado || 0) - (a.modificado || 0))[0];
      const dicaBd = "\"Base_Mat….xlsx\" ou pasta com \"Matrículas\" no nome (qualquer subpasta da HOST_BASES)\nAtualização mensal: carteira, categoria e superintendência de cada ligação no One Page.";
      if (!bd) itens.push({ nome: "Base de matrículas", freq: "mensal", estado: "falta", alerta: "não encontrada", texto: "", arq: [], dica: dicaBd });
      else { const mod = bd.modificado ? new Date(bd.modificado) : null, ok = mod && isoLocal(mod).slice(0, 7) === hojeIso.slice(0, 7);
        itens.push({ nome: "Base de matrículas", freq: "mensal", estado: ok ? "ok" : "atencao", alerta: ok ? "" : "base de mês anterior",
          texto: mod ? "salva em " + dia(mod) + "/" + mod.getFullYear() : "", arq: [bd.nome], dica: dicaBd }); }
    }

    // 3b) Carteira Executiva (mensal): executivo de contas, analista judicial e faturão de cada matrícula
    {
      const TIPOS = { g: "GC Privado", j: "Judicial", p: "Pública" }, tipoDe = window.Clientes._interno.tipoCarteira;
      const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
      // mês do arquivo: pelo nome ("GC Privado - Dez.26.xlsx"); sem mês no nome, pela data em que foi salvo
      const mesDe = (a) => {
        const m = /(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*[\s._-]*(\d{2}(?:\d{2})?)(?!\d)/i.exec(semAcento(a.nome.split("/").pop()));
        if (m) return (m[2].length === 2 ? "20" + m[2] : m[2]) + "-" + String(MES.indexOf(m[1].toLowerCase()) + 1).padStart(2, "0");
        return a.modificado ? isoLocal(new Date(a.modificado)).slice(0, 7) : "";
      };
      const rec = {};
      for (const a of itensClientes) { const k = tipoDe(a.nome); if (k && (!rec[k] || (a.modificado || 0) > (rec[k].modificado || 0))) rec[k] = a; }
      const tem = Object.keys(TIPOS).filter((k) => rec[k]), faltam = Object.keys(TIPOS).filter((k) => !rec[k]).map((k) => TIPOS[k]);
      const dica = "\"GC Privado….xlsx\" (executivo de contas), \"Judicial….xlsx\" (analista) e \"Pública….xlsx\" (faturão), na pasta HOST_BASES\\Carteira Executiva\nAtualização mensal: troque pelos arquivos do mês (ex.: \"GC Privado - Jan.27.xlsx\"). Vale o mais recente de cada tipo.";
      if (!tem.length) itens.push({ nome: "Carteira Executiva", freq: "mensal", estado: "falta", alerta: "não carregada", texto: "", arq: [], dica });
      else {
        const mesHoje = hojeIso.slice(0, 7), mais = tem.map((k) => mesDe(rec[k])).sort()[0] || "";
        const atras = mais ? (+mesHoje.slice(0, 4) - +mais.slice(0, 4)) * 12 + (+mesHoje.slice(5, 7) - +mais.slice(5, 7)) : 99;
        const ab = (m) => (m ? MES[+m.slice(5, 7) - 1] + "/" + m.slice(2, 4) : "mês desconhecido");
        itens.push({ nome: "Carteira Executiva", freq: "mensal",
          estado: faltam.length ? "atencao" : atras <= 0 ? "ok" : atras === 1 ? "atencao" : "velha",
          alerta: [faltam.length ? "falta " + faltam.join(" e ") : "", atras >= 1 ? "falta " + ab(mesHoje) : ""].filter(Boolean).join(" · "),
          texto: tem.map((k) => TIPOS[k] + " " + ab(mesDe(rec[k]))).join(" · "),
          arq: tem.map((k) => `${rec[k].nome}${rec[k].modificado ? " (salvo em " + dia(new Date(rec[k].modificado)) + ")" : ""}`), dica });
      }
    }

    // 4) Planilhas de RF (trimestral): só informa
    if (dre) for (const e of dre.extras) itens.push({ nome: `Orçamento ${e.rf}`, freq: "trimestral", estado: "ok", alerta: "",
      texto: `${dre.rotuloMes(e.de).toLowerCase()} a ${dre.rotuloMes(e.ate).toLowerCase()}`, arq: [e.arquivo], dica: `Orçamento da DRE em moeda nominal. Troca a cada revisão trimestral do RF.` });
    return itens;
  }

  let frescorAberto = false;
  // tooltip de cada base: situação, arquivo(s) lido(s) e regra de atualização
  const dicaBase = (x) => [x.nome + (x.texto ? " · " + x.texto : "") + (x.alerta ? " · " + x.alerta : ""),
    (x.arq && x.arq.length ? (x.arq.length > 1 ? "Arquivos:\n  " + x.arq.join("\n  ") : "Arquivo: " + x.arq[0]) : "Arquivo: nenhum encontrado"),
    x.dica].filter(Boolean).join("\n");
  function renderFrescor() {
    const el = $("#frescor");
    // no HTML independente os avisos de atualização não aparecem
    if (window.__BASE_EMBUTIDA || (!modelo && !dre)) { el.hidden = true; return; }
    const itens = checkBases();
    const pior = itens.some((x) => x.estado === "velha") ? "velha" : itens.some((x) => x.estado !== "ok") ? "atencao" : "ok";
    const acoes = itens.filter((x) => x.estado === "velha" || x.estado === "atencao").map((x) => x.nome);
    const faltam = itens.filter((x) => x.estado === "falta").map((x) => x.nome);
    const titulo = pior === "ok" ? "Bases em dia ✓" : [acoes.length ? `Atualizar: ${acoes.join(", ")}` : "", faltam.length ? `Não carregada: ${faltam.join(", ")}` : ""].filter(Boolean).join(" · ");
    // linha compacta: título + bolinhas por base; o clique abre o detalhe de cada uma
    el.className = "frescor " + pior + (frescorAberto ? " aberto" : "");
    el.innerHTML = `<button type="button" class="fr-resumo" aria-expanded="${frescorAberto}" title="${esc(titulo)} · clique para ${frescorAberto ? "fechar" : "ver"} o detalhe das bases">
        <span class="fr-pontos">${itens.map((x) => `<span class="fr-p ${x.estado}" title="${esc(dicaBase(x))}"><i></i>${esc(x.nome)}</span>`).join("")}</span>
        <span class="fr-seta">${frescorAberto ? "▴ fechar" : "▾ detalhes"}</span></button>`
      + (frescorAberto ? `<div class="fr-det">${itens.map((x) =>
        `<span class="fr-item ${x.estado}" title="${esc(dicaBase(x))}"><i></i><b>${esc(x.nome)}</b><em>${esc(x.freq)}</em>${x.texto ? `<span>${esc(x.texto)}</span>` : ""}${x.alerta ? `<strong>${esc(x.alerta)}</strong>` : ""}</span>`).join("")}</div>` : "");
    el.querySelector(".fr-resumo").onclick = () => { frescorAberto = !frescorAberto; renderFrescor(); };
    el.hidden = false;
  }

  // ---------------- HTML independente (para compartilhar) ----------------
  async function paraBase64(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  // soOnePage: arquivo só com a aba One Page Arrecadação (botão "HTML" da aba), com as bases que ela usa
  async function baixarIndependente(opcoes = {}) {
    if (!baseAtual && !dreFontes) return;
    const soOne = !!opcoes.soOnePage;
    const btn = opcoes.botao || $("#btnBaixar"), rot = btn.textContent;
    btn.disabled = true; btn.textContent = "Gerando…";
    try {
      const texto = async (u) => { const r = await fetch(u, { cache: "no-cache" }); if (!r.ok) throw new Error("não consegui ler " + u); return r.text(); };
      const doc = new DOMParser().parseFromString(await texto("index.html"), "text/html");
      for (const l of [...doc.querySelectorAll('link[rel="stylesheet"]')]) {
        const st = doc.createElement("style"); st.textContent = await texto(l.getAttribute("href")); l.replaceWith(st);
      }
      for (const sc of [...doc.querySelectorAll("script[src]")]) {
        const n = doc.createElement("script"); n.textContent = (await texto(sc.getAttribute("src"))).replace(/<\/script/gi, "<\\/script"); sc.replaceWith(n);
      }
      // tratativas: cópia de leitura (lida da pasta na hora), para quem abrir o arquivo ver o status e o histórico
      const trat = window.OnePage && window.OnePage.lerTratativas ? await window.OnePage.lerTratativas() : null;
      // One Page: da DRE só vai o orçamento de arrecadação das planilhas do RF (o resto não é usado e deixaria o arquivo maior)
      const dreEmb = soOne ? (dreFontes ? { fontes: null, nomes: null, extras: (dreFontes.extras || []).filter((e) => e.arrec).map((e) => ({ rf: e.rf, arquivo: e.arquivo, arrec: e.arrec, de: e.de, ate: e.ate })) } : null) : dreFontes;
      const gz = new Uint8Array(await new Response(new Blob([JSON.stringify({ arrec: baseAtual, dre: dreEmb, cli: cli.res, trat })]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
      const agora = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
      const dados = doc.createElement("script");
      // leva junto a seleção atual (diretoria, mês, RF, reajuste, visão…): o arquivo abre exatamente como está na tela
      dados.textContent = `window.__BASE_EMBUTIDA=${JSON.stringify({ geradoEm: agora, hoje: isoLocal(new Date()), versao: VERSAO_PAINEL, filtros: Object.assign({}, F, soOne ? { aba: "onepage" } : {}), soAba: soOne ? "onepage" : null, gz: await paraBase64(gz) })};`;
      const primeiro = doc.querySelector("script");
      primeiro.parentNode.insertBefore(dados, primeiro);
      const html = "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
      const dataRef = modelo ? modelo.corte(F.sup).data : new Date().toISOString().slice(0, 10);
      const nome = soOne ? `${(dataRef || "").replaceAll("-", ".")}_OnePage_Arrecadação.html` : `Painel_Arrecadacao_${(dataRef || "").replaceAll("-", "")}.html`;
      // histórico diário: com a pasta conectada, guarda uma cópia em "Historico_painel", ao lado da planilha
      let salvoNaPasta = "";
      if (candidatos.length && pasta.gravarArquivo) {
        const dir = candidatos[0].nome.split("/").slice(0, -1).join("/");
        const caminho = (dir ? dir + "/" : "") + "Historico_painel/" + nome;
        try { if (await pasta.gravarArquivo(caminho, html)) salvoNaPasta = ` Cópia guardada em "${caminho}".`; }
        catch (e) { console.warn("Histórico não gravado:", e); }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      a.download = nome; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      avisar(`"${nome}" gerado (${(html.length / 1048576).toFixed(1)} MB). Abre em qualquer navegador, sem conectar pasta.${salvoNaPasta}`);
    } catch (e) { avisar("Não foi possível gerar o HTML: " + (e.message || e), true); }
    finally { btn.disabled = false; btn.textContent = rot; }
  }
  async function abrirEmbutida() {
    const E = window.__BASE_EMBUTIDA;
    const bin = atob(E.gz), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const dados = JSON.parse(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
    for (const id of ["#btnPasta", "#btnBaixar"]) $(id).hidden = true;
    if (E.filtros) Object.assign(F, E.filtros);
    if (E.soAba) { F.aba = E.soAba; document.body.classList.add("so-aba"); } // arquivo de uma aba só: sem o menu de abas
    // formato novo: {arrec, dre}; arquivos antigos traziam só a base de arrecadação
    const pacote = dados && ("arrec" in dados || "dre" in dados) ? dados : { arrec: dados, dre: null };
    if (pacote.cli) { cli.res = pacote.cli; cli.estado = "ok"; }
    if (pacote.trat && window.OnePage && window.OnePage.usarTratativas) window.OnePage.usarTratativas(pacote.trat);
    if (pacote.dre) { if (pacote.dre.fontes) usarDRE(pacote.dre); else dreFontes = pacote.dre; } // One Page: só o orçamento do RF
    if (pacote.arrec) mostrarBase(pacote.arrec, !!E.filtros);
  }

  $("#btnBaixar").addEventListener("click", baixarIndependente);
  $("#btnPasta").addEventListener("click", async () => { const r = await pasta.escolher(); if (r) processaPasta(r); });
  $("#inpArquivo").addEventListener("change", (e) => {
    const lista = [...e.target.files];
    const comoArq = (f) => ({ nome: f.name, arquivo: f.name, modificado: f.lastModified, handle: f });
    const comoItem = (f) => ({ nome: f.name, arquivo: f.name, modificado: f.lastModified, tamanho: f.size, handle: f });
    const deCliente = lista.filter((f) => ehBaseCliente(comoItem(f)));
    if (deCliente.length) {
      // soma aos arquivos de cliente já abertos (o mesmo nome é substituído)
      const novos = deCliente.map(comoItem), nomes = new Set(novos.map((x) => x.nome));
      itensClientes = itensClientes.filter((x) => !nomes.has(x.nome)).concat(novos);
      cli.res = null; cli.estado = null;
      carregarClientes();
    }
    const resto = lista.filter((f) => !deCliente.includes(f));
    const daDre = resto.filter((f) => /\.csv$/i.test(f.name) || ehPlanilhaRF(comoArq(f)));
    const xls = resto.find((f) => !daDre.includes(f));
    if (daDre.length) carregarDRE(daDre.map(comoArq))
      .then((achou) => { if (!achou) avisar('Os CSVs da DRE devem se chamar "DRE_LESTE_MM.AA.csv" e "DRE_INTERIOR_MM.AA.csv".', true); });
    if (xls) carregarArquivo(xls);
    e.target.value = "";
  });
  $("#btnImprimir").addEventListener("click", () => window.print());
  if (!pasta.suportado) $("#btnPasta").title = "Este navegador não permite conectar pasta: use Chrome ou Edge no computador.";
  if (window.__BASE_EMBUTIDA) abrirEmbutida().catch((e) => avisar("Não foi possível abrir os dados embutidos: " + (e.message || e), true));
  else pasta.reconectarAoAbrir(processaPasta, "#btnPasta");

  // ---------------- filtros ----------------
  function opcoes(sel, lista, valor) {
    sel.innerHTML = lista.map((o) => `<option value="${esc(o.valor)}">${esc(o.rotulo)}</option>`).join("");
    sel.value = lista.some((o) => o.valor === valor) ? valor : (lista[0] ? lista[0].valor : "");
    return sel.value;
  }
  function pilulas(el, lista, valor, aoMudar) {
    el.innerHTML = lista.map((v) => `<button type="button" data-v="${esc(v)}" class="${v === valor ? "ativo" : ""}">${esc(v)}</button>`).join("");
    el.onclick = (e) => { const b = e.target.closest("button"); if (b) aoMudar(b.dataset.v); };
  }

  function prepararFiltros() {
    const sups = modelo.diretorias();
    F.sup = opcoes($("#fSup"), sups.map((s) => ({ valor: s, rotulo: s })), F.sup);
    const meses = modelo.meses(F.sup);
    const anos = [...new Set(meses.map((m) => m.slice(0, 4)))].filter((a) => a >= "2024").sort().reverse();
    const anoNovo = !anos.includes(F.ano);
    F.ano = opcoes($("#fAno"), anos.map((a) => ({ valor: a, rotulo: a })), anoNovo ? anos[0] : F.ano);
    const ms = meses.filter((m) => m.startsWith(F.ano + "-")).reverse();
    // Ao abrir uma base nova, vai para o mês mais recente.
    const maisRecente = modelo.corte(F.sup).ym;
    if (!F.ym || !ms.includes(F.ym) || (window.__baseNova && ms.includes(maisRecente))) F.ym = ms.includes(maisRecente) ? maisRecente : ms[0];
    window.__baseNova = false;
    F.ym = opcoes($("#fMes"), ms.map((m) => ({ valor: m, rotulo: modelo.rotuloMes(m) })), F.ym);
    F.car = opcoes($("#fCar"), [{ valor: "TODOS", rotulo: "TODOS" }].concat(modelo.opcoes(F.sup, "car")), F.car);
    F.cur = opcoes($("#fCur"), [{ valor: "TODOS", rotulo: "TODOS" }].concat(modelo.opcoes(F.sup, "cur")), F.cur);
    const rfs = modelo.rfsDoAno(F.sup, F.ano).map((x) => x.rf);
    if (!rfs.includes(F.rf)) F.rf = modelo.rfPadrao(F.sup, F.ano);
    pilulas($("#fRF"), rfs, F.rf, (v) => { F.rf = v; mudou(); });
    $("#fRF").closest(".f").hidden = !rfs.length;
    const maxDU = Math.max(...modelo.meses(F.sup).map((m) => modelo.diasUteis(m)), 23);
    const du = [{ valor: "", rotulo: "Mês completo" }].concat(Array.from({ length: maxDU }, (_, i) => ({ valor: String(i + 1), rotulo: `Até o ${i + 1}º dia útil` })));
    F.duMax = +opcoes($("#fDU"), du, F.duMax ? String(F.duMax) : "") || null;
    document.querySelectorAll("#fReaj button").forEach((b) => b.classList.toggle("ativo", (b.dataset.v === "SIM") === F.reaj));
    document.querySelectorAll("#fVisao button").forEach((b) => b.classList.toggle("ativo", b.dataset.v === F.visao));
  }
  function mudou() { prepararFiltros(); salvaFiltros(); render(); }
  $("#fSup").addEventListener("change", (e) => { F.sup = e.target.value; F.car = F.cur = "TODOS"; mudou(); });
  $("#fAno").addEventListener("change", (e) => { F.ano = e.target.value; F.ym = null; mudou(); });
  $("#fMes").addEventListener("change", (e) => { F.ym = e.target.value; mudou(); });
  $("#fCar").addEventListener("change", (e) => { F.car = e.target.value; mudou(); });
  $("#fCur").addEventListener("change", (e) => { F.cur = e.target.value; mudou(); });
  $("#fDU").addEventListener("change", (e) => { F.duMax = +e.target.value || null; mudou(); });
  $("#fReaj").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { F.reaj = b.dataset.v === "SIM"; mudou(); } });
  $("#fVisao").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { F.visao = b.dataset.v; mudou(); } });

  // ---------------- orçamento de referência ----------------
  // Para o mês parcial, compara o realizado com o orçamento até a data da base.
  // Meses sem orçamento no RF escolhido (ex.: RF1T26 em jan–abr) usam o realizado, como num forecast.
  function orcRef(f, rf, ym) {
    const c = modelo.corte(f.sup), m = modelo.mensal(f, ym);
    const total = rf ? modelo.orcamentoMes(f, rf, ym) : null;
    let ateHoje = total;
    if (total != null && m.parcial) {
      if (ym === c.ym && !F.duMax) ateHoje = modelo.orcamentoMes(f, rf, ym, c.data);
      else {
        // corte por dia útil: soma os dias do orçamento até o mesmo dia útil
        const dias = modelo.orcamentoDiario(f, rf, ym), datas = Object.keys(dias).sort();
        ateHoje = datas.slice(0, m.du).reduce((a, d) => a + dias[d], 0);
      }
    }
    return { total, ateHoje, preenchido: total == null };
  }

  // ---------------- render ----------------
  // ---------------- abas ----------------
  const PENDENTES = {};
  $("#abas").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-aba]");
    if (b && b.dataset.aba !== F.aba) { F.aba = b.dataset.aba; salvaFiltros(); render(); window.scrollTo({ top: 0 }); }
  });
  const ABAS_DRE = ["dre", "dremes", "receita"];
  function aplicarAba() {
    // aba salva que não existe mais (ex.: "drivers", retirada na 3.7.0) volta para Arrecadação
    if (F.aba && !document.querySelector(`#abas button[data-aba="${F.aba}"]`)) F.aba = "arrecadacao";
    const aba = F.aba || "arrecadacao", pend = PENDENTES[aba];
    document.querySelectorAll("#abas button[data-aba]").forEach((b) => { b.classList.toggle("ativo", b.dataset.aba === aba); b.setAttribute("aria-selected", b.dataset.aba === aba); });
    $("#abaArrec").hidden = aba !== "arrecadacao";
    $("#abaCaixa").hidden = aba !== "caixa";
    $("#abaOne").hidden = aba !== "onepage";
    $("#abaFech").hidden = aba !== "fechamento";
    $("#abaFc").hidden = aba !== "forecast";
    const ehDre = ABAS_DRE.includes(aba);
    $("#abaDre").hidden = !ehDre;
    // abas de arrecadação sem a planilha carregada (ex.: só a DRE foi lida)
    const semArrec = !modelo && (aba === "arrecadacao" || aba === "caixa" || aba === "onepage" || aba === "fechamento" || aba === "forecast");
    const semDre = !dre && ehDre;
    if (semArrec || semDre) { $("#abaArrec").hidden = $("#abaCaixa").hidden = $("#abaDre").hidden = $("#abaOne").hidden = $("#abaFech").hidden = $("#abaFc").hidden = true; }
    $("#abaPendente").hidden = !(pend || semArrec || semDre);
    document.body.classList.toggle("modo-caixa", aba === "caixa");
    document.body.classList.toggle("modo-pendente", !!pend || ehDre || semArrec || aba === "onepage" || aba === "fechamento" || aba === "forecast");
    document.body.classList.toggle("modo-onepage", aba === "onepage" && !semArrec);
    document.body.classList.toggle("modo-fech", aba === "fechamento" && !semArrec);
    if (semArrec) $("#pendenteMsg").innerHTML = `<h2>Planilha de arrecadação não carregada</h2><p>Conecte a pasta com a planilha <b>Arrecadação Diária</b> (fora de "Fechamentos").</p>`;
    else if (semDre) $("#pendenteMsg").innerHTML = `<h2>DRE não carregada</h2><p>Não encontrei os arquivos <b>DRE_LESTE_MM.AA.csv</b> e <b>DRE_INTERIOR_MM.AA.csv</b>. Eles podem ficar em qualquer subpasta da <b>HOST_BASES</b> (fora das pastas de Fechamento). Conecte a pasta HOST_BASES.</p>`;
    else if (pend) $("#pendenteMsg").innerHTML = `<h2>${pend[0]}</h2><p>Esta aba depende do <b>${pend[1]}</b>, que vamos conectar na próxima etapa.
      Por enquanto estão prontas as abas <b>DRE</b>, <b>DRE mês a mês</b>, <b>Caixa</b> e <b>Arrecadação</b>.</p>`;
    return aba;
  }

  function renderDREAba(aba) {
    const sups = dre.diretorias();
    const est = { sup: sups.includes(F.sup) ? F.sup : sups[0] };
    const rfs = dre.rfs(est.sup).map((x) => x.rf);
    est.rf = rfs.includes(F.dreRf) ? F.dreRf : dre.rfPadrao(est.sup);
    const ms = dre.meses(est.sup);
    est.ym = ms.includes(F.dreYm) ? F.dreYm : ms[ms.length - 1];
    est.ind = F.dreInd;
    est.rcSerie = F.rcSerie;
    est.rcVisao = F.rcVisao;
    const muda = (k, v) => {
      if (k === "sup") F.sup = v; else if (k === "rf") F.dreRf = v; else if (k === "ym") F.dreYm = v; else if (k === "ind") F.dreInd = v; else if (k === "rcSerie") F.rcSerie = v; else if (k === "rcVisao") F.rcVisao = v;
      if (k === "sup" && modelo) prepararFiltros();
      salvaFiltros(); render();
    };
    $("#titulo").textContent = `${est.sup} · DRE Comercial e Receita`;
    window.DRE.renderControles($("#dreControles"), dre, est, muda);
    ({ dre: window.DRE.renderDRE, dremes: window.DRE.renderMesAMes, receita: window.DRE.renderReceita })[aba]($("#dreConteudo"), dre, est, muda);
  }

  let parcialAberto = false, abaParcial = null;
  function renderParcial(aba) {
    const el = $("#avisoParcial"); if (!el) return;
    abaParcial = aba;
    const abaOk = modelo && ["arrecadacao", "caixa", "onepage", "fechamento", "forecast"].includes(aba);
    const pc = abaOk && parcial && parcial[F.sup];
    // meta ajustada (ex.: RF3T26 de dez/26 sem o reajuste): no mês escolhido; Caixa e Fechamento mostram o ano todo
    const ajs = !abaOk ? [] : (["caixa", "fechamento"].includes(aba) ? Array.from({ length: 12 }, (_, i) => `${F.ym.slice(0, 4)}-${String(i + 1).padStart(2, "0")}`) : [F.ym])
      .map((ym) => ({ ym, x: modelo.metaAjustada("RF3T26", F.sup, ym) })).filter((a) => a.x);
    if (!pc && !ajs.length) { el.hidden = true; return; }
    const br = (d) => (d ? d.slice(8, 10) + "/" + d.slice(5, 7) : "—"), c = modelo.corte(F.sup);
    const arqs = pc ? (parcial.arquivos || []).map((a) => String(a.nome).split("/").pop()) : [];
    const sup = F.sup === "LESTE" ? "Leste" : "Interior";
    const miAj = (v) => "R$ " + N2.format(v / 1e6) + " Mi", mesAj = (ym) => modelo.rotuloMes(ym).slice(0, 3).toLowerCase() + "/" + ym.slice(2, 4);
    el.className = "aviso-parcial" + (parcialAberto ? " aberto" : "");
    el.innerHTML = `<button type="button" class="ap-resumo" aria-expanded="${parcialAberto}" title="Clique para ${parcialAberto ? "fechar" : "ver"} os detalhes">`
      + (pc ? `<span class="ap-chip forte">⚠ Atualização parcial</span><span class="ap-chip">Acomp. ${br(pc.de)} a ${br(c.data)}</span>`
        + `<span class="ap-chip">Diária até ${br(pc.diariaAte)}</span>` : "")
      + ajs.map((a) => `<span class="ap-chip forte">⚠ Meta ${mesAj(a.ym)} ajustada</span><span class="ap-chip">RF3T26 ${esc(a.x.motivo)}: ${miAj(a.x.ajustada)}</span>`).join("")
      + `<span class="ap-seta">${parcialAberto ? "▴ fechar" : "▾ detalhes"}</span></button>`
      + (parcialAberto ? `<div class="ap-det">`
        + (pc ? `${esc(sup)}: os dias ${br(pc.de)} a ${br(c.data)} vêm do Acomp. de Arrecadação, porque a Arrecadação Diária só está completa até ${br(pc.diariaAte)}.`
          + ` Valores estimados: a diferença para a Diária costuma ficar abaixo de 1%.<br>Repasse, Desconto SAC, notas pagas e perfil de pagamento seguem até ${br(pc.diariaAte)}.`
          + ` O aviso some quando entrar a Arrecadação Diária atualizada.${arqs.length ? `<br><em>Arquivos: ${esc(arqs.join(", "))}</em>` : ""}` : "")
        + ajs.map((a) => `${pc ? "<br><br>" : ""}${esc(sup)}: a meta RF3T26 de ${mesAj(a.ym)} usa a meta revisada ${esc(a.x.motivo)} (<b>${miAj(a.x.ajustada)}</b>, mesmos valores do ${esc(a.x.de)}`
          + ` e da coluna "RF3_26_Reajustado" da Arrecadação Diária). Pela planilha de orçamento, com o reajuste, a meta seria <b>${miAj(a.x.original)}</b>`
          + ` (${a.x.ajustada - a.x.original < 0 ? "−" : "+"}${miAj(Math.abs(a.x.ajustada - a.x.original))}). Vale só para ${mesAj(a.ym)}.`).join("")
        + `</div>` : "");
    el.querySelector(".ap-resumo").onclick = () => { parcialAberto = !parcialAberto; renderParcial(abaParcial); };
    el.hidden = false;
  }
  // seletor de superintendência no menu lateral: vale para todas as abas
  function pintarSup() {
    const s = F.sup || "LESTE";
    document.querySelectorAll("#navSup button").forEach((b) => b.classList.toggle("ativo", b.dataset.v === s));
    // identidade por cor: Leste em azul claro, Interior em turquesa claro (fundo, faixa do cabeçalho e seletor)
    document.body.classList.toggle("sup-interior", s === "INTERIOR"); document.body.classList.toggle("sup-leste", s !== "INTERIOR");
    $("#sobretitulo").textContent = `Águas do Rio · Superintendência ${s === "INTERIOR" ? "Interior" : "Leste"}`;
  }
  $("#navSup").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.dataset.v === F.sup) return;
    F.sup = b.dataset.v; F.car = F.cur = "TODOS";
    if (modelo) mudou(); else { salvaFiltros(); render(); }
  });
  function render() {
    if (!modelo && !dre) { pintarSup(); return; }
    const aba = aplicarAba();
    pintarSup();
    renderParcial(aba);
    if (ABAS_DRE.includes(aba) && dre) { renderFrescor(); renderDREAba(aba); return; }
    if (!modelo || !F.ym) { renderFrescor(); return; }
    if (aba === "caixa") { renderFrescor(); renderCaixa(); return; }
    if (aba === "onepage") { renderFrescor(); renderOnePage(); return; }
    if (aba === "fechamento") { renderFrescor(); renderFechamento(); return; }
    if (aba === "forecast") { renderFrescor(); renderForecast(); return; }
    if (aba !== "arrecadacao") { renderFrescor(); return; }
    const f = filtro(), ym = F.ym, rf = F.rf, c = modelo.corte(F.sup);
    const m = modelo.mensal(f, ym), orc = orcRef(f, rf, ym), temOrc = modelo.orcamentoDisponivel(f) && orc.total != null;
    const anoAnt = (+ym.slice(0, 4) - 1) + ym.slice(4);
    const meta = modelo.meta;

    $("#titulo").textContent = `${F.sup} · Acompanhamento de Arrecadação`;
    $("#infoBase").innerHTML = `Base: <b>${esc(meta.arquivo)}</b> · atualizada até <b>${dataBR(c.data)}</b> (${c.du}º dia útil) · Eq.: Reajustes <b>${F.reaj ? "SIM" : "NÃO"}</b>`;
    const selo = $("#seloParcial");
    if (m.parcial) {
      selo.hidden = false;
      selo.textContent = ym === c.ym && !F.duMax ? `Mês parcial · até ${dataBR(c.data)} · ${m.du} de ${modelo.diasUteis(ym)} dias úteis` : `Corte: até o ${m.du}º dia útil de ${modelo.diasUteis(ym)}`;
    } else selo.hidden = true;

    renderFrescor();
    renderKpis(f, ym, m, orc, temOrc, anoAnt);
    renderBarrasMeta(m, orc, temOrc, c);
    renderDiario(f, ym, rf, m, temOrc);
    renderTrimestres(f, ym, rf);
    renderSemanas(f, ym, rf, temOrc);
    renderMini(f, ym, anoAnt);
    renderHistoricos(f, ym, rf);
    renderResumo(f, ym, rf);
    renderAcumulado(f, ym, rf);
    renderComparativa(f, ym, anoAnt);
    renderMetodologia(f, c);
  }

  // Card com dois indicadores complementares lado a lado
  function kpiDuplo(cls, partes) {
    return `<div class="kpi duplo ${cls}">${partes.map(([r, v, d]) => `<div><div class="rot">${r}</div><div class="val">${v}</div><div class="det">${d}</div></div>`).join("")}</div>`;
  }
  function kpi(rot, val, det, cls = "") {
    return `<div class="kpi ${cls}"><div class="rot">${rot}</div><div class="val">${val}</div><div class="det">${det}</div></div>`;
  }

  function renderKpis(f, ym, m, orc, temOrc, anoAnt) {
    const ant = modelo.comparavel(f, ym, modelo.somaMes(ym, -1)), yoy = modelo.comparavel(f, ym, anoAnt);
    const ref = orc.ateHoje, at = temOrc && ref ? m.arr / ref : null;
    const fc = fcFiltro(f, ym);
    const ytd = modelo.acumuladoAno(f, ym), ytdAnt = modelo.acumuladoAno(f, anoAnt, m.parcial ? m.du : null);
    const ganho = var_(ytd, ytdAnt);
    const semOrc = !modelo.orcamentoDisponivel(f) ? "Orçamento só existe com Carteira e Curva = TODOS" : "Sem orçamento neste mês";
    const det = (a, b) => `${sinal(var_(a, b.comp ? b.comp : null))} vs M-1`;
    const varios = (a, b, c) => `${sinal(var_(a, b))} M-1 · ${sinal(var_(a, c))} ano ant.`;
    const negMoeda = (v) => !ok(v) || Math.abs(v) < 1 ? `<span class="sem">—</span>` : `<span class="${v < 0 ? "vneg" : ""}">${v < 0 ? "−" : ""}${moeda(Math.abs(v))}</span>`;
    const ateData = m.parcial ? " até a data" : "";
    const aj = temOrc && F.rf && f.car === "TODOS" && f.cur === "TODOS" ? modelo.metaAjustada(F.rf, f.sup, ym) : null;
    const liq = m.arr + (m.desc || 0) + (m.rep || 0);
    const html = [
      // 1. realizado: comercial em destaque, líquida embaixo, % vs RF (números alinhados à esquerda, como nos outros cards)
      `<div class="kpi real-destaque"><div class="rot">Realizado</div>
        <div class="kpi-rot2">Comercial (C)</div><div class="val">${moeda(m.arr)}</div>
        <div class="kpi-sub"><span>Líquida (L)</span><b>${moeda(liq)}</b>
        <small>${temOrc
          ? `<span class="cl" title="C = arrecadação comercial (bruta) · L = arrecadação líquida (comercial − desconto SAC − repasse), ambas comparadas com o ${F.rf}${ateData}">C: ${sinal(at - 1)} <i>|</i> L: ${sinal(liq / ref - 1)}</span> vs ${F.rf}${ateData}`
          : semOrc}</small></div></div>`,
      // 2. repasse e desconto
      `<div class="kpi rep-desc"><div class="rot">Repasse e desconto SAC</div>
        <div class="kpi-rot2">Repasse</div><div class="val">${negMoeda(m.rep)}</div>
        <div class="kpi-sub"><span>Desconto SAC</span><b>${negMoeda(m.desc)}</b>
        <small>Total: ${negMoeda((m.rep || 0) + (m.desc || 0))}${ateData}${m.temRep === false ? ` <span class="sem" title="A planilha de arrecadação ainda não tem a aba Repasse">· sem repasse na base</span>` : ""}</small></div></div>`,
      // 3. RF com o atingimento embaixo
      `<div class="kpi ${temOrc ? (at >= 1 ? "bom" : "ruim") : ""}"><div class="rot">${F.rf || "Orçamento"}${aj ? `<span class="kpi-aj" title="${esc(`Meta revisada ${aj.motivo} (valores do ${aj.de}). Pela planilha de orçamento, com o reajuste: ${moeda(aj.original)}.`)}">ajustado*</span>` : ""}</div>
        <div class="val">${temOrc ? moeda(orc.total) : "—"}</div>${aj ? `<div class="kpi-aj-orig">* com reajuste: ${moeda(aj.original)}</div>` : ""}
        <div class="det">${temOrc ? (m.parcial ? `Até a data: <b>${moeda(orc.ateHoje)}</b>` : "Orçamento do mês") : semOrc}</div>
        ${temOrc ? `<div class="kpi-sub"><span>Atingimento</span><b>${pct(at)}</b><small>${m.parcial ? `mês inteiro: ${pct(m.arr / orc.total)}` : "realizado ÷ orçamento"}</small></div>` : ""}
        ${fc && fc.fechado ? `<div class="kpi-fc" title="Mês fechado: o que o forecast previu contra o realizado. Final = forecast feito no penúltimo dia útil; inicial = feito no 1º dia útil. Acurácia = 100% − |erro|.">Forecast final: <b>${moeda(fc.final)}</b> <small>(acurácia ${pct(1 - Math.abs(fc.eFinal))})</small>${fc.inicial ? ` · inicial <b>${moeda(fc.inicial.total)}</b> <small>(acurácia ${pct(1 - Math.abs(fc.inicial.eIniMes))})</small>` : ""}</div>` : fc ? `<div class="kpi-fc" title="Forecast do fechamento do mês (vencimento por carteira + curva de pagamento). Acurácia = 100% − erro médio neste ponto do mês nos últimos 12 meses.">Forecast do mês: <b>${moeda(fc.total)}</b>${fc.mae != null ? ` <small>(acurácia ${pct(1 - fc.mae)})</small>` : ""}${temOrc ? ` · <span class="${fc.total >= orc.total ? "" : "vneg"}">${pct(fc.total / orc.total)} do ${F.rf}</span>` : ""}</div>` : ""}</div>`,
      // 4. faturas pagas
      kpi("Faturas pagas", inteiro(m.fat), varios(m.fat, ant.comp.fat, yoy.comp.fat)),
      // 5. economias (principal) e clientes pagantes embaixo
      `<div class="kpi"><div class="rot">Economias pagantes</div><div class="val">${inteiro(m.eco)}</div>
        <div class="det">${varios(m.eco, ant.comp.eco, yoy.comp.eco)}</div>
        <div class="kpi-sub"><span>Clientes pagantes</span><b>${inteiro(m.cli)}</b><small>${varios(m.cli, ant.comp.cli, yoy.comp.cli)}</small></div></div>`,
      // 6. ganho real acumulado
      kpi("Ganho real acumulado", ok(ganho) ? `<span class="${ganho >= 0 ? "pos" : "neg"}">${pctSinal(ganho)}</span>` : "—", `Jan–${modelo.rotuloMes(ym).slice(0, 3)}: ${moeda(ytd)} vs ${moeda(ytdAnt)}`, ok(ganho) ? (ganho >= 0 ? "bom" : "ruim") : ""),
    ];
    void det;
    $("#kpis").innerHTML = html.join("");
  }

  // forecast só no recorte completo da diretoria (sem carteira, curva ou limite de dias úteis)
  const fcFiltro = (f, ym) => (f.car === "TODOS" && f.cur === "TODOS" && !f.duMax ? forecast(f.sup, ym) : null);
  function renderBarrasMeta(m, orc, temOrc, c) {
    const el = $("#barrasMeta");
    if (!temOrc || !m.parcial) { el.innerHTML = ""; return; }
    const p1 = m.arr / orc.ateHoje, p2 = m.arr / orc.total, fc = fcFiltro(filtro(), F.ym), pf = fc && !fc.fechado ? fc.total / orc.total : null;
    const rot = (F.duMax ? `Até o ${m.du}º dia útil` : `Parcial · 01 a ${diaMes(c.data)} (${m.du} dias úteis)`) + ` · realizado ÷ ${F.rf} previsto até a data`;
    el.innerHTML = `
      <div><div class="bm-cab"><span>${rot}</span><span class="num">${moeda(m.arr)} de ${moeda(orc.ateHoje)} · ${pct(p1)}</span></div>
      <div class="bm-trilho"><div class="bm-barra" style="width:${Math.min(100, p1 * 100)}%"></div></div></div>
      <div><div class="bm-cab"><span>Meta final do mês · realizado ÷ ${F.rf} do mês inteiro <small class="bm-obs">(o previsto até a data é ${pct(orc.ateHoje / orc.total)} do mês)</small></span><span class="num">${moeda(m.arr)} de ${moeda(orc.total)} · ${pct(p2)}${pf ? ` <span class="bm-fc-t">┊ forecast <b class="${pf < 1 ? "vneg" : ""}">${pct(pf)}</b></span>` : ""}</span></div>
      <div class="bm-trilho"><div class="bm-barra clara" style="width:${Math.min(100, p2 * 100)}%"></div>${pf ? `<div class="bm-fc" style="left:${Math.min(99.5, pf * 100)}%" title="Forecast do mês: ${moeda(fc.total)}"></div>` : ""}</div></div>`;
  }

  // visão do gráfico diário: "dia" (valor de cada dia) ou "acum" (acumulado do mês), lembrada no navegador
  let modoDiario = (() => { try { return localStorage.getItem("dre_arrec:modoDiario") === "acum" ? "acum" : "dia"; } catch (e) { return "dia"; } })();
  function renderDiario(f, ym, rf, m, temOrc) {
    const acum = modoDiario === "acum";
    document.querySelectorAll("#modoDiario button").forEach((b) => {
      b.classList.toggle("ativo", b.dataset.modo === modoDiario);
      b.onclick = () => { if (modoDiario === b.dataset.modo) return; modoDiario = b.dataset.modo; try { localStorage.setItem("dre_arrec:modoDiario", modoDiario); } catch (e) {} renderDiario(f, ym, rf, m, temOrc); };
    });
    $("#tituloDiario").textContent = acum ? "Arrecadação acumulada no mês × orçamento" : "Arrecadação diária × orçamento";
    const dia = modelo.diario(f, ym), orc = temOrc ? modelo.orcamentoDiario(f, rf, ym) : {};
    const fc = fcFiltro(f, ym), fcDia = {};
    if (fc) for (const d of fc.dias) if (d.data) fcDia[d.data] = d.v;
    // forecast inicial (1º dia útil): linha opcional, ligada no botão
    const ini = fc && fc.inicial, bIni = $("#fcIniDiario");
    bIni.hidden = !ini; bIni.setAttribute("aria-pressed", verFcIni() ? "true" : "false"); bIni.classList.toggle("ativo", verFcIni());
    bIni.onclick = () => { alternarFcIni(); renderDiario(f, ym, rf, m, temOrc); };
    const util = (d) => window.Feriados.diaUtil(d);
    const datas = [...new Set([...Object.keys(dia).filter((d) => dia[d].arr > 0.01 && !(d in fcDia)), ...Object.keys(orc), ...Object.keys(fcDia)])].filter(util).sort()
      .filter((d) => !F.duMax || (dia[d] ? dia[d].du : Infinity) <= F.duMax || (!dia[d] && Object.keys(orc).sort().indexOf(d) < F.duMax));
    const mil = m.arr < 2e6, div = mil ? 1e3 : 1e6, un = mil ? "mil" : "Mi", dec = mil ? 0 : 2;
    let real = datas.map((d) => (dia[d] && !(d in fcDia) ? dia[d].arr / div : null));
    let prevF = datas.map((d) => (d in fcDia ? fcDia[d] / div : null));
    // créditos de fim de semana e feriado não viram ponto no gráfico, mas entram no acumulado
    const credAte = (d) => Object.keys(dia).reduce((a, x) => (x <= d && !(x in fcDia) ? a + dia[x].arr / div : a), 0);
    let iniL = null;
    if (ini && verFcIni() && ini.data) {
      const iniDia = {}; for (const d of ini.dias) if (d.data) iniDia[d.data] = d.v / div;
      let s = acum ? credAte(ini.data) : 0;
      iniL = datas.map((d) => (d < ini.data ? null : d === ini.data ? (acum ? s : dia[d] ? dia[d].arr / div : null) : iniDia[d] == null ? null : acum ? (s += iniDia[d]) : iniDia[d]));
    }
    if (acum) { // soma corrida: realizado até o último dia realizado e, depois dele, o forecast
      real = real.map((v, i) => (v == null ? null : credAte(datas[i])));
      let s = real.reduce((a, v) => (v == null ? a : v), 0);
      prevF = prevF.map((v) => (v == null ? null : (s += v)));
    }
    // a linha do forecast sai do último dia realizado
    const iUlt = real.map((v, i) => (v != null ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
    if (fc && iUlt >= 0 && prevF.some((v) => v != null)) prevF[iUlt] = real[iUlt];
    let plan = datas.map((d) => (orc[d] != null ? orc[d] / div : null));
    if (acum) { let s = 0; plan = plan.map((v) => (v == null ? null : (s += v))); }
    $("#dicaDiario").textContent = (temOrc ? `Barras = ${rf} ${acum ? "acumulado" : "do dia"} · linha = realizado${acum ? " acumulado" : ""} · ▲▼ = diferença ${acum ? "acumulada " : ""}(R$ ${un})` : `Linha = realizado ${acum ? "acumulado" : "do dia"} · orçamento não existe neste recorte`)
      + (fc && !fc.fechado ? ` · tracejado cinza = forecast dos dias em aberto (mês: ${moeda(fc.total)})` : "")
      + (ini && verFcIni() ? ` · pontilhado laranja = forecast inicial, feito no 1º dia útil (mês: ${moeda(ini.total)})` : "");
    const fmt = (v) => nf(dec).format(v);
    const ds = [G.linha("Realizado", real, COR.real, { order: 1 })];
    if (fc && !fc.fechado) ds.push(G.linha("Forecast", prevF, "#9AA0B4", { order: 0, borderDash: [6, 4], pointRadius: (c) => (c.dataIndex === iUlt ? 0 : 3), pointBackgroundColor: "#FFFFFF", pointBorderColor: "#9AA0B4", spanGaps: false }));
    if (temOrc) ds.push(G.barra(rf, plan, COR.orc, { order: 2 }));
    const iIni = iniL ? ds.push(G.linha("Forecast inicial", iniL, COR_FC_INI, { order: -1, borderDash: [2, 3], borderWidth: 2, pointRadius: 0, spanGaps: true })) - 1 : -1;
    G.desenhar("gDiario", {
      data: { labels: datas.map((d) => d.slice(8, 10)), datasets: ds },
      plugins: [
        G.pluginRotulos(0, (i, v) => fmt(v)),
        // valor do último dia do forecast, em cinza
        fc && !fc.fechado ? G.pluginRotulos(1, (i, v) => (i === prevF.length - 1 && i !== iUlt ? fmt(v) : null), "#6B7186") : { id: "nadaFc" },
        iIni >= 0 ? G.pluginRotulos(iIni, (i, v) => (i === iniL.length - 1 ? fmt(v) : null), COR_FC_INI_TXT) : { id: "nadaIni" },
        temOrc ? G.pluginDeltas((i) => real[i] != null && plan[i] != null ? { texto: fmt(Math.abs(real[i] - plan[i])), positivo: real[i] >= plan[i] } : null, { alto: 6 }) : { id: "nada" },
      ],
      options: {
        maintainAspectRatio: false, layout: { padding: { top: temOrc ? 22 : 8 } },
        interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "bottom" }, tooltip: { callbacks: {
          title: (it) => dataBR(datas[it[0].dataIndex]),
          label: (c) => `${c.dataset.label}: R$ ${fmt(c.parsed.y)} ${un}`,
          afterBody: (it) => { const i = it[0].dataIndex; return real[i] != null && plan[i] != null ? `Diferença: ${real[i] >= plan[i] ? "+" : "−"}R$ ${fmt(Math.abs(real[i] - plan[i]))} ${un}` : ""; },
        } } },
        scales: { y: { beginAtZero: true, title: { display: true, text: "R$ " + (mil ? "milhares" : "milhões") }, grid: { color: COR.grade }, border: { display: false } },
          x: { grid: { display: false } } },
      },
    });
  }

  function renderTrimestres(f, ym, rf) {
    const ano = ym.slice(0, 4), mesSel = +ym.slice(5, 7);
    $("#tituloTri").textContent = `${ano} · desempenho trimestral e acumulado — realizado × ${rf || "orçamento"}`;
    const card = (nome, ms, cls) => {
      let r = 0, o = 0, faltou = false, parcial = null;
      ms.forEach((x) => { const mm = modelo.mensal(f, x), ob = orcRef(f, rf, x); r += mm.arr; if (mm.parcial) parcial = mm; if (ob.total == null) { o += mm.arr; faltou = true; } else o += ob.ateHoje; });
      const temOrc = modelo.orcamentoDisponivel(f) && rf;
      const dMi = r - o, txtD = (dMi >= 0 ? "+" : "−") + "R$ " + N2.format(Math.abs(dMi) / 1e6) + " Mi · " + pctSinal(var_(r, o));
      return `<div class="tri ${cls}"><b>${nome}</b>
        <div class="l"><span>Realizado</span><span>${moeda(r)}</span></div>
        <div class="l"><span>${rf || "Orçamento"}${faltou ? "*" : ""}</span><span>${temOrc ? moeda(o) : "—"}</span></div>
        <div class="l"><span>Δ</span><span>${temOrc ? sinal(var_(r, o), txtD) : "—"}</span></div>${parcial && temOrc ? `<div class="tri-nota">${modelo.rotuloMes(ms[ms.length - 1])} parcial: orçamento até o ${parcial.du}º dia útil</div>` : ""}</div>`;
    };
    const out = [];
    for (let q = 0; q < 4; q++) {
      const ini = q * 3 + 1;
      if (ini > mesSel) break;
      const ms = [];
      for (let k = ini; k < ini + 3 && k <= mesSel; k++) ms.push(ano + "-" + String(k).padStart(2, "0"));
      out.push(card(`${q + 1}º tri.`, ms, mesSel >= ini && mesSel < ini + 3 ? "atual" : ""));
    }
    const ytd = Array.from({ length: mesSel }, (_, i) => ano + "-" + String(i + 1).padStart(2, "0"));
    out.push(card(`Acumulado · até ${modelo.rotuloMes(ym)}`, ytd, "ytd"));
    $("#trimestres").innerHTML = out.join("");
  }

  function renderSemanas(f, ym, rf, temOrc) {
    const sem = modelo.semanas(f, temOrc ? rf : null, ym);
    $("#dicaSemanal").textContent = `${temOrc ? rf + " × realizado" : "Realizado"} · clique na semana para ver os dias · sábados, domingos e feriados ficam de fora`;
    const linhas = sem.map((s) => {
      const futura = s.dias.every((x) => x.futuro);
      const ref = s.aberta ? s.orcAteHoje : s.orc, d = temOrc && ref ? s.real / ref - 1 : null;
      const dias = s.dias.map((x) => `<tr><td>${diaMes(x.data)}</td><td>${temOrc ? moeda(x.orc) : "—"}</td><td>${x.futuro ? "—" : moeda(x.real)}</td><td>${temOrc && !x.futuro && x.orc ? sinal(x.real / x.orc - 1) : "—"}</td></tr>`).join("");
      return `<div class="semana ${s.aberta ? "aberta" : ""}">
        <button type="button" class="sem-linha" aria-expanded="false">
          <span><b><span class="seta">›</span>Semana ${s.n}</b><small>${diaMes(s.ini)} a ${diaMes(s.fim)} · ${s.aberta ? "em aberto" : "fechada"}</small></span>
          <span class="orc">${temOrc ? moeda(s.orc) : "—"}${temOrc && s.aberta && futura !== true ? `<small>até hoje ${moeda(s.orcAteHoje)}</small>` : ""}</span><span class="real">${futura ? "—" : moeda(s.real)}</span><span>${futura ? "—" : sinal(d)}</span>
        </button>
        <div class="sem-dias"><table><thead><tr><th>Dia</th><th>${temOrc ? rf : "Orçamento"}</th><th>Realizado</th><th>Δ</th></tr></thead><tbody>${dias}</tbody></table></div>
      </div>`;
    }).join("");
    $("#semanas").innerHTML = `<div class="sem-acoes"><button type="button" class="link-btn" id="semTodas">Abrir todas</button></div><div class="sem-cab"><span>Semana</span><span>${temOrc ? rf : "Orçamento"}</span><span>Realizado</span><span>Δ</span></div>${linhas || '<div class="dica">Sem dias com arrecadação neste mês.</div>'}`;
    $("#semanas").onclick = (e) => {
      if (e.target.id === "semTodas") {
        const todas = [...document.querySelectorAll("#semanas .semana")], abrir = todas.some((x) => !x.classList.contains("expandida"));
        todas.forEach((x) => { x.classList.toggle("expandida", abrir); x.querySelector(".sem-linha").setAttribute("aria-expanded", abrir); });
        e.target.textContent = abrir ? "Fechar todas" : "Abrir todas";
        return;
      }
      const b = e.target.closest(".sem-linha"); if (!b) return;
      const s = b.parentElement; s.classList.toggle("expandida"); b.setAttribute("aria-expanded", s.classList.contains("expandida"));
    };
  }

  function renderMini(f, ym, anoAnt) {
    const ant = modelo.comparavel(f, ym, modelo.somaMes(ym, -1)), yoy = modelo.comparavel(f, ym, anoAnt);
    const nota = ant.mesmoDU ? ` · até o ${ant.mesmoDU}º dia útil` : "";
    const card = (rot, a, b, fmt, sufixo) => {
      const v = var_(a, b);
      return `<div><div class="rot">${rot}</div><div class="val ${ok(v) ? (v >= 0 ? "pos" : "neg") : ""}">${ok(v) ? pctSinal(v) : "—"}</div>
        <div class="det"><b>${fmt(a)}</b> vs <b>${fmt(b)}</b>${sufixo}${nota}</div></div>`;
    };
    $("#mini").innerHTML = [
      card(`Arrecadação · vs ${modelo.rotuloMes(modelo.somaMes(ym, -1))}`, ant.atual.arr, ant.comp.arr, moeda, ""),
      card(`Arrecadação · vs ${modelo.rotuloMes(anoAnt)}`, yoy.atual.arr, yoy.comp.arr, moeda, ""),
      card(`Faturas pagas · vs ${modelo.rotuloMes(modelo.somaMes(ym, -1))}`, ant.atual.fat, ant.comp.fat, inteiro, " faturas"),
      card(`Economias pagantes · vs ${modelo.rotuloMes(anoAnt)}`, yoy.atual.eco, yoy.comp.eco, inteiro, " economias"),
    ].join("");
  }

  const mesesDoAno = (ano) => Array.from({ length: 12 }, (_, i) => ano + "-" + String(i + 1).padStart(2, "0"));
  const rotulosAno = (ano) => mesesDoAno(ano).map((m) => modelo.rotuloMes(m).slice(0, 3));

  function renderHistoricos(f, ym, rf) {
    const ano = ym.slice(0, 4), anoAnt = String(+ano - 1), lista = mesesDoAno(ano), sel = +ym.slice(5, 7) - 1;
    const temOrc = modelo.orcamentoDisponivel(f) && rf;
    const atual = lista.map((m, i) => (i <= sel ? modelo.mensal(f, m) : null));
    const ant = mesesDoAno(anoAnt).map((m, i) => modelo.mensal(f, m, atual[i] && atual[i].parcial ? atual[i].du : null));
    const real = atual.map((x) => (x ? x.arr / 1e6 : null));
    const orcs = lista.map((m) => (temOrc ? orcRef(f, rf, m) : null));
    const semOrc = orcs.map((o, i) => !!o && o.total == null && real[i] != null);
    const plan = orcs.map((o, i) => (o && o.total != null ? o.total / 1e6 : semOrc[i] ? real[i] : null));
    const planComp = orcs.map((o) => (o && o.ateHoje != null ? o.ateHoje / 1e6 : null));
    $("#dicaHist").textContent = temOrc ? `Linha cheia = realizado · tracejada = ${rf} · ▲▼ = diferença no topo (R$ Mi)` : "Linha = realizado (R$ Mi)";
    const ds = [G.linha("Realizado", real, COR.real, { pointStyle: atual.map((x) => (x && x.parcial ? "rectRot" : "circle")) })];
    if (temOrc) ds.push(G.linha(rf, plan, COR.projecao, { borderDash: [6, 5], pointRadius: 3, order: 2 }));
    G.desenhar("gHist", {
      data: { labels: rotulosAno(ano), datasets: ds },
      plugins: [temOrc ? G.pluginDeltas((i) => real[i] != null && planComp[i] != null ? { texto: N1.format(Math.abs(real[i] - planComp[i])), positivo: real[i] >= planComp[i], forte: i === sel } : null) : { id: "nada" }],
      options: opcoesLinha("Mi", 2, { padding: { top: temOrc ? 22 : 8 }, comeco: false, extraTooltip: (i) => [atual[i] && atual[i].parcial ? "Mês parcial" : "", semOrc[i] ? `Sem ${rf} neste mês: orçamento = realizado` : ""].filter(Boolean).join("\n") }),
    });

    const comp = (id, campo) => {
      const cur = atual.map((x) => (x ? x[campo] : null)), prev = ant.map((x) => (x.temDados ? x[campo] : null));
      G.desenhar(id, {
        data: { labels: rotulosAno(ano), datasets: [G.linha(ano, cur, COR.real), G.barra(anoAnt, prev, COR.anterior)] },
        plugins: [G.pluginDeltas((i) => cur[i] != null && prev[i] ? { texto: N1.format(Math.abs((cur[i] / prev[i] - 1) * 100)) + "%", positivo: cur[i] >= prev[i] } : null)],
        options: opcoesLinha("", 0, { padding: { top: 22 } }),
      });
    };
    comp("gFat", "fat");
    comp("gEco", "eco");

    const cur = atual.map((x) => (x ? x.arr / 1e6 : null)), prev = ant.map((x) => (x.temDados ? x.arr / 1e6 : null));
    $("#dicaGanho").innerHTML = F.reaj ? `Barras = ${anoAnt} equalizado pelos reajustes · linha = ${ano} · ▲▼ = ganho real` : `<b>Atenção:</b> Eq.: Reajustes = NÃO, o ganho é nominal (inclui reajuste tarifário)`;
    G.desenhar("gGanho", {
      data: { labels: rotulosAno(ano), datasets: [G.linha(ano, cur, COR.real), G.barra(anoAnt + (F.reaj ? " (eq.)" : ""), prev, COR.anterior)] },
      plugins: [G.pluginDeltas((i) => cur[i] != null && prev[i] ? { texto: N1.format(Math.abs((cur[i] / prev[i] - 1) * 100)) + "%", positivo: cur[i] >= prev[i] } : null)],
      options: opcoesLinha("Mi", 2, { padding: { top: 22 } }),
    });
  }

  function opcoesLinha(un, dec, o = {}) {
    const fmt = (v) => nf(dec).format(v) + (un ? " " + un : "");
    return {
      maintainAspectRatio: false, layout: { padding: { top: (o.padding && o.padding.top) || 8 } },
      interaction: { mode: "index", intersect: false },
      plugins: { legend: { position: "bottom" }, tooltip: { callbacks: {
        label: (c) => c.parsed.y == null ? null : `${c.dataset.label}: ${un === "Mi" ? "R$ " : ""}${fmt(c.parsed.y)}`,
        afterBody: (it) => (o.extraTooltip ? o.extraTooltip(it[0].dataIndex) : ""),
      } } },
      scales: { y: { beginAtZero: o.comeco !== false, grace: "8%", ticks: { callback: (v) => (un === "Mi" ? N0.format(v) + " Mi" : v >= 1000 ? N0.format(v / 1000) + " mil" : N0.format(v)) }, grid: { color: COR.grade }, border: { display: false } },
        x: { grid: { display: false } } },
    };
  }

  function renderResumo(f, ym, rf) {
    const ano = ym.slice(0, 4), sel = +ym.slice(5, 7);
    const temOrc = modelo.orcamentoDisponivel(f);
    const rfs = temOrc ? modelo.rfsDoAno(F.sup, ano).map((x) => x.rf) : [];
    $("#dicaResumo").textContent = `Jan a ${modelo.rotuloMes(ym)} · Δ e atingimento contra ${rf || "—"}${modelo.mensal(f, ym).parcial ? " · mês parcial contra o orçamento até a data" : ""}`;
    let h = `<thead><tr><th>Mês</th><th>Realizado</th>${rfs.map((r) => `<th class="${r === rf ? "atual" : ""}">${r}</th>`).join("")}<th>Δ vs ${rf || "—"}</th><th>Ating. ${rf || ""}</th><th>Clientes</th><th>Faturas</th><th>Economias</th></tr></thead><tbody>`;
    let tR = 0, tO = 0, faltou = false;
    for (let i = 1; i <= sel; i++) {
      const m = ano + "-" + String(i).padStart(2, "0"), x = modelo.mensal(f, m), o = orcRef(f, rf, m);
      tR += x.arr; if (o.total == null) { tO += x.arr; faltou = true; } else tO += o.ateHoje;
      const at = o.ateHoje ? x.arr / o.ateHoje : null;
      h += `<tr class="${m === ym ? "total" : ""}"><td>${modelo.rotuloMes(m)}${x.parcial ? " *" : ""}</td><td>${moeda(x.arr)}</td>
        ${rfs.map((r) => `<td>${moeda(modelo.orcamentoMes(f, r, m))}</td>`).join("")}
        <td>${temOrc ? sinal(at != null ? at - 1 : null) : "—"}</td><td>${temOrc ? pct(at) : "—"}</td>
        <td>${inteiro(x.cli)}</td><td>${inteiro(x.fat)}</td><td>${inteiro(x.eco)}</td></tr>`;
    }
    h += `<tr class="total"><td>Acumulado</td><td>${moeda(tR)}</td>${rfs.map(() => "<td></td>").join("")}<td>${temOrc && rf ? sinal(var_(tR, tO)) : "—"}</td><td>${temOrc && rf ? pct(tR / tO) : "—"}</td><td colspan="3" class="un">${faltou && temOrc ? "* meses sem " + rf + " usam o realizado no acumulado" : ""}</td></tr></tbody>`;
    $("#tResumo").innerHTML = h;
  }

  function renderAcumulado(f, ym, rf) {
    const ano = ym.slice(0, 4), lista = mesesDoAno(ano), sel = +ym.slice(5, 7) - 1, mSel = modelo.mensal(f, ym);
    const temOrc = modelo.orcamentoDisponivel(f) && rf;
    const real = lista.map((m, i) => (i <= sel ? modelo.mensal(f, m).arr / 1e6 : null));
    const plan = lista.map((m) => { if (!temOrc) return null; const o = orcRef(f, rf, m); return o.total != null ? o.total / 1e6 : null; });
    // meses sem orçamento no RF: usa o realizado (forecast) para fechar o acumulado anual
    const planCheio = plan.map((v, i) => (v != null ? v : real[i]));
    const proj = modelo.projecao(f, ym);
    const projM = lista.map((m, i) => (proj.mensal[m] != null ? proj.mensal[m] / 1e6 : (i === sel ? real[i] : null)));
    const acum = (arr) => { let s = 0; return arr.map((v) => (v == null ? null : (s += v))); };
    const realAc = acum(real);
    const planAc = temOrc ? (() => { let s = 0; return planCheio.map((v) => (v == null ? null : (s += v))); })() : lista.map(() => null);
    const projAc = (() => { let s = realAc[sel] - (mSel.parcial ? real[sel] : 0); return lista.map((m, i) => { if (i < sel) return null; if (i === sel && !mSel.parcial) return realAc[sel]; s += projM[i] || 0; return s; }); })();
    const ac = F.visao === "acumulado";
    const sReal = ac ? realAc : real, sPlan = ac ? planAc : planCheio, sProj = ac ? projAc : lista.map((m, i) => (i < sel ? null : i === sel && !mSel.parcial ? real[i] : projM[i]));
    $("#tituloAcum").textContent = `${ac ? "Acumulado no ano" : "Visão mensal"} — Realizado × ${rf || "orçamento"} · ${F.sup}`;
    $("#dicaAcum").textContent = `Barras = ${rf || "orçamento"} ${ac ? "acumulado" : "mensal"}${temOrc && plan.some((v, i) => v == null && real[i] != null) ? " (meses sem " + rf + " usam o realizado)" : ""}${temOrc ? " · ▲▼ = realizado − " + rf + " em R$ Mi" + (mSel.parcial ? " (mês parcial: vs orçamento até a data)" : "") : ""} · linha = realizado · tracejado = projeção até dezembro (média por dia útil dos últimos 3 meses fechados)`;
    const datasets = [G.linha("Realizado" + (ac ? " acumulado" : ""), sReal, COR.real, { order: 1 }),
      G.linha("Projeção", sProj, COR.projecao, { borderDash: [7, 5], pointRadius: 3, order: 1 })];
    if (temOrc) datasets.push(G.barra(rf + (ac ? " acumulado" : ""), sPlan, COR.orc, { order: 3 }));
    const dec = ac ? 1 : 2;
    G.desenhar("gAcum", {
      data: { labels: rotulosAno(ano), datasets },
      plugins: [G.pluginRotulos(0, (i, v) => nf(dec).format(v)), G.pluginRotulos(1, (i, v) => (i > sel || (i === sel && mSel.parcial) ? nf(dec).format(v) : null), COR.projecao),
        temOrc ? G.pluginDeltas((i) => {
          if (i > sel || sReal[i] == null || sPlan[i] == null) return null;
          // mês parcial: compara com o orçamento até a mesma data
          let ref = sPlan[i];
          if (i === sel && mSel.parcial && plan[i] != null) ref -= plan[i] - (orcRef(f, rf, ym).ateHoje || 0) / 1e6;
          const d = sReal[i] - ref;
          return { texto: N1.format(Math.abs(d)), positivo: d >= 0, forte: i === sel };
        }) : { id: "nada" }],
      options: opcoesLinha("Mi", dec, { padding: { top: 24 }, extraTooltip: (i) => (temOrc && plan[i] == null && real[i] != null ? `Sem ${rf} neste mês: orçamento = realizado` : "") }),
    });

    // leitura e alvos
    const anual = temOrc ? planAc[11] : null, acumAte = realAc[sel], planAte = temOrc ? (ac ? planAc[sel] : null) : null;
    const planAteComp = temOrc ? planAc[sel] - (mSel.parcial ? planCheio[sel] - (orcRef(f, rf, ym).ateHoje || 0) / 1e6 : 0) : null;
    const gap = temOrc ? acumAte - planAteComp : null, fim = projAc[11];
    void planAte;
    const fechados = sel + (mSel.parcial ? 0 : 1), restantes = 12 - fechados;
    const mesN = modelo.rotuloMes(ym);
    const itens = [
      `<b>${mesN}:</b> R$ ${N2.format(real[sel])} Mi${mSel.parcial ? " (parcial)" : " no fechamento"} · acumulado no ano: <b>R$ ${N1.format(acumAte)} Mi</b>.`,
      temOrc ? `<b>${rf}:</b> o realizado acumulado está <b>${gap >= 0 ? "acima" : "abaixo"}</b> da referência${mSel.parcial ? " até a data" : ""} em <b>R$ ${N1.format(Math.abs(gap))} Mi</b> (${pctSinal(gap / planAteComp)}).` : "Sem orçamento neste recorte (Carteira/Curva).",
      `<b>Projeção:</b> ritmo de R$ ${N2.format(proj.ritmoDia / 1e6)} Mi por dia útil (${proj.base.map((m) => modelo.rotuloMes(m)).join(", ")}) leva o ano a <b>R$ ${N1.format(fim)} Mi</b>.`,
      temOrc ? `<b>Dezembro:</b> a projeção fica <b>${fim >= anual ? "acima" : "abaixo"}</b> da meta anual em <b>R$ ${N1.format(Math.abs(fim - anual))} Mi</b> (${pctSinal(fim / anual - 1)}).` : "",
    ].filter(Boolean);
    $("#leitura").innerHTML = itens.map((t) => `<li>${t}</li>`).join("");
    if (temOrc) {
      const falta = anual - acumAte;
      $("#alvoDelta").innerHTML = `<div class="rot">Falta para a meta anual · ${rf}</div><div class="val">R$ ${N2.format(falta)} Mi</div><div class="det">Meta ${ano}: R$ ${N2.format(anual)} Mi · realizado acumulado: R$ ${N2.format(acumAte)} Mi${plan.some((v) => v == null) ? " · meses sem " + rf + " contam o realizado" : ""}</div>`;
      $("#alvoMedia").innerHTML = restantes > 0
        ? `<div class="rot">Média mensal a realizar</div><div class="val">R$ ${N2.format(Math.max(0, falta) / restantes)} Mi</div><div class="det">${restantes} ${restantes === 1 ? "mês restante" : "meses restantes"}${mSel.parcial ? " (inclui o mês atual)" : ""} · média do ritmo atual: R$ ${N2.format(proj.ritmoMes / 1e6)} Mi/mês</div>`
        : `<div class="rot">Ano fechado</div><div class="val">${pct(acumAte / anual)}</div><div class="det">Atingimento da meta anual</div>`;
      $("#alvoDelta").hidden = $("#alvoMedia").hidden = false;
    } else { $("#alvoDelta").hidden = $("#alvoMedia").hidden = true; }
  }

  // ---------------- aba Caixa ----------------
  function renderOnePage() {
    if (!cli.res && cli.estado !== "lendo" && cli.estado !== "erro") carregarClientes();
    const f = { sup: F.sup, car: "TODOS", cur: "TODOS", reaj: F.reaj, duMax: null };
    const E = window.__BASE_EMBUTIDA;
    $("#titulo").textContent = `${F.sup} · One Page Arrecadação`;
    // OnePage: RF próprio; padrão = o mais recente com orçamento no mês (ex.: RF3T26)
    const rfsOp = modelo.rfsDoAno(F.sup, F.ym.slice(0, 4)).map((x) => x.rf);
    const comOrc = rfsOp.filter((r) => orcRef(f, r, F.ym).total != null);
    const rfOp = rfsOp.includes(F.opRf) ? F.opRf : (comOrc.length ? comOrc : rfsOp).slice(-1)[0] || null;
    window.OnePage.render($("#abaOne"), {
      modelo, f, ym: F.ym, rf: rfOp, orcRef, clientes: cli, parcial, forecast: (s, y) => forecast(s, y),
      hoje: E && E.hoje ? E.hoje : isoLocal(new Date()),
      sups: modelo.diretorias(), meses: modelo.meses(F.sup).slice(-12).reverse(),
      baixarHtml: E ? null : (botao) => baixarIndependente({ soOnePage: true, botao }),
      aoMudar: (k, v) => {
        if (k === "sup") { F.sup = v; F.car = F.cur = "TODOS"; }
        else if (k === "rf") F.opRf = v;
        else if (k === "ym") { F.ym = v; F.ano = v.slice(0, 4); }
        mudou();
      },
    });
  }

  // Forecast e Perfil de Pagamento: abre no último mês da base (em andamento ou recém-fechado); o seletor mostra os 12 meses
  // anteriores (mês fechado = o que o forecast previu × realizado). Meta = RF3 mais recente com orçamento no mês
  let fcYmSel = null; const fcRfAno = {}; // RF escolhido para a meta de cada ano
  function renderForecast() {
    if (!cli.res && cli.estado !== "lendo" && cli.estado !== "erro") carregarClientes();
    const sup = F.sup, c = modelo.corte(sup), ymAtual = c ? c.ym : F.ym;
    // meses futuros: até dezembro do ano em andamento (em dezembro, até dezembro do ano seguinte)
    const fimFut = (+ymAtual.slice(5, 7) === 12 ? +ymAtual.slice(0, 4) + 1 : +ymAtual.slice(0, 4)) + "-12", futuros = [];
    for (let y = modelo.somaMes(ymAtual, 1); y <= fimFut; y = modelo.somaMes(y, 1)) futuros.push(y);
    // anos no filtro: do ano anterior ao em andamento até o último ano com meses futuros
    const anoIni = +ymAtual.slice(0, 4) - 1;
    const mesesFc = futuros.reverse().concat(modelo.meses(sup).filter((x) => x <= ymAtual && +x.slice(0, 4) >= anoIni).reverse());
    const ym = mesesFc.includes(fcYmSel) ? fcYmSel : ymAtual;
    const f = { sup, car: "TODOS", cur: "TODOS", reaj: F.reaj, duMax: null };
    $("#titulo").textContent = `${sup} · Forecast`;
    const ordRF = (r) => { const x = /RF(\d)T(\d\d)/.exec(r); return x ? +x[2] * 10 + +x[1] : 0; };
    const rfs = [...new Set(modelo.rfsDoAno(sup, ym.slice(0, 4)).map((x) => x.rf).concat(modelo.rfsDoAno(sup, String(+ym.slice(0, 4) - 1)).map((x) => x.rf)))]
      .filter((r) => /^RF3/.test(r) && orcRef(f, r, ym).total != null).sort((a, b) => ordRF(b) - ordRF(a));
    const rfMeta = rfs[0] || null, meta = rfMeta ? orcRef(f, rfMeta, ym).total : null;
    const fc = ym > ymAtual ? forecastFuturo(sup, ym) : forecast(sup, ym);
    const anual = forecastAnual(sup, +ym.slice(0, 4));
    // meta do ano: escolhida nos botões (RF do ano); padrão = o RF3 do ano anterior (a meta do ano), senão o mais recente.
    // Mês sem orçado no RF: fechado usa o realizado como meta (marcado com *); em aberto fica sem meta.
    let rfsAno = [], rfAno = null, metaAno = null;
    if (anual) {
      const ano = String(anual.ano), yy = String(+ano.slice(2) - 1).padStart(2, "0");
      rfsAno = [...new Set(modelo.rfsDoAno(sup, ano).map((q) => q.rf))].filter((r) => anual.meses.some((x) => orcRef(f, r, x.ym).total != null)).sort((a, b) => ordRF(a) - ordRF(b));
      rfAno = rfsAno.includes(fcRfAno[ano]) ? fcRfAno[ano] : rfsAno.includes("RF3T" + yy) ? "RF3T" + yy : rfsAno[rfsAno.length - 1] || null;
      if (rfAno) metaAno = anual.meses.map((x) => { const v = orcRef(f, rfAno, x.ym).total;
        return v != null ? { rf: rfAno, v } : x.fechado ? { rf: rfAno, v: x.real, real: true } : null; });
    }
    const dia = modelo.diario(f, ym), orcD = rfMeta ? modelo.orcamentoDiario(f, rfMeta, ym) : {};
    const util = (d) => window.Feriados.diaUtil(d);
    const datas = [...new Set([...Object.keys(dia).filter((d) => dia[d].arr > 0.01 && (!fc || d <= fc.data)), ...Object.keys(orcD), ...(fc ? fc.dias.map((x) => x.data).filter(Boolean) : [])])].filter(util).sort();
    // créditos de fim de semana/feriado entram no dia útil seguinte do acumulado
    const diasMes = datas.map((d) => ({ data: d, real: 0, orc: orcD[d] || 0 }));
    for (const [d, v] of Object.entries(dia)) { if (fc && d > fc.data) continue; const x = diasMes.find((y) => y.data >= d) || diasMes[diasMes.length - 1]; if (x) x.real += v.arr; }
    const hist = Object.entries(lerHistFc()).filter(([k]) => k.startsWith(sup + "|" + ym + "|")).map(([k, v]) => [k.split("|")[2], v]).sort();
    const res = cli.res, T = window.OnePage && window.OnePage.tratativa;
    // tratativas gravadas na pasta: lidas uma vez; redesenha quando chegam
    if (T && !window.__BASE_EMBUTIDA) T.carregar().then((novo) => { if (novo && F.aba === "forecast") renderForecast(); }).catch(() => {});
    window.AbaForecast.render($("#abaFc"), {
      sup, sups: modelo.diretorias(), ym, ymAtual, meses: mesesFc, fc, meta, rfMeta, diasMes, hist, anual,
      rfsAno, rfAno, metaAno,
      perfil: res && res.perfil && res.perfil.meses && res.perfil.meses.length ? res.perfil : null,
      fechar: res && res.fechar ? res.fechar : null, sdcData: res && res.arquivos && res.arquivos.sdc ? res.arquivos.sdc.data : null,
      clientesMsg: cli.estado === "lendo" ? "Lendo os arquivos \"Acomp. de Arrecadação\"…" : cli.estado === "erro" ? "Não foi possível ler os arquivos \"Acomp. de Arrecadação\"." : null,
      executivo: res && window.Clientes.executivo ? (l) => window.Clientes.executivo(res, l) : null,
      trat: window.OnePage && window.OnePage.tratativa ? window.OnePage.tratativa : null,
      aoMudar: (k, v) => { if (k === "redesenhar") { renderForecast(); return; } if (k === "ym") { fcYmSel = v; renderForecast(); return; }
        if (k === "rfano") { fcRfAno[ym.slice(0, 4)] = v; renderForecast(); return; }
        if (k === "ano") { // ano do filtro: o mês em andamento, se for dele; senão dezembro (ano passado) ou janeiro (ano futuro)
          const doAno = mesesFc.filter((x) => x.startsWith(v + "-")); fcYmSel = doAno.includes(ymAtual) ? ymAtual : v < ymAtual.slice(0, 4) ? doAno[0] : doAno[doAno.length - 1]; renderForecast(); return; } if (k === "sup") { F.sup = v; F.car = F.cur = "TODOS"; } mudou(); },
    });
  }

  // Fechamento de Arrecadação: só meses fechados; mês próprio (F.fechYm), diretoria e reajuste compartilhados
  function renderFechamento() {
    const f = { sup: F.sup, car: "TODOS", cur: "TODOS", reaj: F.reaj, duMax: null };
    const fechados = modelo.meses(F.sup).filter((m) => !modelo.mensal(f, m).parcial).slice(-24).reverse();
    $("#titulo").textContent = `${F.sup} · Fechamento de Arrecadação`;
    if (!fechados.length) { $("#abaFech").innerHTML = `<p class="dica">Nenhum mês fechado na base para ${esc(F.sup)}.</p>`; return; }
    const ym = fechados.includes(F.fechYm) ? F.fechYm : fechados[0];
    window.Fechamento.render($("#abaFech"), {
      modelo, f, ym, sups: modelo.diretorias(), meses: fechados, rfMaster: F.fechRf,
      aoMudar: (k, v) => {
        if (k === "sup") { F.sup = v; F.car = F.cur = "TODOS"; }
        else if (k === "ym") F.fechYm = v;
        else if (k === "rf") F.fechRf = v;
        else if (k === "reaj") F.reaj = v;
        mudou();
      },
    });
  }

  function renderCaixa() {
    const fc = { sup: F.sup, car: "TODOS", cur: "TODOS", reaj: F.reaj, duMax: null };
    const ym = F.ym, ano = ym.slice(0, 4), sel = +ym.slice(5, 7), c = modelo.corte(F.sup);
    const rfs = modelo.rfsDoAno(F.sup, ano).map((x) => x.rf);
    const rf = rfs.includes(F.rf) ? F.rf : modelo.rfPadrao(F.sup, ano);
    const mesCurto = modelo.rotuloMes(ym).slice(0, 3);
    pilulas($("#cxSup"), modelo.diretorias(), F.sup, (v) => { F.sup = v; mudou(); });
    pilulas($("#cxRF"), rfs, rf, (v) => { F.rf = v; mudou(); });
    $("#titulo").textContent = `${F.sup} · Caixa | Arrecadação`;
    const mi = (v) => (ok(v) ? "R$ " + N2.format(v / 1e6) + " Mi" : "—");
    const pctS = (v) => (ok(v) ? (v >= 0 ? "+" : "") + N1.format(v * 100) + "%" : "—");
    const pilula = (v) => (ok(v) ? `<span class="cx-pill ${v >= 0 ? "p" : "n"}">${pctS(v)}</span>` : "—");
    const desvio = (v) => (ok(v) ? `<span class="${v >= 0 ? "cx-p" : "cx-n"}">${v >= 0 ? "+" : "−"}R$ ${N2.format(Math.abs(v) / 1e6)} Mi</span>` : "—");

    if (!rf || !modelo.orcamentoDisponivel(fc)) {
      $("#cxKpis").innerHTML = ""; $("#tCaixa").innerHTML = "";
      $("#cxTitulo").textContent = `Sem referência (RF) para ${F.sup} em ${ano}`; $("#cxNota").textContent = "";
      return;
    }
    const linhas = [];
    let aR = 0, aO = 0, semRF = false, parcial = null;
    for (let i = 1; i <= sel; i++) {
      const k = ano + "-" + String(i).padStart(2, "0");
      const m = modelo.mensal(fc, k), o = orcRef(fc, rf, k);
      const falta = o.total == null, ref = falta ? m.arr : o.ateHoje;
      if (falta) semRF = true;
      if (m.parcial) parcial = m;
      aR += m.arr; aO += ref;
      linhas.push({ k, r: m.arr, o: ref, aR, aO, falta, parcial: m.parcial });
    }
    const u = linhas[linhas.length - 1];
    const ref2 = (x) => `${rf}${x.falta ? "*" : ""}`;
    $("#cxKpis").innerHTML = [
      ["Arrecadação realizada | " + mesCurto, mi(u.r), `Acumulado: ${mi(u.aR)}`],
      [`${ref2(u)} | ${mesCurto}${u.parcial ? " até " + diaMes(c.data) : ""}`, mi(u.o), `Acumulado: ${mi(u.aO)}`],
      ["Atingimento | " + mesCurto, pct(u.r / u.o), `Acumulado: ${pct(u.aR / u.aO)}`],
      ["Desvio acumulado", desvio(u.aR - u.aO), `${pctS(u.aR / u.aO - 1)} versus ${rf}`],
    ].map(([r, v, d], i) => `<div class="cx-kpi${i === 3 ? (u.aR >= u.aO ? " bom" : " ruim") : ""}"><div class="rot">${r}</div><div class="val">${v}</div><div class="det">${d}</div></div>`).join("");

    $("#cxTitulo").textContent = `Jan a ${modelo.rotuloMes(ym).replace("/", "/20")} | Acumulado progressivo por mês · ${F.sup}`;
    const cab = `<thead>
      <tr class="g"><th rowspan="2" class="c-mes">Mês</th><th colspan="4">Mês</th><th colspan="4" class="ac">Acumulado até o mês</th></tr>
      <tr><th>${rf}</th><th>Realizado</th><th>Desvio R$</th><th>Desvio %</th><th class="ac sep">${rf}</th><th class="ac">Realizado</th><th class="ac">Desvio R$</th><th class="ac">Desvio %</th></tr></thead>`;
    const corpo = linhas.map((x, i) => `<tr class="${i === linhas.length - 1 ? "total" : ""}">
      <td class="c-mes">${modelo.rotuloMes(x.k).replace("/", "/20")}${x.falta || x.parcial ? " *" : ""}</td>
      <td>${mi(x.o)}</td><td>${mi(x.r)}</td><td>${desvio(x.r - x.o)}</td><td>${pilula(x.r / x.o - 1)}</td>
      <td class="ac sep">${mi(x.aO)}</td><td class="ac">${mi(x.aR)}</td><td class="ac">${desvio(x.aR - x.aO)}</td><td class="ac">${pilula(x.aR / x.aO - 1)}</td></tr>`).join("");
    const at = `<tr class="grupo"><td colspan="9">Atingimento</td></tr>
      <tr><td class="c-mes">${modelo.rotuloMes(ym).replace("/", "/20")}${u.parcial ? " (parcial)" : ""}</td><td>100,0%</td><td>${pct(u.r / u.o)}</td><td>${pctS(u.r / u.o - 1)}</td><td>${pctS(u.r / u.o - 1)}</td>
      <td class="ac sep">100,0%</td><td class="ac">${pct(u.aR / u.aO)}</td><td class="ac">${pctS(u.aR / u.aO - 1)}</td><td class="ac">${pctS(u.aR / u.aO - 1)}</td></tr>`;
    $("#tCaixa").innerHTML = `<colgroup><col class="c-mes"><col span="4"><col span="4"></colgroup>` + cab + `<tbody><tr class="grupo"><td colspan="9">Arrecadação</td></tr>${corpo}${at}</tbody>`;
    const notas = [];
    if (parcial) notas.push(`* ${modelo.rotuloMes(parcial.ym || ym)} parcial: realizado até ${dataBR(c.data)} (${parcial.du}º dia útil), comparado com o ${rf} até a mesma data.`);
    if (semRF) notas.push(`* Meses sem ${rf} usam o realizado como referência (desvio zero), como no acumulado do painel de Arrecadação.`);
    notas.push(`Eq.: Reajustes ${F.reaj ? "SIM" : "NÃO"} · Carteira e Curva = TODOS (o orçamento só existe no total).`);
    $("#cxNota").innerHTML = notas.join("<br>");
  }

  // Unidades compactas para a tabela caber sem rolagem: "Mi" = R$ milhões, "mil" = R$ milhares.
  const INDICADORES = [
    ["Arrecadação", null],
    ["Arrecadação", "Mi", "arr"], ["Repasse", "mil", "rep"], ["Desconto SAC", "mil", "desc"], ["Arrecadação líquida", "Mi", (m) => m.arr + m.desc + (m.rep || 0)],
    ["Pagamentos", null],
    ["Clientes pagantes", "Qtde", "cli"], ["Faturas pagas", "Qtde", "fat"], ["NFC pagas", "Qtde", "nfc"],
    ["NFA pagas", "Qtde", "nfa"], ["Parcelas pagas", "Qtde", "parc"], ["Economias pagantes", "Qtde", "eco"],
    ["Vencimentos (arrecadáveis)", null],
    ["Vencimentos", "Mi", "venc"], ["Clientes vencidos no mês", "Qtde", "vcli"], ["Faturas vencidas no mês", "Qtde", "vfat"],
    ["Economias vencidas no mês", "Qtde", "veco"], ["% Arrecadação sobre vencido", "%", "pctVenc"],
    ["Perfil do pagamento", null],
    ["Antecipação de pagamento", "Mi", "ant"], ["Dentro do mês de vencimento", "Mi", "dentro"], ["Recuperação de débitos", "Mi", "recup"],
    ["Indicadores", null],
    ["Arrecadação x Pagantes", "R$", "arrCli"], ["Arrecadação x Faturas", "R$", "arrFat"], ["Arrecadação x Economia", "R$", "arrEco"],
    ["Dias úteis", "Qtde", "du"], ["Arrecadação / D.U.", "mil", "arrDU"], ["Clientes pagantes / D.U.", "Qtde", "cliDU"], ["Economias pagantes / D.U.", "Qtde", "ecoDU"],
  ];
  const ROT_UN = { Mi: "R$ Mi", mil: "R$ mil", "R$": "R$", Qtde: "qtde", "%": "%" };

  function renderComparativa(f, ym, anoAnt) {
    const ano = ym.slice(0, 4), sel = +ym.slice(5, 7);
    const m = modelo.mensal(f, ym);
    const cols = [{ ym: anoAnt, x: modelo.mensal(f, anoAnt, m.parcial ? m.du : null) }];
    for (let i = 1; i <= sel; i++) { const k = ano + "-" + String(i).padStart(2, "0"); cols.push({ ym: k, x: modelo.mensal(f, k) }); }
    $("#tituloComp").textContent = `Tabela comparativa — ${modelo.rotuloMes(anoAnt)} e Jan a ${modelo.rotuloMes(ym)}`;
    const v = (x, k) => (typeof k === "function" ? k(x) : x[k]);
    const fmt = (val, un) => {
      if (!ok(val) || (val === 0 && un !== "Qtde")) return "—";
      if (un === "Mi") return N2.format(val / 1e6);
      if (un === "mil") return N1.format(val / 1e3);
      if (un === "%") return pct(val);
      return inteiro(val);
    };
    const ultimo = cols.length - 1;
    let h = `<colgroup><col class="c-ind">${cols.map(() => "<col>").join("")}<col class="c-delta"></colgroup>`;
    h += `<thead><tr><th>Indicador</th>${cols.map((c, i) => `<th class="${i === ultimo ? "atual" : ""}">${modelo.rotuloMes(c.ym)}${c.x.parcial ? "*" : ""}</th>`).join("")}<th>Δ vs ${modelo.rotuloMes(anoAnt)}</th></tr></thead><tbody>`;
    for (const [nome, un, k] of INDICADORES) {
      if (!un) { h += `<tr class="grupo"><td colspan="${cols.length + 2}">${nome}</td></tr>`; continue; }
      const vals = cols.map((c) => v(c.x, k));
      const d = un === "%" ? null : var_(vals[ultimo], vals[0]);
      h += `<tr><td>${nome} <span class="un">${ROT_UN[un]}</span></td>${vals.map((x, i) => `<td class="${i === ultimo ? "atual" : ""}">${fmt(x, un)}</td>`).join("")}<td>${k === "desc" ? "—" : sinal(d)}</td></tr>`;
    }
    h += "</tbody>";
    const notas = ["Valores em R$ milhões (R$ Mi) ou R$ milhares (R$ mil), como indicado ao lado de cada indicador"];
    if (m.parcial) notas.push(`* ${modelo.rotuloMes(ym)} e ${modelo.rotuloMes(anoAnt)} até o ${m.du}º dia útil, para comparar no mesmo ponto do mês`);
    $("#tComp").innerHTML = h + `<caption style="caption-side:bottom;text-align:left;padding-top:8px" class="dica">${notas.join(" · ")}</caption>`;
  }

  function renderMetodologia(f, c) {
    const meta = modelo.meta;
    $("#metodologia").innerHTML = `<b>Metodologia</b> — mesmas regras da aba <b>"Analise - Diarizado"</b>, filtrando Diretoria = <b>${F.sup}</b> e Empresa = Aguas do Rio:
      <ul>
        <li><b>Arrecadação, faturas, clientes e economias:</b> aba ARREC, pela data de crédito ajustada. Com <b>Eq.: Reajustes = SIM</b>, usa a coluna Reajuste (meses anteriores equalizados); com NÃO, a coluna Arrecadado.</li>
        <li><b>NFC, NFA e parcelas:</b> Arrec_Nota · <b>antecipação, dentro do mês e recuperação:</b> Cluster_Pag · <b>vencimentos:</b> VENC_ARRECADAVEL · <b>desconto:</b> Desconto · <b>dias úteis:</b> Dia.Util.</li>
        <li><b>Orçamento:</b> aba ARQUIVO (RF, Orçado, Ajuste data). Só existe com Carteira e Curva = TODOS. No mês parcial, o atingimento compara com o orçamento até a data da base.</li>
        <li><b>Mês parcial:</b> a base vai até ${dataBR(c.data)} (${c.du}º dia útil). Comparações com outros meses usam o mesmo dia útil. Lançamentos com data posterior ficam de fora.</li>
        <li>Texto comparado sem diferenciar maiúsculas (como o SUMIFS do Excel): "Leste" e "LESTE" contam juntos.</li>
      </ul>`;
    $("#rodape").textContent = `Águas do Rio · Painel v${VERSAO_PAINEL} · base ${meta.arquivo}${meta.modificado ? " (salva em " + new Date(meta.modificado).toLocaleString("pt-BR") + ")" : ""} · lida no navegador, nenhum dado sai do computador.`;
    void f;
  }

  // Os gráficos do Fechamento têm tamanho fixo (slide 1280×720): não redimensionar, senão crescem e invadem a caixa ao lado.
  window.addEventListener("beforeprint", () => { Object.values(Chart.instances || {}).forEach((ch) => { if (!ch.canvas.closest("#abaFech")) ch.resize(); }); });
})();
