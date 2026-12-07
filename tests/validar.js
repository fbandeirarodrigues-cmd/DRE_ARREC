// Confere o motor de cálculo contra valores conhecidos (prints do painel antigo e aba "Analise - Diarizado").
// Uso: node tests/validar.js "<caminho da planilha Arrecadação Diária .xlsx>"
// A planilha não fica no repositório: passe o caminho local.
const fs = require("fs");
require("../assets/js/xlsx-stream.js");
const E = require("../assets/js/extracao.js");
const Modelo = require("../assets/js/calculos.js");

(async () => {
  const arq = process.argv[2];
  if (!arq) { console.error("Informe o caminho da planilha."); process.exit(2); }
  const blob = await fs.openAsBlob(arq);
  const base = {};
  const t0 = Date.now();
  await Promise.all(E.TAREFAS.map(async (t) => { base[t] = await E.executarTarefa(blob, t); }));
  console.log(`Extração: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  const M = Modelo.criar(base);
  const f = { sup: "LESTE", car: "TODOS", cur: "TODOS", reaj: true, duMax: null };

  let falhas = 0;
  const confere = (nome, obtido, esperado, tol = 0.5) => {
    const okk = Math.abs(obtido - esperado) <= tol;
    if (!okk) falhas++;
    console.log(`${okk ? "ok  " : "FALHA"} ${nome}: ${Math.round(obtido * 100) / 100} (esperado ${esperado})`);
  };

  // LESTE · Ago/26 (print do painel e da tabela comparativa)
  const a = M.mensal(f, "2026-08");
  confere("Arrecadação Ago/26", a.arr, 35624252);
  confere("Faturas pagas Ago/26", a.fat, 234458);
  confere("Clientes pagantes Ago/26", a.cli, 139801);
  confere("Economias pagantes Ago/26", a.eco, 218207);
  confere("NFC Ago/26", a.nfc, 164348);
  confere("NFA Ago/26", a.nfa, 360);
  confere("Parcelas Ago/26", a.parc, 69750);
  confere("Antecipação Ago/26", a.ant, 3131806);
  confere("Dentro do mês Ago/26", a.dentro, 26013854);
  confere("Recuperação Ago/26", a.recup, 6478592);
  confere("Desconto Ago/26", a.desc, -848184);
  confere("Dias úteis Ago/26", a.du, 21, 0);
  confere("RF3T25 Ago/26", M.orcamentoMes(f, "RF3T25", "2026-08"), 35465676);
  confere("RF1T26 Ago/26", M.orcamentoMes(f, "RF1T26", "2026-08"), 36487596);
  // Eq.: Reajustes (Jul/25): SIM equaliza, NÃO é nominal
  confere("Jul/25 com reajuste", M.mensal(f, "2025-07").arr, 36716791);
  confere("Jul/25 nominal", M.mensal(Object.assign({}, f, { reaj: false }), "2025-07").arr, 33461398);
  // Semanal de Ago/26 (print)
  const s = M.semanas(f, "RF3T25", "2026-08");
  confere("Semana 1 RF3T25", s[0].orc / 1e6, 15.69, 0.006);
  confere("Semana 1 realizado", s[0].real / 1e6, 12.19, 0.006);

  console.log(falhas ? `\n${falhas} falha(s).` : "\nTudo confere.");
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
