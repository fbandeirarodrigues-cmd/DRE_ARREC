/* Web Worker: lê uma aba do .xlsx e devolve o agregado. Mensagem: { id, arquivo: File, tarefa } */
importScripts("xlsx-stream.js", "extracao.js");

self.onmessage = async (ev) => {
  const { id, arquivo, tarefa } = ev.data;
  let ultimo = 0;
  try {
    const r = await self.Extracao.executarTarefa(arquivo, tarefa, (lidos, total) => {
      const agora = Date.now();
      if (agora - ultimo > 250) { ultimo = agora; self.postMessage({ id, tipo: "progresso", lidos, total }); }
    });
    self.postMessage({ id, tipo: "fim", resultado: r });
  } catch (e) {
    self.postMessage({ id, tipo: "erro", mensagem: String((e && e.message) || e) });
  }
};
