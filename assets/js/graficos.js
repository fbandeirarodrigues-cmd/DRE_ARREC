/* graficos.js — padrões de gráfico (Chart.js) na paleta institucional, com rótulos e deltas. */
(function (raiz) {
  "use strict";
  const COR = {
    real: "#0027BD", realEsc: "#111799", orc: "#9DEEE7", orcBorda: "#5FCFC4", destaque: "#17E3CB",
    anterior: "#C9CEDD", projecao: "#5C79E0", texto: "#44495C", forte: "#191B23", grade: "#E2E5F0",
    pos: "#111799", neg: "#D93A3F",
  };
  const C = raiz.Chart;
  if (C) {
    C.defaults.font.family = "Arial, Helvetica, sans-serif";
    C.defaults.font.size = 11;
    C.defaults.color = COR.texto;
    C.defaults.borderColor = COR.grade;
    C.defaults.plugins.legend.labels.boxWidth = 14;
    C.defaults.plugins.legend.labels.boxHeight = 8;
    C.defaults.plugins.tooltip.backgroundColor = "#191B23";
    C.defaults.plugins.tooltip.padding = 10;
    C.defaults.plugins.tooltip.titleFont = { weight: "700" };
    C.defaults.animation.duration = 250;
    // Negativos em vermelho: rótulos dos eixos e linhas do tooltip
    C.defaults.scale.ticks.color = (c) => (c.tick && typeof c.tick.value === "number" && c.tick.value < 0 && c.scale && c.scale.axis === "y" ? COR.neg : COR.texto);
    C.defaults.plugins.tooltip.callbacks.labelTextColor = (c) => {
      const v = c.parsed && (c.chart.options.indexAxis === "y" ? c.parsed.x : c.parsed.y);
      return v != null && v < 0 ? "#FF8F93" : "#FFFFFF";
    };
  }

  const ativos = {};
  function desenhar(id, config) {
    if (ativos[id]) { ativos[id].destroy(); delete ativos[id]; }
    const el = document.getElementById(id);
    if (!el || !C) return null;
    ativos[id] = new C(el, config);
    return ativos[id];
  }

  // Deltas numa faixa fixa acima da área do gráfico. fn(i) -> {texto, positivo} | null
  function pluginDeltas(fn, opts = {}) {
    return {
      id: "deltas",
      afterDatasetsDraw(ch) {
        const ref = ch.getDatasetMeta(opts.dataset || 0);
        const ctx = ch.ctx, y = ch.chartArea.top - (opts.alto || 8);
        ref.data.forEach((pt, i) => {
          const d = fn(i);
          if (!d || !pt) return;
          ctx.save();
          ctx.font = opts.fonte || ((d.forte ? "700 11px" : "700 10px") + " Arial");
          ctx.fillStyle = d.neutro ? COR.texto : d.positivo ? COR.pos : COR.neg;
          ctx.textAlign = "center"; ctx.textBaseline = "bottom";
          ctx.fillText((d.neutro ? "" : d.positivo ? "▲" : "▼") + d.texto, pt.x, y - (opts.alternar && i % 2 ? opts.alternar : 0));
          ctx.restore();
        });
      },
    };
  }

  // Rótulos de valor sobre os pontos de um dataset (seletivos: fn(i, v) -> texto | null)
  function pluginRotulos(dataset, fn, cor = COR.forte, fonte = "700 10px Arial") {
    return {
      id: "rotulos" + dataset,
      afterDatasetsDraw(ch) {
        const meta = ch.getDatasetMeta(dataset);
        if (meta.hidden || !ch.data.datasets[dataset] || !ch.isDatasetVisible(dataset)) return;
        const dados = ch.data.datasets[dataset].data, ctx = ch.ctx;
        meta.data.forEach((pt, i) => {
          const v = dados[i];
          if (v == null || !pt) return;
          const t = fn(i, v);
          if (!t) return;
          ctx.save();
          // valor negativo: rótulo abaixo da ponta da barra
          const yT = v < 0 ? pt.y + 7 : pt.y - 7;
          ctx.font = fonte; ctx.textAlign = "center"; ctx.textBaseline = v < 0 ? "top" : "bottom";
          ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.strokeText(t, pt.x, yT);
          ctx.fillStyle = v < 0 ? COR.neg : cor; ctx.fillText(t, pt.x, yT);
          ctx.restore();
        });
      },
    };
  }

  const linha = (rotulo, dados, cor, extra = {}) => Object.assign({
    type: "line", label: rotulo, data: dados, borderColor: cor, backgroundColor: cor,
    borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, pointBorderColor: "#fff", pointBorderWidth: 2,
    tension: 0.25, spanGaps: false, order: 1,
  }, extra);
  const barra = (rotulo, dados, cor, extra = {}) => Object.assign({
    type: "bar", label: rotulo, data: dados, backgroundColor: cor, borderColor: cor, borderWidth: 0,
    borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: "bottom", maxBarThickness: 46,
    categoryPercentage: 0.78, barPercentage: 0.92, order: 2,
  }, extra);

  raiz.Graficos = { COR, desenhar, pluginDeltas, pluginRotulos, linha, barra };
})(window);
