/*
 * xlsx-stream.js
 * Lê abas de um .xlsx grande por streaming, sem carregar o arquivo inteiro na memória.
 * Usa só recursos nativos do navegador (Blob.slice, DecompressionStream, TextDecoderStream).
 * Funciona em Web Worker e no Node 20+ (para testes).
 *
 *   const zip = await XlsxStream.abrir(blob);
 *   const sst = await XlsxStream.lerTextosCompartilhados(zip);
 *   await XlsxStream.lerAba(zip, "ARREC", sst, (celulas, linha) => { ... }, (lidos, total) => { ... });
 *
 * `celulas` é um array indexado pela coluna (A=0, B=1...). Valores: número, texto, booleano ou undefined.
 * O mesmo array é reaproveitado entre linhas: copie o que precisar guardar.
 */
(function (raiz) {
  "use strict";

  // ---------------- ZIP ----------------
  async function bytes(blob, ini, fim) {
    return new Uint8Array(await blob.slice(ini, fim).arrayBuffer());
  }
  const u16 = (b, o) => b[o] | (b[o + 1] << 8);
  const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  const u64 = (b, o) => u32(b, o) + u32(b, o + 4) * 4294967296;
  const utf8 = new TextDecoder("utf-8");

  async function abrir(blob) {
    const tam = blob.size;
    const janela = Math.min(tam, 65557 + 20);
    const fim = await bytes(blob, tam - janela, tam);
    let eocd = -1;
    for (let i = fim.length - 22; i >= 0; i--) {
      if (fim[i] === 0x50 && fim[i + 1] === 0x4b && fim[i + 2] === 0x05 && fim[i + 3] === 0x06) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("O arquivo não é um .xlsx válido (estrutura ZIP não encontrada).");
    let qtd = u16(fim, eocd + 10), tamDir = u32(fim, eocd + 12), iniDir = u32(fim, eocd + 16);
    if (iniDir === 0xffffffff || qtd === 0xffff) { // ZIP64
      const loc = eocd - 20;
      if (u32(fim, loc) === 0x07064b50) {
        const off64 = u64(fim, loc + 8);
        const rec = await bytes(blob, off64, off64 + 56);
        qtd = u64(rec, 32); tamDir = u64(rec, 40); iniDir = u64(rec, 48);
      }
    }
    const dir = await bytes(blob, iniDir, iniDir + tamDir);
    const entradas = new Map();
    let p = 0;
    for (let n = 0; n < qtd && p + 46 <= dir.length; n++) {
      if (u32(dir, p) !== 0x02014b50) break;
      const metodo = u16(dir, p + 10);
      let tamComp = u32(dir, p + 20), tamOrig = u32(dir, p + 24);
      const lNome = u16(dir, p + 28), lExtra = u16(dir, p + 30), lCom = u16(dir, p + 32);
      let offLocal = u32(dir, p + 42);
      const nome = utf8.decode(dir.subarray(p + 46, p + 46 + lNome));
      let e = p + 46 + lNome; const eFim = e + lExtra;
      while (e + 4 <= eFim) { // campo extra ZIP64
        const id = u16(dir, e), t = u16(dir, e + 2); let q = e + 4;
        if (id === 1) {
          if (tamOrig === 0xffffffff) { tamOrig = u64(dir, q); q += 8; }
          if (tamComp === 0xffffffff) { tamComp = u64(dir, q); q += 8; }
          if (offLocal === 0xffffffff) { offLocal = u64(dir, q); q += 8; }
        }
        e += 4 + t;
      }
      entradas.set(nome, { nome, metodo, tamComp, tamOrig, offLocal });
      p = eFim + lCom;
    }
    return { blob, entradas };
  }

  async function inicioDados(zip, ent) {
    const h = await bytes(zip.blob, ent.offLocal, ent.offLocal + 30);
    if (u32(h, 0) !== 0x04034b50) throw new Error("Cabeçalho ZIP inválido em " + ent.nome);
    return ent.offLocal + 30 + u16(h, 26) + u16(h, 28);
  }

  // Devolve um ReadableStream de texto da entrada, contando os bytes comprimidos lidos.
  async function streamTexto(zip, nome, aoLer) {
    const ent = zip.entradas.get(nome);
    if (!ent) throw new Error("Parte não encontrada no .xlsx: " + nome);
    const ini = await inicioDados(zip, ent);
    let s = zip.blob.slice(ini, ini + ent.tamComp).stream();
    if (aoLer) {
      let lidos = 0;
      s = s.pipeThrough(new TransformStream({
        transform(ch, ctl) { lidos += ch.byteLength; aoLer(lidos, ent.tamComp); ctl.enqueue(ch); },
      }));
    }
    if (ent.metodo === 8) s = s.pipeThrough(new DecompressionStream("deflate-raw"));
    else if (ent.metodo !== 0) throw new Error("Compressão não suportada (" + ent.metodo + ") em " + nome);
    return s.pipeThrough(new TextDecoderStream("utf-8"));
  }

  async function lerTextoInteiro(zip, nome) {
    const r = (await streamTexto(zip, nome)).getReader();
    let t = "";
    for (;;) { const { done, value } = await r.read(); if (done) break; t += value; }
    return t;
  }

  // ---------------- XML ----------------
  const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  function desescapa(s) {
    if (s.indexOf("&") < 0) return s;
    return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (m, c) =>
      c[0] === "#" ? String.fromCodePoint(c[1] === "x" ? parseInt(c.slice(2), 16) : parseInt(c.slice(1), 10)) : ENT[c]);
  }

  // Junta o conteúdo de todas as tags <t> (texto rico), ignorando a fonética <rPh>.
  function textoDeT(s) {
    let out = "", p = 0;
    for (;;) {
      const rph = s.indexOf("<rPh", p);
      let i = s.indexOf("<t", p);
      if (i < 0) break;
      if (rph >= 0 && rph < i) { const f = s.indexOf("</rPh>", rph); p = f < 0 ? s.length : f + 6; continue; }
      const c = s.charCodeAt(i + 2);
      if (c !== 62 && c !== 32) { p = i + 2; continue; } // não é <t> nem <t ...>
      const gt = s.indexOf(">", i);
      if (s.charCodeAt(gt - 1) === 47) { p = gt + 1; continue; } // <t/>
      const f = s.indexOf("</t>", gt);
      out += s.slice(gt + 1, f);
      p = f + 4;
    }
    return desescapa(out);
  }

  async function lerTextosCompartilhados(zip) {
    if (!zip.entradas.has("xl/sharedStrings.xml")) return [];
    const xml = await lerTextoInteiro(zip, "xl/sharedStrings.xml");
    const out = [];
    let p = 0;
    for (;;) {
      const i = xml.indexOf("<si", p);
      if (i < 0) break;
      const gt = xml.indexOf(">", i);
      if (xml.charCodeAt(gt - 1) === 47) { out.push(""); p = gt + 1; continue; }
      const f = xml.indexOf("</si>", gt);
      out.push(textoDeT(xml.slice(gt + 1, f)));
      p = f + 5;
    }
    return out;
  }

  async function mapaAbas(zip) {
    const wb = await lerTextoInteiro(zip, "xl/workbook.xml");
    const rels = await lerTextoInteiro(zip, "xl/_rels/workbook.xml.rels");
    const alvo = {};
    for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
      const id = /\bId="([^"]*)"/.exec(m[0]), t = /\bTarget="([^"]*)"/.exec(m[0]);
      if (id && t) alvo[id[1]] = t[1];
    }
    const abas = new Map();
    for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
      const nome = /\bname="([^"]*)"/.exec(m[0]), rid = /\br:id="([^"]*)"/.exec(m[0]);
      if (!nome || !rid || !alvo[rid[1]]) continue;
      let t = alvo[rid[1]];
      t = t.startsWith("/") ? t.slice(1) : "xl/" + t;
      abas.set(desescapa(nome[1]), t);
    }
    return abas;
  }

  function colunaDeRef(ref) {
    let c = 0;
    for (let i = 0; i < ref.length; i++) {
      const k = ref.charCodeAt(i);
      if (k < 65 || k > 90) break;
      c = c * 26 + (k - 64);
    }
    return c - 1;
  }

  function attr(tag, nome) {
    const i = tag.indexOf(" " + nome + '="');
    if (i < 0) return null;
    const ini = i + nome.length + 3;
    return tag.slice(ini, tag.indexOf('"', ini));
  }

  // Lê uma aba linha a linha. aoLinha(celulas, numeroLinha). maxColunas limita o array (desempenho).
  async function lerAba(zip, nomeAba, sst, aoLinha, aoProgresso, maxColunas = 64) {
    if (!zip.abas) zip.abas = await mapaAbas(zip);
    const parte = zip.abas.get(nomeAba);
    if (!parte) throw new Error(`A aba "${nomeAba}" não existe neste arquivo.`);
    const leitor = (await streamTexto(zip, parte, aoProgresso)).getReader();
    const cel = new Array(maxColunas);
    let buf = "", numLinha = 0;

    const processaLinha = (s) => { // s = conteúdo entre <row ...> e </row>
      cel.fill(undefined);
      let p = 0, col = -1;
      for (;;) {
        const i = s.indexOf("<c", p);
        if (i < 0) break;
        const k = s.charCodeAt(i + 2);
        if (k !== 32 && k !== 62 && k !== 47) { p = i + 2; continue; }
        const gt = s.indexOf(">", i);
        const tag = s.slice(i, gt);
        const ref = attr(tag, "r");
        col = ref ? colunaDeRef(ref) : col + 1;
        if (s.charCodeAt(gt - 1) === 47) { p = gt + 1; continue; } // <c .../>
        const fim = s.indexOf("</c>", gt);
        if (col < maxColunas) {
          const t = attr(tag, "t");
          const dentro = s.slice(gt + 1, fim);
          if (t === "inlineStr") cel[col] = textoDeT(dentro);
          else {
            const vi = dentro.indexOf("<v>");
            if (vi >= 0) {
              const v = dentro.slice(vi + 3, dentro.indexOf("</v>", vi));
              if (t === "s") cel[col] = sst[+v];
              else if (t === "str") cel[col] = desescapa(v);
              else if (t === "b") cel[col] = v === "1";
              else if (t === "e") cel[col] = undefined;
              else cel[col] = +v;
            }
          }
        }
        p = fim + 4;
      }
      aoLinha(cel, numLinha);
    };

    for (;;) {
      const { done, value } = await leitor.read();
      if (value) buf += value;
      let p = 0;
      for (;;) {
        const i = buf.indexOf("<row", p);
        // Guarda o fim do bloco: ele pode ser o começo de um "<row" cortado entre dois pedaços.
        if (i < 0) { p = Math.max(p, buf.length - 4); break; }
        const gt = buf.indexOf(">", i);
        if (gt < 0) { p = i; break; }
        const tag = buf.slice(i, gt);
        const r = attr(tag, "r");
        numLinha = r ? +r : numLinha + 1;
        if (buf.charCodeAt(gt - 1) === 47) { p = gt + 1; continue; } // <row .../>
        const f = buf.indexOf("</row>", gt);
        if (f < 0) { p = i; break; }
        processaLinha(buf.slice(gt + 1, f));
        p = f + 6;
      }
      buf = buf.slice(p);
      if (done) break;
    }
  }

  // Data serial do Excel -> "AAAA-MM-DD"
  function serialParaData(n) {
    if (typeof n !== "number" || !isFinite(n)) return null;
    const d = new Date(Math.round((n - 25569) * 86400000));
    return d.toISOString().slice(0, 10);
  }

  raiz.XlsxStream = { abrir, lerTextosCompartilhados, lerAba, mapaAbas, serialParaData, desescapa };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.XlsxStream;
})(typeof self !== "undefined" ? self : globalThis);
