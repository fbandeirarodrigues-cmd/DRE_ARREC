/*
 * base.js
 * Escolhe a planilha mais recente na pasta conectada, lê com Web Workers em paralelo
 * e guarda o resultado no navegador (IndexedDB) para abrir na hora nas próximas visitas.
 */
(function (raiz) {
  "use strict";

  const VERSAO_EXTRACAO = 6; // 6: "Lagos" conta como Interior também nos fatos (ARREC, notas, cluster, vencimentos, desconto) // mude quando as regras de extração mudarem (invalida o cache)
  const DB = "dre_arrec_cache", LOJA = "bases";

  // ---------- escolha do arquivo ----------
  const ehExcel = (n) => /\.(xlsx|xlsm)$/i.test(n) && !/(^|\/)~\$/.test(n);
  const emFechamentos = (n) => n.split("/").slice(0, -1).some((p) => /fechamento/i.test(p));

  // Candidatos: Excel fora de "Fechamentos"; se a pasta conectada for HOST_BASES, prioriza a subpasta DRE_ARREC.
  // Ordem: mais recente primeiro. Os de "Fechamentos" vêm depois, para consulta.
  function candidatos(arquivos) {
    const todos = arquivos.filter((a) => ehExcel(a.nome));
    // só as planilhas de arrecadação diária (a pasta tem outras bases, como saldo de contas e cobrança)
    const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const arrec = todos.filter((a) => /arrecadacao/i.test(semAcento(a.arquivo)));
    const pool = arrec.length ? arrec : todos;
    // só a planilha atual: o que está dentro de "Fechamentos" não entra
    const xls = pool.filter((a) => !emFechamentos(a.nome));
    const temSub = xls.some((a) => /(^|\/)DRE_ARREC\//i.test(a.nome));
    const peso = (a) => {
      let p = 0;
      if (emFechamentos(a.nome)) p += 100;
      if (temSub && !/(^|\/)DRE_ARREC\//i.test(a.nome)) p += 50;
      if (!/arrecada/i.test(a.arquivo)) p += 10;
      return p;
    };
    return xls.sort((a, b) => peso(a) - peso(b) || (b.modificado || 0) - (a.modificado || 0))
      .map((a) => Object.assign({}, a, { fechamento: emFechamentos(a.nome) }));
  }

  // ---------- cache ----------
  function abreDb() {
    return new Promise((ok, falha) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => falha(r.error);
    });
  }
  async function cacheOp(modo, fn) {
    const db = await abreDb();
    return new Promise((ok, falha) => {
      const tx = db.transaction(LOJA, modo);
      const req = fn(tx.objectStore(LOJA));
      tx.oncomplete = () => { db.close(); ok(req && req.result); };
      tx.onerror = () => { db.close(); falha(tx.error); };
    });
  }
  const chaveCache = (f) => `v${VERSAO_EXTRACAO}|${f.name}|${f.size}|${f.lastModified}`;

  async function lerCache(f) {
    try { return await cacheOp("readonly", (s) => s.get(chaveCache(f))); } catch (_) { return null; }
  }
  async function gravarCache(f, base) {
    try {
      // Mantém só a base atual no cache, para não acumular centenas de MB.
      await cacheOp("readwrite", (s) => s.clear());
      await cacheOp("readwrite", (s) => s.put(base, chaveCache(f)));
    } catch (e) { console.warn("Não foi possível guardar a base no navegador:", e); }
  }

  // ---------- leitura em paralelo ----------
  function urlWorker() {
    const s = document.querySelector('script[src*="base.js"]');
    return new URL("leitor-worker.js", s ? s.src : location.href).href;
  }

  async function lerArquivo(f, aoProgresso) {
    const pesos = await raiz.Extracao.pesos(f);
    const T = Object.keys(pesos); // abas opcionais que não existem ficam de fora
    const total = Object.values(pesos).reduce((a, b) => a + b, 0);
    const lidos = Object.fromEntries(T.map((t) => [t, 0]));
    const informa = () => aoProgresso && aoProgresso(Object.values(lidos).reduce((a, b) => a + b, 0) / total);
    const fila = T.slice().sort((a, b) => pesos[b] - pesos[a]); // maiores primeiro
    const nTrab = Math.max(2, Math.min(fila.length, (navigator.hardwareConcurrency || 4) - 1, 4));
    const resultado = {};
    const url = urlWorker();

    const trabalhador = () => new Promise((ok, falha) => {
      const w = new Worker(url);
      const proxima = () => {
        const t = fila.shift();
        if (!t) { w.terminate(); ok(); return; }
        w.onmessage = (ev) => {
          const m = ev.data;
          if (m.tipo === "progresso") { lidos[t] = m.lidos; informa(); }
          else if (m.tipo === "fim") { resultado[t] = m.resultado; lidos[t] = pesos[t]; informa(); proxima(); }
          else if (m.tipo === "erro") { w.terminate(); falha(new Error(m.mensagem)); }
        };
        w.onerror = (e) => { w.terminate(); falha(new Error(e.message || "Falha no leitor da planilha")); };
        w.postMessage({ id: t, arquivo: f, tarefa: t });
      };
      proxima();
    });
    await Promise.all(Array.from({ length: nTrab }, trabalhador));
    resultado.meta = {
      arquivo: f.name, tamanho: f.size, modificado: f.lastModified,
      lidoEm: new Date().toISOString(), versao: VERSAO_EXTRACAO,
    };
    return resultado;
  }

  // Abre a base: do cache, se o arquivo não mudou; senão, lê a planilha.
  async function carregar(f, aoProgresso) {
    const c = await lerCache(f);
    if (c) { c.meta.doCache = true; return c; }
    const t0 = performance.now();
    const base = await lerArquivo(f, aoProgresso);
    base.meta.segundos = Math.round((performance.now() - t0) / 100) / 10;
    await gravarCache(f, base);
    return base;
  }

  raiz.Base = { candidatos, carregar, emFechamentos };
})(window);
