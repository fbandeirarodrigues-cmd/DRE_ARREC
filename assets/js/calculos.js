/*
 * calculos.js
 * Motor de cálculo do painel: replica a aba "Analise - Diarizado" a partir da base extraída.
 *
 * Filtro: { sup, car, cur, reaj, duMax }
 *   sup  "LESTE" | "INTERIOR"
 *   car / cur  "TODOS" ou o valor em MAIÚSCULAS
 *   reaj true  = "Eq.: Reajustes: SIM" (usa as colunas de Reajuste para equalizar meses anteriores)
 *   duMax null = mês completo; número = só até esse dia útil (como "Dias Uteis" da Diarizado)
 */
(function (raiz) {
  "use strict";

  // ---------- feriados bancários (nacionais + São Jorge no RJ): não são dia útil ----------
  // Fixos e os móveis pela Páscoa (Carnaval seg e ter, Sexta-feira Santa, Corpus Christi).
  const FIXOS = ["01-01", "04-21", "04-23", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];
  const movCache = {};
  function moveis(ano) {
    if (movCache[ano]) return movCache[ano];
    const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    const pascoa = Date.UTC(ano, mes - 1, dia), iso = (n) => new Date(pascoa + n * 864e5).toISOString().slice(0, 10);
    return (movCache[ano] = new Set([iso(-48), iso(-47), iso(-2), iso(60)]));
  }
  const feriado = (d) => FIXOS.includes(d.slice(5, 10)) || moveis(+d.slice(0, 4)).has(d.slice(0, 10));
  // dia útil bancário: seg a sex e não feriado (d = "AAAA-MM-DD")
  const diaUtil = (d) => { const w = new Date(d.slice(0, 10) + "T12:00:00Z").getUTCDay(); return w !== 0 && w !== 6 && !feriado(d); };
  raiz.Feriados = { feriado, diaUtil };

  const TODOS = "TODOS";
  const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const rotuloMes = (ym) => MESES[+ym.slice(5, 7) - 1] + "/" + ym.slice(2, 4);
  const somaMes = (ym, n) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  const ordemRF = (rf) => { const m = /RF(\d)T(\d\d)/.exec(rf); return m ? +m[2] * 10 + +m[1] : 0; };
  const mediana = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // opcoes.hoje ("aaaa-mm-dd"): o corte nunca passa de hoje (créditos com data futura na planilha ficam de fora).
  function criar(base, opcoes = {}) {
    const HOJE = opcoes.hoje || null;
    // Atualização parcial pelo Acomp: o repasse fica no último dia completo da Arrecadação Diária ({SUP: "aaaa-mm-dd"})
    const REP_ATE = opcoes.repasseAte || {};
    // ---------- prepara linhas ----------
    const parse = (linhas, comDia) => Object.entries(linhas).map(([k, v]) => {
      const p = k.split("|");
      const o = { sup: p[0], du: +p[2], car: p[3], cur: p[4], extra: p[5], v };
      if (comDia) { o.data = p[1]; o.ym = p[1].slice(0, 7); } else o.ym = p[1];
      return o;
    });
    const ARREC = parse(base.ARREC.linhas, true);
    const NOTA = parse(base.NOTA.linhas), CLUSTER = parse(base.CLUSTER.linhas);
    const VENC = parse(base.VENC.linhas), DESC = parse(base.DESC.linhas);
    const ORC = Object.entries(base.ORC.linhas).map(([k, v]) => { const p = k.split("|"); return { sup: p[0], data: p[1], ym: p[1].slice(0, 7), rf: p[2], v }; });
    const CAL = base.CAL.dias;
    // Orçamento de arrecadação da planilha do RF (aba CONSOLIDAÇÃO_DRE), quando carregada: o total do mês vem dela,
    // distribuído nos dias no mesmo formato da aba ARQUIVO (ou igualmente nos dias úteis, se a ARQUIVO não tiver o mês).
    const rfFonte = {}; // "RF|SUP|ym" -> arquivo
    for (const ex of opcoes.rfMensal || []) {
      for (const [sup, porMes] of Object.entries(ex.arrec || {})) for (const [ym, total] of Object.entries(porMes)) {
        if (!total) continue;
        const dias = ORC.filter((o) => o.sup === sup && o.rf === ex.rf && o.ym === ym);
        const soma = dias.reduce((s, o) => s + o.v, 0);
        if (dias.length && soma) { for (const o of dias) o.v = o.v * total / soma; }
        else {
          for (let i = ORC.length - 1; i >= 0; i--) if (ORC[i].sup === sup && ORC[i].rf === ex.rf && ORC[i].ym === ym) ORC.splice(i, 1);
          const porDu = {}; // primeiro dia de cada dia útil do mês
          for (const d of Object.keys(CAL).sort()) if (d.startsWith(ym) && CAL[d] > 0 && !porDu[CAL[d]]) porDu[CAL[d]] = d;
          let uteis = Object.values(porDu);
          // mês que a Arrecadação Diária ainda não tem no calendário (ex.: o ano seguinte): dias úteis pelos feriados
          if (!uteis.length) { const [y, m] = ym.split("-").map(Number); uteis = [];
            for (let dd = 1; dd <= 31; dd++) { const dt = new Date(Date.UTC(y, m - 1, dd)); if (dt.getUTCMonth() !== m - 1) break; const s = dt.toISOString().slice(0, 10); if (diaUtil(s)) uteis.push(s); } }
          if (!uteis.length) continue;
          for (const d of uteis) ORC.push({ sup, data: d, ym, rf: ex.rf, v: total / uteis.length });
        }
        rfFonte[`${ex.rf}|${sup}|${ym}`] = ex.arquivo;
      }
    }
    // Meta ajustada só num mês: em dez/26 o RF3T26 trazia um reajuste tarifário que não deveria. A gerência revisou a meta,
    // que é o RF3T25 da aba ARQUIVO (igual à coluna "RF3_26_Reajustado" da planilha). O RF3T26 passa a usar esses valores
    // dia a dia e o original (com o reajuste, já com o total da planilha do RF, se carregada) fica guardado para citação.
    const AJUSTES_META = [{ ym: "2026-12", rf: "RF3T26", de: "RF3T25", motivo: "sem o reajuste tarifário" }];
    const metaAjustada = {}; // "RF|SUP|ym" -> { original, ajustada, de, motivo }
    for (const a of AJUSTES_META) for (const sup of [...new Set(ORC.map((o) => o.sup))]) {
      const orig = ORC.filter((o) => o.sup === sup && o.rf === a.rf && o.ym === a.ym), nova = ORC.filter((o) => o.sup === sup && o.rf === a.de && o.ym === a.ym);
      const tO = orig.reduce((s, o) => s + o.v, 0), tN = nova.reduce((s, o) => s + o.v, 0);
      if (!orig.length || !tN) continue;
      for (let i = ORC.length - 1; i >= 0; i--) if (ORC[i].sup === sup && ORC[i].rf === a.rf && ORC[i].ym === a.ym) ORC.splice(i, 1);
      for (const o of nova) ORC.push({ sup, data: o.data, ym: a.ym, rf: a.rf, v: o.v });
      metaAjustada[`${a.rf}|${sup}|${a.ym}`] = { original: tO, ajustada: tN, de: a.de, motivo: a.motivo };
    }
    const nomes = Object.assign({}, base.VENC.nomes, base.CLUSTER.nomes, base.NOTA.nomes, base.ARREC.nomes);

    const passa = (r, f) => r.sup === f.sup && (f.car === TODOS || r.car === f.car) && (f.cur === TODOS || r.cur === f.cur);

    // ---------- calendário ----------
    const duMes = {};
    for (const [d, du] of Object.entries(CAL)) { const ym = d.slice(0, 7); duMes[ym] = Math.max(duMes[ym] || 0, du); }
    const diasUteis = (ym) => duMes[ym] || 0;
    // Dias úteis d com a < d <= b (datas AAAA-MM-DD), no calendário real (seg a sex, sem feriados).
    // O calendário D.U. da planilha numera pela data de crédito (D+1): o DU sobe no dia seguinte ao dia útil
    // (sexta conta no sábado). Por isso d é útil quando o DU de d+1 é maior que o de d. Fora do calendário, seg a sex.
    function duEntre(a, b) {
      let n = 0;
      const d = new Date(a + "T12:00:00");
      for (;;) {
        d.setDate(d.getDate() + 1);
        const iso = d.toISOString().slice(0, 10);
        if (iso > b) break;
        const seg = new Date(d); seg.setDate(seg.getDate() + 1);
        const isoSeg = seg.toISOString().slice(0, 10);
        const util = CAL[iso] != null && CAL[isoSeg] != null && iso.slice(0, 7) === isoSeg.slice(0, 7) ? CAL[isoSeg] > CAL[iso] : diaUtil(iso);
        if (util) n++;
      }
      return n;
    }

    // ---------- data de corte (última atualização) por diretoria ----------
    // Último dia com arrecadação relevante (>= 15% da mediana diária do mês). Linhas futuras
    // pequenas (lançamentos programados) ficam de fora, como no painel antigo.
    const cortes = {};
    function corte(sup) {
      if (cortes[sup]) return cortes[sup];
      const porDia = {};
      for (const r of ARREC) if (r.sup === sup) { const a = porDia[r.data] || (porDia[r.data] = { v: 0, du: r.du }); a.v += r.v[0]; }
      const todas = Object.keys(porDia).sort(), ateHoje = HOJE ? todas.filter((d) => d <= HOJE) : todas;
      const datas = ateHoje.length ? ateHoje : todas;
      const porMes = {};
      for (const d of datas) (porMes[d.slice(0, 7)] = porMes[d.slice(0, 7)] || []).push(porDia[d].v);
      let ult = datas[datas.length - 1];
      for (let i = datas.length - 1; i >= 0; i--) {
        const d = datas[i], ym = d.slice(0, 7);
        // Referência: mediana diária do mês anterior (completo); o mês atual pode ter muitos dias "futuros" pequenos.
        const ant = porMes[somaMes(ym, -1)];
        const ref = mediana((ant && ant.length >= 10 ? ant : porMes[ym]).filter((x) => x > 0));
        if (porDia[d].v >= 0.15 * ref) { ult = d; break; }
      }
      const ym = ult.slice(0, 7), du = porDia[ult].du;
      return (cortes[sup] = { data: ult, ym, du, parcial: du < diasUteis(ym) });
    }

    // ---------- frescor das bases (abas da planilha) ----------
    // Último dia útil "relevante" de uma aba no mês de corte: mesma regra do corte (>= 15% da mediana do mês anterior).
    function ultimoDU(L, sup, ym) {
      const por = {};
      for (const r of L) if (r.sup === sup && (r.ym === ym || r.ym === somaMes(ym, -1))) {
        const k = r.ym + "|" + r.du; por[k] = (por[k] || 0) + (Array.isArray(r.v) ? r.v[0] : r.v);
      }
      const ant = Object.entries(por).filter(([k]) => k.startsWith(somaMes(ym, -1))).map(([, v]) => v).filter((v) => v > 0);
      const ref = mediana(ant);
      let du = 0;
      for (const [k, v] of Object.entries(por)) if (k.startsWith(ym + "|") && v > 0 && v >= 0.15 * ref) du = Math.max(du, +k.split("|")[1]);
      return du;
    }
    function frescor(sup) {
      const c = corte(sup), mes = MESES[+c.ym.slice(5, 7) - 1].toLowerCase();
      const temMes = (L) => L.some((r) => r.sup === sup && r.ym === c.ym);
      const itens = [{ nome: "Arrecadação diária", texto: `até ${c.data.slice(8, 10)}/${c.data.slice(5, 7)} (${c.du}º DU)`, ok: true }];
      // Notas pagas e Cluster_Pag (antecipado / dentro do mês / recuperação) só entram no Fechamento: soFechamento
      for (const [nome, L] of [["Notas pagas", NOTA], ["Cluster de pagamento", CLUSTER]]) {
        const du = ultimoDU(L, sup, c.ym);
        itens.push({ nome, texto: du ? `até ${du}º DU de ${mes}` : `sem ${mes}`, ok: du >= c.du, soFechamento: true });
      }
      itens.push({ nome: "Vencimentos", texto: temMes(VENC) ? mes : `sem ${mes}`, ok: temMes(VENC) });
      itens.push({ nome: "Descontos SAC", texto: temMes(DESC) ? mes : `sem ${mes}`, ok: temMes(DESC) });
      const rfs = [...new Set(ORC.filter((r) => r.sup === sup && r.ym === c.ym).map((r) => r.rf))].sort((a, b) => ordemRF(b) - ordemRF(a));
      itens.push({ nome: "Orçamento", texto: rfs.length ? rfs[0] : `sem ${mes}`, ok: rfs.length > 0 });
      itens.push({ nome: "Calendário D.U.", texto: duMes[c.ym] ? `${duMes[c.ym]} DU em ${mes}` : `sem ${mes}`, ok: !!duMes[c.ym] });
      return itens;
    }

    // Limite de dia útil para um mês: o menor entre o corte escolhido e o corte da base (mês parcial).
    function limiteDU(f, ym) {
      const c = corte(f.sup);
      let lim = f.duMax || Infinity;
      if (ym === c.ym) lim = Math.min(lim, c.du);
      return lim;
    }

    // ---------- meses disponíveis ----------
    const mesesSup = {};
    function meses(sup) {
      if (mesesSup[sup]) return mesesSup[sup];
      const c = corte(sup), s = new Set();
      for (const r of ARREC) if (r.sup === sup && r.ym <= c.ym) s.add(r.ym);
      return (mesesSup[sup] = [...s].sort());
    }

    // ---------- diário ----------
    function diario(f, ym) {
      const c = corte(f.sup), lim = limiteDU(f, ym);
      const dias = {};
      for (const r of ARREC) {
        if (r.ym !== ym || !passa(r, f) || r.data > c.data || r.du > lim) continue;
        const a = dias[r.data] || (dias[r.data] = { arr: 0, fat: 0, cli: 0, eco: 0, du: r.du });
        a.arr += f.reaj ? r.v[1] : r.v[0]; a.fat += r.v[2]; a.cli += r.v[3]; a.eco += r.v[4];
      }
      return dias;
    }

    // ---------- mensal (indicadores da Diarizado) ----------
    const cacheMensal = new Map();
    function mensal(f, ym, duMaxExtra) {
      const lim = Math.min(limiteDU(f, ym), duMaxExtra || Infinity);
      const chave = [f.sup, f.car, f.cur, f.reaj, ym, lim].join("|");
      if (cacheMensal.has(chave)) return cacheMensal.get(chave);
      const c = corte(f.sup);
      const m = { ym, arr: 0, fat: 0, cli: 0, eco: 0, nfc: 0, nfa: 0, parc: 0, ant: 0, dentro: 0, recup: 0,
        venc: 0, vfat: 0, vcli: 0, veco: 0, desc: 0, rep: 0, temRep: !!(base.REP && base.REP.linhas), temDados: false };
      const porBloco = {}; let ultData = null;
      const repAte = REP_ATE[f.sup] || null;
      for (const r of ARREC) {
        if (r.ym !== ym || !passa(r, f) || r.data > c.data || r.du > lim) continue;
        m.arr += f.reaj ? r.v[1] : r.v[0]; m.fat += r.v[2]; m.cli += r.v[3]; m.eco += r.v[4]; m.temDados = true;
        if (repAte && r.data > repAte) continue; // dias do Acomp não mexem no repasse
        if (r.extra) porBloco[r.extra] = (porBloco[r.extra] || 0) + r.v[0];
        if (!ultData || r.data > ultData) ultData = r.data;
      }
      // Repasse (mesma regra da aba do mês, ex. "Dezembro-26"): repasse do bloco × MIN(1, N ÷ maior dia útil do repasse no mês)
      // × participação do recorte na arrecadação do bloco com dia útil ≤ N. Na planilha, N conta os dias corridos
      // do mês até a data de corte (ex.: 9 em 09/12), e não os dias úteis. Entra negativo.
      if (m.temRep && base.ARREC.totBloco && ultData) {
        const N = +ultData.slice(8, 10);
        const maxDu = base.REP.maxDu[ym], frac = maxDu ? Math.min(1, N / maxDu) : 0;
        for (const [k, valor] of Object.entries(base.REP.linhas)) {
          const [kym, bloco] = k.split("|");
          if (kym !== ym || !porBloco[bloco]) continue;
          let den = 0;
          for (const [kt, v] of Object.entries(base.ARREC.totBloco)) { const p = kt.split("|"); if (p[0] === ym && p[2] === bloco && +p[1] >= 1 && +p[1] <= N) den += v; }
          if (den) m.rep -= valor * frac * (porBloco[bloco] / den);
        }
      }
      for (const r of NOTA) {
        if (r.ym !== ym || !passa(r, f) || r.du > lim) continue;
        if (r.extra.startsWith("1-")) m.nfc += r.v[0]; else if (r.extra.startsWith("2-")) m.nfa += r.v[0]; else if (r.extra.startsWith("3-")) m.parc += r.v[0];
      }
      for (const r of CLUSTER) {
        if (r.ym !== ym || !passa(r, f) || r.du > lim) continue;
        const v = f.reaj ? r.v[1] : r.v[0];
        if (r.extra.startsWith("ANTECIPA")) m.ant += v; else if (r.extra.startsWith("DENTRO")) m.dentro += v; else if (r.extra.startsWith("RECUPERA")) m.recup += v;
      }
      for (const r of VENC) {
        if (r.ym !== ym || !passa(r, f) || r.du > lim) continue;
        m.venc += f.reaj ? r.v[1] : r.v[0]; m.vfat += r.v[2]; m.vcli += r.v[3]; m.veco += r.v[4];
      }
      for (const r of DESC) { if (r.ym === ym && passa(r, f) && r.du <= lim) m.desc -= r.v[0]; }
      m.du = Math.min(diasUteis(ym), lim);
      m.parcial = lim < diasUteis(ym);
      const div = (a, b) => (b ? a / b : null);
      m.arrFat = div(m.arr, m.fat); m.arrEco = div(m.arr, m.eco); m.arrCli = div(m.arr, m.cli);
      m.pctVenc = div(m.arr + m.desc, m.venc);
      m.arrDU = div(m.arr, m.du); m.ecoDU = div(m.eco, m.du); m.cliDU = div(m.cli, m.du);
      cacheMensal.set(chave, m);
      return m;
    }

    // ---------- orçamento (ARQUIVO): só existe para Carteira = Curva = TODOS ----------
    const orcamentoDisponivel = (f) => f.car === TODOS && f.cur === TODOS;
    function rfsDoAno(sup, ano) {
      const n = {};
      for (const o of ORC) if (o.sup === sup && o.ym.startsWith(ano + "-") && o.v) n[o.rf] = (n[o.rf] || new Set()).add(o.ym);
      return Object.keys(n).sort((a, b) => ordemRF(a) - ordemRF(b)).map((rf) => ({ rf, meses: n[rf].size }));
    }
    // RF padrão do ano: o orçamento que cobre mais meses (o anual); empate = o mais antigo.
    function rfPadrao(sup, ano) {
      const l = rfsDoAno(sup, ano);
      return l.length ? l.slice().sort((a, b) => b.meses - a.meses || ordemRF(a.rf) - ordemRF(b.rf))[0].rf : null;
    }
    function orcamentoDiario(f, rf, ym) {
      const d = {};
      if (!orcamentoDisponivel(f)) return d;
      for (const o of ORC) if (o.sup === f.sup && o.rf === rf && o.ym === ym) d[o.data] = (d[o.data] || 0) + o.v;
      return d;
    }
    function orcamentoMes(f, rf, ym, ateData) {
      if (!orcamentoDisponivel(f)) return null;
      let t = 0, achou = false;
      for (const o of ORC) if (o.sup === f.sup && o.rf === rf && o.ym === ym && (!ateData || o.data <= ateData)) { t += o.v; achou = true; }
      return achou && t ? t : null;
    }

    // ---------- comparações ----------
    // Mês de comparação no mesmo ponto do mês (mesmo dia útil) quando o mês atual é parcial.
    function comparavel(f, ym, ymComp) {
      const atual = mensal(f, ym);
      const comp = mensal(f, ymComp, atual.parcial ? atual.du : null);
      return { atual, comp, mesmoDU: atual.parcial ? atual.du : null };
    }

    // Acumulado do ano até o mês (com o mês de referência possivelmente parcial).
    function acumuladoAno(f, ym, duUltimo) {
      const ano = ym.slice(0, 4);
      let t = 0;
      for (let i = 1; i <= +ym.slice(5, 7); i++) {
        const m = ano + "-" + String(i).padStart(2, "0");
        t += mensal(f, m, m === ym ? duUltimo : null).arr;
      }
      return t;
    }

    // ---------- projeção até dezembro ----------
    // Ritmo = média por dia útil dos últimos 3 meses fechados; aplicado aos dias úteis restantes.
    function projecao(f, ym) {
      const sel = mensal(f, ym), ano = ym.slice(0, 4);
      const fechados = [];
      for (let k = sel.parcial ? 1 : 0; fechados.length < 3 && k < 15; k++) {
        const m = somaMes(ym, -k), x = mensal(f, m);
        if (x.temDados && !x.parcial) fechados.push(x);
      }
      const arr = fechados.reduce((a, x) => a + x.arr, 0), du = fechados.reduce((a, x) => a + x.du, 0);
      const ritmoDia = du ? arr / du : 0;
      const ritmoMes = fechados.length ? arr / fechados.length : 0;
      const mensalProj = {};
      if (sel.parcial) mensalProj[ym] = sel.arr + ritmoDia * Math.max(0, diasUteis(ym) - sel.du);
      for (let m = somaMes(ym, 1); m.startsWith(ano); m = somaMes(m, 1)) mensalProj[m] = ritmoDia * diasUteis(m);
      return { ritmoDia, ritmoMes, base: fechados.map((x) => x.ym), mensal: mensalProj };
    }

    // ---------- semanas do mês (segunda a sexta) ----------
    function semanas(f, rf, ym) {
      const dia = diario(f, ym), orc = orcamentoDiario(f, rf, ym), c = corte(f.sup);
      const datas = [...new Set([...Object.keys(dia).filter((d) => dia[d].arr > 0), ...Object.keys(orc)])]
        .filter(diaUtil).sort();
      const out = [];
      for (const d of datas) {
        const dt = new Date(d + "T12:00:00Z"), seg = new Date(dt); seg.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
        const k = seg.toISOString().slice(0, 10);
        let s = out[out.length - 1];
        if (!s || s.chave !== k) { s = { chave: k, dias: [], real: 0, orc: 0 }; out.push(s); }
        const r = dia[d] ? dia[d].arr : 0, o = orc[d] || 0, futuro = d > c.data;
        s.dias.push({ data: d, real: futuro ? null : r, orc: o, futuro });
        if (!futuro) { s.real += r; s.orcAteHoje = (s.orcAteHoje || 0) + o; }
        s.orc += o;
      }
      out.forEach((s, i) => {
        s.n = i + 1; s.ini = s.dias[0].data; s.fim = s.dias[s.dias.length - 1].data;
        s.aberta = s.dias.some((d) => d.futuro) || (ym === c.ym && s.fim >= c.data && c.parcial);
      });
      return out;
    }

    return {
      TODOS, rotuloMes, somaMes, ordemRF, duEntre,
      diretorias: () => raiz.Extracao ? raiz.Extracao.DIRETORIAS.slice() : ["LESTE", "INTERIOR"],
      opcoes(sup, campo) {
        const s = new Set();
        for (const r of ARREC) if (r.sup === sup) s.add(r[campo]);
        return [...s].filter(Boolean).sort().map((v) => ({ valor: v, rotulo: nomes[v] || v }));
      },
      meses, corte, frescor, diasUteis, diario, mensal, comparavel, acumuladoAno, projecao, semanas,
      orcamentoDisponivel, rfsDoAno, rfPadrao, orcamentoDiario, orcamentoMes,
      fonteOrcamento: (rf, sup, ym) => rfFonte[`${rf}|${sup}|${ym}`] || null,
      // meta revisada num mês (ex.: RF3T26 de dez/26 sem o reajuste tarifário): { original, ajustada, de, motivo } ou null
      metaAjustada: (rf, sup, ym) => metaAjustada[`${rf}|${sup}|${ym}`] || null,
      meta: base.meta,
    };
  }

  raiz.Modelo = { criar };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.Modelo;
})(typeof window !== "undefined" ? window : globalThis);
