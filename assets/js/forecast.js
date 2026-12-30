/*
 * forecast.js
 * Forecast do fechamento do mês da arrecadação (Leste e Interior), a partir da planilha "Arrecadação Diária".
 * Modelo escolhido no teste fora do painel (jan/25 a nov/26, simulando cada dia útil):
 *   1. Vencimento por carteira: a arrecadação de cada dia útil = constante + Σ β(defasagem) × vencimento arrecadável
 *      de 0 a 22 dias úteis antes, ajustado por carteira (mínimos quadrados não negativos) nos 12 meses anteriores.
 *      Cada carteira aprende o próprio % de pagamento e o próprio prazo. Vencimento atípico num dia (acima de 2× o
 *      percentil 98 da carteira) é limitado, porque nem tudo que vence é pago.
 *   2. Curva de participação: quanto do mês costuma estar arrecadado até o dia útil k
 *      (40% o mesmo mês do ano anterior, 60% a média dos 3 meses anteriores).
 *   3. Combinação: peso do vencimento 75% até o 5º DU, 50% até o 10º e 35% depois (a curva ganha peso no fim do mês).
 *   Créditos já lançados nos dias em aberto (valores residuais da planilha) são piso do dia.
 * Erro médio no teste: Leste 2,5% e Interior 3,0% (RF realizado + orçado restante: 5,2% e 8,6%).
 */
(function (raiz) {
  "use strict";

  const LAGS = 22, MESES_TREINO = 12, PESO_ANO = 0.4;
  const pesoVenc = (k) => (k <= 5 ? 0.75 : k <= 10 ? 0.5 : 0.35);
  const somaMes = (ym, n) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };

  // ---------- mínimos quadrados não negativos (Lawson–Hanson) sobre as equações normais ----------
  function resolver(M, b, idx) { // M·z = b no subconjunto idx (eliminação de Gauss com pivô)
    const n = idx.length, A = idx.map((i) => idx.map((j) => M[i][j]).concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]];
      const d = A[c][c] || 1e-12;
      for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / d; if (f) for (let j = c; j <= n; j++) A[r][j] -= f * A[c][j]; }
    }
    return A.map((r, i) => r[n] / (r[i] || 1e-12));
  }
  function nnls(X, y) {
    const m = X.length, n = X[0].length;
    const sc = new Array(n).fill(0);
    for (const r of X) r.forEach((v, j) => { if (Math.abs(v) > sc[j]) sc[j] = Math.abs(v); });
    for (let j = 0; j < n; j++) if (!sc[j]) sc[j] = 1;
    const M = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0);
    for (let i = 0; i < m; i++) {
      const r = X[i].map((v, j) => v / sc[j]);
      for (let a = 0; a < n; a++) { if (!r[a]) continue; b[a] += r[a] * y[i]; for (let c = 0; c < n; c++) M[a][c] += r[a] * r[c]; }
    }
    const x = new Array(n).fill(0), P = new Set();
    const grad = () => b.map((bv, a) => bv - M[a].reduce((s, v, c) => s + v * x[c], 0));
    const tol = 1e-10 * Math.max(1, ...b.map(Math.abs));
    for (let it = 0; it < 3 * n; it++) {
      const w = grad();
      let j = -1, mx = tol;
      for (let a = 0; a < n; a++) if (!P.has(a) && w[a] > mx) { mx = w[a]; j = a; }
      if (j < 0) break;
      P.add(j);
      for (let inner = 0; inner < 3 * n; inner++) {
        const idx = [...P], z = resolver(M, b, idx);
        if (z.every((v) => v > 0)) { idx.forEach((a, i) => { x[a] = z[i]; }); break; }
        let alfa = Infinity;
        idx.forEach((a, i) => { if (z[i] <= 0) alfa = Math.min(alfa, x[a] / (x[a] - z[i])); });
        idx.forEach((a, i) => { x[a] += alfa * (z[i] - x[a]); if (x[a] <= 1e-15) { x[a] = 0; P.delete(a); } });
        if (!P.size) break;
      }
    }
    return x.map((v, j) => v / sc[j]);
  }

  // ---------- modelo ----------
  function criar(base) {
    const CAL = (base.CAL && base.CAL.dias) || {};
    const duMes = {}, primData = {};
    for (const d of Object.keys(CAL).sort()) {
      const ym = d.slice(0, 7), du = CAL[d];
      // fim de semana e feriado levam o dia útil seguinte: a data do dia útil é a última com aquele número
      if (du >= 1) { duMes[ym] = Math.max(duMes[ym] || 0, du); primData[ym + "|" + du] = d; }
    }
    const MESES = Object.keys(duMes).sort();
    // arrecadação e vencimento por superintendência, carteira, mês e dia útil
    const A = {}, V = {}, TOT = {}, CARS = { LESTE: new Set(), INTERIOR: new Set() };
    const soma = (o, k, v) => { o[k] = (o[k] || 0) + v; };
    for (const [k, v] of Object.entries(base.ARREC.linhas)) {
      const p = k.split("|"), sup = p[0], ym = p[1].slice(0, 7), du = +p[2];
      if (!CARS[sup]) continue;
      soma(TOT, sup + "|" + ym, v[0]);
      if (du >= 1) { soma(A, `${sup}|${p[3]}|${ym}|${du}`, v[0]); CARS[sup].add(p[3]); }
    }
    for (const [k, v] of Object.entries((base.VENC && base.VENC.linhas) || {})) {
      const p = k.split("|"), sup = p[0], du = +p[2];
      if (!CARS[sup] || du < 1) continue;
      soma(V, `${sup}|${p[3]}|${p[1]}|${du}`, v[0]); CARS[sup].add(p[3]);
    }
    // teto do vencimento atípico: 2 × percentil 98 dos dias da carteira
    const teto = {};
    for (const sup of Object.keys(CARS)) for (const car of CARS[sup]) {
      const vs = Object.entries(V).filter(([k]) => k.startsWith(`${sup}|${car}|`)).map(([, v]) => v).sort((a, b) => a - b);
      teto[sup + "|" + car] = vs.length ? 2 * vs[Math.min(vs.length - 1, Math.floor(0.98 * (vs.length - 1)))] : Infinity;
    }
    const vVal = (sup, car, ym, du) => Math.min(V[`${sup}|${car}|${ym}|${du}`] || 0, teto[sup + "|" + car]);
    // linha do tempo contínua de dias úteis (para as defasagens atravessarem a virada do mês)
    const idx = [], pos = {};
    for (const ym of MESES) for (let j = 1; j <= duMes[ym]; j++) { pos[ym + "|" + j] = idx.length; idx.push([ym, j]); }
    const serieCar = {};
    function serie(sup, car) {
      const k = sup + "|" + car;
      if (!serieCar[k]) serieCar[k] = {
        y: idx.map(([ym, j]) => A[`${sup}|${car}|${ym}|${j}`] || 0),
        v: idx.map(([ym, j]) => vVal(sup, car, ym, j)),
      };
      return serieCar[k];
    }
    const betas = {};
    function beta(sup, car, ym) {
      const k = `${sup}|${car}|${ym}`;
      if (betas[k]) return betas[k];
      const { y, v } = serie(sup, car), fim = pos[ym + "|1"];
      let ini = fim; for (let i = 1; i <= MESES_TREINO; i++) { const m = somaMes(ym, -i); if (duMes[m]) ini -= duMes[m]; }
      ini = Math.max(LAGS, ini);
      if (fim - ini < 40) return (betas[k] = null);
      const X = [], Y = [];
      for (let g = ini; g < fim; g++) { const r = [1]; for (let l = 0; l <= LAGS; l++) r.push(v[g - l]); X.push(r); Y.push(y[g]); }
      return (betas[k] = nnls(X, Y));
    }
    // previsão diária da carteira para os dias úteis k+1..n do mês
    function prevCar(sup, car, ym, k) {
      const b = beta(sup, car, ym); if (!b) return null;
      const { v } = serie(sup, car), g0 = pos[ym + "|1"], n = duMes[ym], out = [];
      for (let j = k + 1; j <= n; j++) { const g = g0 + j - 1; let s = b[0]; for (let l = 0; l <= LAGS; l++) s += b[l + 1] * v[g - l]; out.push(Math.max(0, s)); }
      return out;
    }
    const realDu = (sup, ym, j, car) => {
      if (car) return A[`${sup}|${car}|${ym}|${j}`] || 0;
      let s = 0; for (const c of CARS[sup]) s += A[`${sup}|${c}|${ym}|${j}`] || 0; return s;
    };

    // ---------- formato diário por carteira ----------
    // o total de cada carteira vem do vencimento (acima); aqui só muda como ele se espalha pelos dias.
    // Cada carteira usa o formato que melhor previu os dias dos 12 meses anteriores (forecast inicial), escolhido de novo a cada mês:
    //  venc = curva do vencimento · ajuste = vencimento × fator de dia da semana, emenda (dias corridos no crédito) e posição no mês
    //  hist = participação de cada dia útil nos meses anteriores · plano = igual em todos os dias (carteiras de pagamento "em bloco",
    //  como faturão do Público, em que não dá para prever o dia) · meio = metade vencimento, metade histórico
    const FORMAS = ["venc", "ajuste", "hist", "plano", "meio"];
    const corridos = {};
    for (const d of Object.keys(CAL)) { const du = CAL[d]; if (du >= 1) { const k = d.slice(0, 7) + "|" + du; corridos[k] = (corridos[k] || 0) + 1; } }
    const traco = (ym, j, n) => {
      const d = primData[ym + "|" + j], ds = d ? new Date(d + "T12:00:00").getDay() : 0, g = Math.min(4, corridos[ym + "|" + j] || 1);
      return ["s" + ds, g + "|" + (j === 1 ? "p1" : j === 2 ? "p2" : j === n ? "ult" : j === n - 1 ? "pen" : "meio")];
    };
    const mesesAntes = (ym) => { const o = []; for (let i = 1; i <= MESES_TREINO; i++) { const m = somaMes(ym, -i); if (duMes[m]) o.push(m); } return o; };
    const cBruto = {}, cFat = {}, cPerf = {}, cForma = {}, cEsc = {};
    const bruto = (sup, car, ym) => { const k = `${sup}|${car}|${ym}`; if (!(k in cBruto)) cBruto[k] = prevCar(sup, car, ym, 1); return cBruto[k]; };
    function fatores(sup, car, ym) {
      const k = `${sup}|${car}|${ym}`; if (cFat[k]) return cFat[k];
      const num = {}, den = {};
      for (const m of mesesAntes(ym)) {
        const p = bruto(sup, car, m), n = duMes[m]; if (!p) continue;
        p.forEach((v, i) => { const j = i + 2, R = realDu(sup, m, j, car); for (const c of traco(m, j, n)) { num[c] = (num[c] || 0) + R; den[c] = (den[c] || 0) + v; } });
      }
      const f = {}; for (const c of Object.keys(num)) f[c] = den[c] > 0 ? Math.max(0.3, Math.min(3, num[c] / den[c])) : 1;
      return (cFat[k] = f);
    }
    function perfil(sup, car, ym) { // participação do dia útil j no mês, pela posição relativa (40% o mesmo mês do ano anterior)
      const k = `${sup}|${car}|${ym}`; if (cPerf[k]) return cPerf[k];
      const n = duMes[ym], out = new Array(n + 1).fill(0); let pw = 0;
      for (const [i, w] of [[1, 0.2], [2, 0.2], [3, 0.2], [12, 0.4]]) {
        const m = somaMes(ym, -i), nm = duMes[m]; if (!nm) continue;
        let T = 0; for (let j = 1; j <= nm; j++) T += realDu(sup, m, j, car); if (!T) continue;
        pw += w; for (let j = 1; j <= n; j++) out[j] += w * realDu(sup, m, Math.min(nm, Math.max(1, Math.round(j * nm / n))), car) / T;
      }
      return (cPerf[k] = pw ? out.map((x) => x / pw) : null);
    }
    // p = previsão bruta da carteira para os dias k+1..n; devolve o mesmo total espalhado no formato pedido
    function formar(sup, car, ym, k, p, forma) {
      const n = duMes[ym], t = p.reduce((a, b) => a + b, 0); if (!(t > 0) || forma === "venc") return p;
      const h = forma === "hist" || forma === "meio" ? perfil(sup, car, ym) : null;
      let v;
      if (forma === "ajuste") { const f = fatores(sup, car, ym); v = p.map((x, i) => { const [a, b] = traco(ym, k + 1 + i, n); return x * Math.sqrt((f[a] || 1) * (f[b] || 1)); }); }
      else if (forma === "plano") v = p.map(() => 1);
      else if (!h) return p;
      else if (forma === "hist") v = p.map((x, i) => h[k + 1 + i]);
      else { const sh = p.reduce((a, x, i) => a + h[k + 1 + i], 0) || 1; v = p.map((x, i) => 0.5 * x / t + 0.5 * h[k + 1 + i] / sh); }
      const s = v.reduce((a, b) => a + b, 0); return s > 0 ? v.map((x) => x * t / s) : p;
    }
    // escolha do formato de cada carteira para o mês ym: o conjunto que menos erra os dias dos 12 meses anteriores
    function escolha(sup, ym) {
      const kk = sup + "|" + ym; if (cEsc[kk]) return cEsc[kk];
      const cars = [...CARS[sup]], ms = mesesAntes(ym).filter((m) => cars.some((c) => bruto(sup, c, m)));
      const forma = (car, m, f) => { const k = `${sup}|${car}|${m}|${f}`; if (!(k in cForma)) { const p = bruto(sup, car, m); cForma[k] = p ? formar(sup, car, m, 1, p, f) : null; } return cForma[k]; };
      const o = Object.fromEntries(cars.map((c) => [c, "venc"]));
      const erro = () => {
        let a = 0, r = 0;
        for (const m of ms) {
          const n = duMes[m], tot = new Array(n - 1).fill(0); let real = 0;
          for (const c of cars) { const v = forma(c, m, o[c]); if (v) v.forEach((x, i) => { tot[i] += x; }); }
          for (let j = 2; j <= n; j++) real += realDu(sup, m, j);
          const s = tot.reduce((x, y) => x + y, 0) || 1;
          for (let j = 2; j <= n; j++) { const R = realDu(sup, m, j); a += Math.abs(tot[j - 2] * real / s - R); r += R; }
        }
        return r ? a / r : 0;
      };
      if (ms.length >= 3) for (let volta = 0; volta < 2; volta++) for (const c of cars) {
        let melhor = o[c], ev = erro();
        for (const f of FORMAS) { o[c] = f; const e = erro(); if (e < ev - 1e-9) { ev = e; melhor = f; } }
        o[c] = melhor;
      }
      return (cEsc[kk] = o);
    }
    // curva de participação: fração do mês arrecadada até a posição k/n
    function fracao(sup, ym, k, n) {
      const nr = duMes[ym]; if (!nr) return null;
      const T = TOT[sup + "|" + ym]; if (!T) return null;
      const x = k / n, cum = []; let s = 0;
      for (let j = 1; j <= nr; j++) { s += realDu(sup, ym, j); cum.push(s / T); }
      const q = x * nr; // interpolação linear nos pontos (j/nr, acumulado até j), como no teste
      if (q <= 1) return cum[0];
      if (q >= nr) return cum[nr - 1];
      const i = Math.floor(q), f = q - i;
      return cum[i - 1] + (cum[i] - cum[i - 1]) * f;
    }
    function curva(sup, ym, k) {
      const n = duMes[ym], s3 = [1, 2, 3].map((i) => fracao(sup, somaMes(ym, -i), k, n)).filter((x) => x);
      if (!s3.length) return null;
      let s = s3.reduce((a, b) => a + b, 0) / s3.length;
      const ly = fracao(sup, somaMes(ym, -12), k, n);
      if (ly) s = PESO_ANO * ly + (1 - PESO_ANO) * s;
      return s;
    }

    // ---------- previsão do mês ym com dados até o dia útil k ----------
    function prever(sup, ym, k, opcoes = {}) {
      const n = duMes[ym]; if (!n || !CARS[sup]) return null;
      k = Math.max(1, Math.min(k, n));
      let real = 0; for (let j = 1; j <= k; j++) real += realDu(sup, ym, j);
      const porCar = {}, dias = new Array(n - k).fill(0), esc = escolha(sup, ym);
      let remC = 0, ok = false;
      for (const car of CARS[sup]) {
        let p = prevCar(sup, car, ym, k); let rc = 0;
        if (p) p = formar(sup, car, ym, k, p, esc[car] || "venc");
        for (let j = 1; j <= k; j++) rc += realDu(sup, ym, j, car);
        if (p) { ok = true; p.forEach((x, i) => { dias[i] += x; }); }
        const rest = p ? p.reduce((a, b) => a + b, 0) : 0; remC += rest;
        porCar[car] = { real: rc, restante: rest, forma: esc[car] || "venc" };
      }
      if (!ok) return null;
      const s = curva(sup, ym, k), w = pesoVenc(k);
      const remA = s ? real / s - real : remC;
      let rest = k >= n ? 0 : w * remC + (1 - w) * remA;
      // distribui o restante nos dias pelo perfil do vencimento; créditos já lançados no dia são piso
      const fat = remC > 0 ? rest / remC : 0;
      const diasPrev = dias.map((x, i) => Math.max(x * fat, opcoes.semPiso ? 0 : realDu(sup, ym, k + 1 + i)));
      rest = diasPrev.reduce((a, b) => a + b, 0);
      for (const c of Object.keys(porCar)) porCar[c].restante *= fat;
      return {
        sup, ym, k, n, realizado: real, restante: rest, total: real + rest, porCarteira: porCar,
        dias: diasPrev.map((v, i) => ({ du: k + 1 + i, data: primData[ym + "|" + (k + 1 + i)] || null, v })),
      };
    }

    // ---------- acurácia: últimos meses fechados, simulando cada dia útil ----------
    const FAIXAS = [[1, 5, "1º a 5º DU"], [6, 10, "6º a 10º DU"], [11, 15, "11º a 15º DU"], [16, 99, "16º DU em diante"]];
    const acc = {};
    // orcDu(ym) (opcional): orçado por dia útil do RF vigente do mês, para comparar com "realizado + RF restante"
    function acuracia(sup, ymAtual, nMeses = 12, orcDu) {
      const kk = sup + "|" + ymAtual;
      if (acc[kk]) return acc[kk];
      const meses = [], erros = [], errosRF = [];
      for (let i = nMeses; i >= 1; i--) {
        const ym = somaMes(ymAtual, -i), n = duMes[ym], T = TOT[sup + "|" + ym];
        if (!n || !T) continue;
        const pts = [];
        for (let k = 1; k < n; k++) { const p = prever(sup, ym, k, { semPiso: true }); if (p) { const e = p.total / T - 1; pts.push({ k, e }); erros.push({ ym, k, e }); } }
        const o = orcDu ? orcDu(ym) : null;
        if (o && o.length) {
          const tot = o.reduce((a, b) => a + b, 0); let real = 0, ate = 0;
          if (tot > 0) for (let k = 1; k < n; k++) { real += realDu(sup, ym, k); ate += o[k - 1] || 0; errosRF.push({ k, e: (real + tot - ate) / T - 1 }); }
        }
        if (pts.length) meses.push({ ym, total: T, pts });
      }
      const faixas = FAIXAS.map(([a, b, rot]) => {
        const es = erros.filter((x) => x.k >= a && x.k <= b).map((x) => x.e);
        const abs = es.map(Math.abs).sort((x, y) => x - y);
        return { rot, de: a, ate: b, n: es.length, mae: es.length ? abs.reduce((s, v) => s + v, 0) / es.length : null,
          p80: abs.length ? abs[Math.floor(0.8 * (abs.length - 1))] : null, vies: es.length ? es.reduce((s, v) => s + v, 0) / es.length : null };
      });
      const abs = erros.map((x) => Math.abs(x.e)), absRF = errosRF.map((x) => Math.abs(x.e));
      faixas.forEach((f) => { const es = errosRF.filter((x) => x.k >= f.de && x.k <= f.ate); f.maeRF = es.length ? es.reduce((s, x) => s + Math.abs(x.e), 0) / es.length : null; });
      return (acc[kk] = { meses, faixas, mae: abs.length ? abs.reduce((s, v) => s + v, 0) / abs.length : null,
        maeRF: absRF.length ? absRF.reduce((s, v) => s + v, 0) / absRF.length : null });
    }
    // acurácia diária do forecast inicial (1º dia útil): 1 − soma dos erros de cada dia ÷ arrecadado, nos dias 2..kAte
    function acuraciaDiaria(sup, ym, kAte) {
      const n = duMes[ym]; if (!n) return null;
      const p = prever(sup, ym, 1, { semPiso: true }); if (!p) return null;
      const ate = Math.min(n, kAte || n), dias = []; let a = 0, r = 0;
      for (const d of p.dias) {
        if (d.du > ate) break;
        const R = realDu(sup, ym, d.du), e = Math.abs(d.v - R); a += e; r += R;
        dias.push({ du: d.du, data: d.data, prev: d.v, real: R, ac: R > 0 ? Math.max(0, 1 - e / R) : null });
      }
      return dias.length && r > 0 ? { ym, dias, ac: Math.max(0, 1 - a / r), ate } : null;
    }
    const faixaDe = (ac, k) => ac && ac.faixas.find((f) => k >= f.de && k <= f.ate);

    return { prever, acuracia, acuraciaDiaria, formas: escolha, faixaDe, diasUteis: (ym) => duMes[ym] || 0, carteiras: (sup) => [...(CARS[sup] || [])].sort(), primeiraData: (ym, du) => primData[ym + "|" + du] || null };
  }

  raiz.Forecast = { criar, _nnls: nnls };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.Forecast;
})(typeof window !== "undefined" ? window : globalThis);
