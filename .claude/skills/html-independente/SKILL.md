---
name: "html-independente"
description: Adiciona a um painel HTML estático da Águas do Rio (GitHub Pages, bases lidas da pasta conectada) o botão "⬇ HTML" que gera um arquivo .html único e independente. O arquivo leva o painel inteiro e os dados atuais compactados, abre offline em qualquer navegador e no celular sem conectar pasta, com filtros, popups, Excel e tratativas em modo somente leitura. É o mesmo padrão do painel DRE_ARREC v3.20 a v3.22, inclusive o HTML de uma aba só (One Page). Use quando pedirem "HTML independente", "baixar o painel para mandar por e-mail/WhatsApp", "versão offline do painel", "gerar HTML com os dados" ou para replicar isso em outro painel.
---

# HTML independente (padrão painéis Águas do Rio)

Referência pronta: painel DRE_ARREC, `assets/js/painel.js`, funções `baixarIndependente()`, `abrirEmbutida()` e
`paraBase64()`, e o botão `#opHtml` em `assets/js/onepage.js`. Cores da skill `cores-aguas`.

## Regras que não mudam
- Repositório público: o arquivo gerado tem dados e **nunca** entra no repositório (`*.html` gerados e `Historico_painel/`
  ficam no `.gitignore`). Ele é só baixado pelo usuário.
- O arquivo abre sozinho: nada de CDN, `fetch` ou pasta conectada quando estiver aberto. Tudo vai embutido.
- Quem abre o arquivo **só lê**: sem botões de pasta, de gerar HTML e de gravar (tratativas e avaliações em somente leitura).
- Responder e escrever os textos do painel em português do Brasil.

## Como funciona
1. **Monta uma cópia do próprio painel** a partir do site publicado:
   - lê `index.html` com `fetch(..., { cache: "no-cache" })` e `DOMParser`;
   - troca cada `<link rel="stylesheet">` por um `<style>` com o CSS;
   - troca cada `<script src>` por um `<script>` com o código. Dentro do texto, `</script` vira `<\/script`.
2. **Empacota os dados que estão na tela**: um JSON `{ arrec, dre, cli, trat, ... }` só com o que o painel usa,
   compactado com `CompressionStream("gzip")` e convertido para base64 em blocos de 32 KB, para não estourar a pilha.
3. **Injeta antes do primeiro `<script>`**:
   `window.__BASE_EMBUTIDA = { geradoEm, hoje, versao, filtros, soAba, gz }`.
   - `filtros`: a seleção atual (diretoria, mês, aba…), para o arquivo abrir exatamente como estava na tela.
   - `hoje`: a data da geração. O painel usa essa data no lugar de "hoje" para o arquivo não "envelhecer".
   - `soAba`: preenchido só no HTML de uma aba (ex.: `"onepage"`).
4. **Ao abrir** (`if (window.__BASE_EMBUTIDA) abrirEmbutida(); else pasta.reconectarAoAbrir(...)`):
   - descompacta com `DecompressionStream("gzip")`;
   - esconde `#btnPasta`, `#btnArquivo` e `#btnBaixar`, aplica os filtros e desenha com os dados embutidos;
   - com `soAba`: põe `body.so-aba`, que esconde o menu de abas e os botões que não fazem sentido;
   - tratativas: `usarTratativas(pacote.trat)`, e o diálogo mostra "🔒 Somente leitura", sem campo de texto.
5. **Download**:
   - nome com a data na frente, ex.: `2026.12.16_OnePage_Arrecadação.html` ou `Painel_Arrecadacao_20261216.html`;
   - com a pasta conectada, guarda também uma cópia em `Historico_painel/`, ao lado da base;
   - aviso no fim: nome e tamanho em MB.

## HTML de uma aba só (ex.: One Page)
- Botão "⬇ HTML" dentro da aba, que chama `baixarIndependente({ soOnePage: true, botao })`.
- Leva **só** as bases que a aba usa. Ex.: da DRE, só o orçamento de arrecadação do RF; isso deixa o arquivo bem menor.
- No celular: a página fica com largura fixa (ex.: 794 px, a largura do A4) e `zoom` calculado pela largura da tela
  (`--op-zoom-cel`), para aparecer inteira numa página só.

## Passo a passo para outro painel
1. Leia o painel: onde as bases são lidas, o que fica guardado depois de processado (o "resultado") e quais botões
   dependem da pasta.
2. Crie `paraBase64()`, `baixarIndependente()` e `abrirEmbutida()` seguindo a referência. Empacote o **resultado já
   processado**, nunca as planilhas brutas.
3. Esconda o botão quando `typeof CompressionStream === "undefined"` ou quando já estiver dentro de um HTML independente.
4. Coloque `window.__BASE_EMBUTIDA` em toda leitura de "hoje", em toda gravação na pasta e na chave do localStorage dos
   filtros (ex.: `"painel::filtros_independente"`), para o arquivo não mexer nos filtros do painel online.
5. Se o painel tem um cache no navegador (IndexedDB), o arquivo independente não usa esse cache.
6. Suba o `?v=` dos scripts e a versão do painel, e escreva a entrada no `CHANGELOG.md`.

## Testes antes de publicar
- Gere o HTML com a pasta conectada (Playwright: `waitForEvent("download")` e salve com extensão `.html`; o Chromium
  sem janela troca nomes com acento por "download").
- Abra o arquivo via `file://`, sem servidor e sem rede, e confira:
  - zero erros no console;
  - filtros, abas, popups e Excel funcionando;
  - sem botões de pasta, de gerar HTML ou de gravar;
  - tratativas visíveis e sem campo de texto.
- No celular (emulação Pixel 7): a página cabe na largura da tela e não tem rolagem lateral.
- Confira que nenhum `.html` gerado entrou no `git status`.
