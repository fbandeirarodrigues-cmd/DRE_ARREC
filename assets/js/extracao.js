/*
 * extracao.js
 * Regras de leitura de cada aba da planilha "Arrecadação Diária" (mesmas da aba "Analise - Diarizado").
 * Cada aba vira um agregado pequeno, filtrado pelas diretorias do painel e pela empresa "Aguas do Rio".
 * Comparações de texto ignoram maiúsculas/minúsculas, como o SUMIFS do Excel ("Leste" = "LESTE").
 */
(function (raiz) {
  "use strict";
  const X = raiz.XlsxStream || (typeof require !== "undefined" ? require("./xlsx-stream.js") : null);

  const DIRETORIAS = ["LESTE", "INTERIOR"];
  // Na planilha o Interior às vezes vem como "Lagos" (ex.: ARREC e ARQUIVO de dez/26). "Prolagos" é outra empresa e nunca entra.
  const ALIAS_SUP = { LAGOS: "INTERIOR" };
  const EMPRESA = "AGUAS DO RIO";

  const txt = (v) => (v == null ? "" : String(v).trim());
  const up = (v) => txt(v).toUpperCase();
  const num = (v) => (typeof v === "number" && isFinite(v) ? v : 0);
  const mes = (v) => { const d = X.serialParaData(v); return d ? d.slice(0, 7) : null; };

  // Colunas (A=0). "dim" = dimensões da chave; "val" = colunas somadas.
  const ABAS = {
    ARREC: { // diário: data de crédito ajustada
      aba: "ARREC", sup: 1, emp: 7, dia: 15, du: 14,
      dims: { car: 2, cur: 3, bloco: 4 }, val: [8, 9, 10, 11, 12], // arrecadado, reajuste, faturas, clientes, economias
      totBloco: true, // total da empresa por mês|dia útil|bloco (todas as diretorias), para ratear o repasse
    },
    NOTA: {
      aba: "Arrec_Nota", sup: 1, emp: 7, mes: 12, du: 13,
      dims: { car: 2, cur: 3, tipo: 8 }, val: [11], // faturas por tipo de nota
    },
    CLUSTER: {
      aba: "Cluster_Pag", sup: 1, emp: 7, mes: 12, du: 13,
      dims: { car: 2, cur: 3, cluster: 8 }, val: [9, 10], // arrecadado, reajuste
    },
    VENC: {
      aba: "VENC_ARRECADAVEL", sup: 1, emp: 7, mes: 13, du: 14,
      dims: { car: 2, cur: 3 }, val: [8, 9, 10, 11, 12], // faturado, reajuste, faturas, clientes, economias
    },
    DESC: {
      aba: "Desconto", sup: 1, emp: 7, mes: 9, du: 10,
      dims: { car: 2, cur: 3 }, val: [8],
    },
  };

  // Lê uma aba de fatos e devolve { linhas: {chave: [valores]}, nomes: {MAIÚSCULO: "Como aparece"} }
  async function extrairFatos(zip, sst, id, aoProgresso) {
    const e = ABAS[id];
    const linhas = Object.create(null), nomes = Object.create(null);
    const dimCols = Object.values(e.dims);
    let ignoradas = 0;
    const tot = e.totBloco ? Object.create(null) : null;
    await X.lerAba(zip, e.aba, sst, (c, n) => {
      if (n === 1) return; // cabeçalho
      if (tot && up(c[e.emp]) === EMPRESA) {
        const d = X.serialParaData(c[e.dia]);
        if (d) { const k = d.slice(0, 7) + "|" + (num(c[e.du]) || 0) + "|" + up(c[e.dims.bloco]); tot[k] = (tot[k] || 0) + num(c[e.val[0]]); }
      }
      const sup = ALIAS_SUP[up(c[e.sup])] || up(c[e.sup]); // "Lagos" = Interior (nunca "Prolagos")
      if (!DIRETORIAS.includes(sup)) return;
      if (up(c[e.emp]) !== EMPRESA) { ignoradas++; return; }
      let tempo;
      if (e.dia != null) tempo = X.serialParaData(c[e.dia]);
      else tempo = mes(c[e.mes]);
      if (!tempo) { ignoradas++; return; }
      let chave = sup + "|" + tempo + "|" + (num(c[e.du]) || 0);
      for (const dc of dimCols) {
        const bruto = txt(c[dc]), k = bruto.toUpperCase();
        if (!(k in nomes)) nomes[k] = bruto;
        chave += "|" + k;
      }
      let a = linhas[chave];
      if (!a) a = linhas[chave] = new Array(e.val.length).fill(0);
      for (let i = 0; i < e.val.length; i++) a[i] += num(c[e.val[i]]);
    }, aoProgresso, 20);
    return tot ? { linhas, nomes, ignoradas, totBloco: tot } : { linhas, nomes, ignoradas };
  }

  // Orçamento (aba ARQUIVO): SUP=B, Ajuste data=C, Orçado=F, RF=I. Chave "SUP|AAAA-MM-DD|RF".
  async function extrairOrcamento(zip, sst, aoProgresso) {
    const linhas = Object.create(null);
    await X.lerAba(zip, "ARQUIVO", sst, (c, n) => {
      if (n === 1) return;
      const rf = up(c[8]);
      if (!rf) return;
      // Na ARQUIVO o Interior às vezes vem como "LAGOS" (ex.: dez/26 e RF1T26 jul/26).
      const sup = ALIAS_SUP[up(c[1])] || up(c[1]);
      if (!DIRETORIAS.includes(sup)) return;
      const d = X.serialParaData(c[2]);
      if (!d) return;
      const k = sup + "|" + d + "|" + rf;
      linhas[k] = (linhas[k] || 0) + num(c[5]);
    }, aoProgresso, 12);
    return { linhas };
  }

  // Calendário (aba Dia.Util): B=data, D=dia útil. Devolve {data: du}.
  async function extrairCalendario(zip, sst, aoProgresso) {
    const dias = Object.create(null);
    await X.lerAba(zip, "Dia.Util", sst, (c) => {
      const d = X.serialParaData(c[1]);
      if (d && typeof c[3] === "number") dias[d] = c[3];
    }, aoProgresso, 6);
    return { dias };
  }

  // Repasse (aba Repasse): F=valor, V=Bloco_Padrao, W=Empresa_Padrao, X=Ano_Mes, Y=Dia_Util.
  // Guarda o total da empresa por "mês|bloco" e o maior dia útil com repasse em cada mês (de qualquer empresa).
  async function extrairRepasse(zip, sst, aoProgresso) {
    const linhas = Object.create(null), maxDu = Object.create(null);
    await X.lerAba(zip, "Repasse", sst, (c, n) => {
      if (n === 1) return;
      const ym = mes(c[23]); if (!ym) return;
      const du = num(c[24]); if (du > (maxDu[ym] || 0)) maxDu[ym] = du;
      if (up(c[22]) !== EMPRESA) return;
      const k = ym + "|" + up(c[21]);
      linhas[k] = (linhas[k] || 0) + num(c[5]);
    }, aoProgresso, 26);
    return { linhas, maxDu };
  }

  const TAREFAS = ["ARREC", "CLUSTER", "NOTA", "VENC", "DESC", "ORC", "CAL", "REP"];
  const OPCIONAIS = ["REP"]; // abas que planilhas antigas não têm

  async function executarTarefa(blob, tarefa, aoProgresso) {
    const zip = await X.abrir(blob);
    const sst = await X.lerTextosCompartilhados(zip);
    if (tarefa === "ORC") return extrairOrcamento(zip, sst, aoProgresso);
    if (tarefa === "CAL") return extrairCalendario(zip, sst, aoProgresso);
    if (tarefa === "REP") return extrairRepasse(zip, sst, aoProgresso);
    return extrairFatos(zip, sst, tarefa, aoProgresso);
  }

  // Peso aproximado de cada tarefa (tamanho comprimido), para a barra de progresso e a ordem de execução.
  async function pesos(blob) {
    const zip = await X.abrir(blob);
    const abas = await X.mapaAbas(zip);
    const nomeAba = { ORC: "ARQUIVO", CAL: "Dia.Util", REP: "Repasse" };
    const out = {};
    for (const t of TAREFAS) {
      const aba = nomeAba[t] || ABAS[t].aba;
      const parte = abas.get(aba);
      if (!parte && OPCIONAIS.includes(t)) continue;
      if (!parte) throw new Error(`A planilha não tem a aba "${aba}". Confira se é o arquivo de Arrecadação Diária.`);
      out[t] = zip.entradas.get(parte).tamComp;
    }
    return out;
  }

  raiz.Extracao = { TAREFAS, ABAS, DIRETORIAS, executarTarefa, pesos };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.Extracao;
})(typeof self !== "undefined" ? self : globalThis);
