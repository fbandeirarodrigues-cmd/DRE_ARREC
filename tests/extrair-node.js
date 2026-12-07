// Uso: node tests/extrair-node.js <arquivo.xlsx> [saida.json]
// Roda a mesma extração do navegador e grava o resultado (fora do repositório).
const fs = require("fs");
require("../assets/js/xlsx-stream.js");
const E = require("../assets/js/extracao.js");
(async () => {
  const arq = process.argv[2], saida = process.argv[3];
  const blob = await fs.openAsBlob(arq);
  const out = { meta: { arquivo: arq.split("/").pop(), tamanho: blob.size } };
  const t0 = Date.now();
  await Promise.all(E.TAREFAS.map(async (t) => {
    const ti = Date.now();
    out[t] = await E.executarTarefa(blob, t);
    console.log(t, ((Date.now() - ti) / 1000).toFixed(1) + "s", Object.keys(out[t].linhas || out[t].dias).length, "chaves");
  }));
  console.log("total", ((Date.now() - t0) / 1000).toFixed(1) + "s");
  if (saida) fs.writeFileSync(saida, JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(1); });
