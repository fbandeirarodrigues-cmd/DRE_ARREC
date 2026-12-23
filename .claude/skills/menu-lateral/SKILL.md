---
name: "menu-lateral"
description: Troca as abas horizontais de um painel HTML da Águas do Rio por um menu lateral fixo à esquerda, com ícones, grupos, aba ativa em pílula Azul Mar e rodapé "Superintendência Leste" (mesmo padrão do painel DRE_ARREC v3.21.0). No celular vira barra no topo; não sai na impressão. Use quando pedirem "menu lateral", "seletor de abas igual ao painel de arrecadação", "menu com ícones" ou para replicar o menu em outro painel.
---

# Menu lateral com ícones (padrão painéis Águas do Rio)

Referência pronta: painel DRE_ARREC v3.21.0 (`index.html`, bloco `<nav class="abas" id="abas">`, e o fim de
`assets/css/painel.css`, seção "menu lateral (abas)"). Cores da skill `cores-aguas`.

## Antes de mexer

1. Ache a barra de abas do painel (botões, links ou `role="tab"`) e **o JavaScript que troca de aba**. Mantenha os mesmos
   elementos, ids, classes de aba ativa e atributos que o JS usa (ex.: `data-aba`, `.ativo`, `aria-selected`).
   O menu muda só a aparência: **nenhuma regra de navegação muda**.
2. Liste as abas e pergunte ao usuário só se o agrupamento não for óbvio. Sugestão: um grupo por assunto
   (ex.: "Resultado · DRE", "Arrecadação", "Cobrança", "Faturamento").
3. Veja se existe barra de filtros fixa (`position:sticky`) logo abaixo das abas: no PC ela passa a ficar em `top:0`.

## HTML

Dentro do mesmo `<nav>` das abas, acrescente marca, títulos de grupo e rodapé (são `div`, não botões, então o JS que
procura os botões continua igual). Cada aba ganha um ícone SVG e o texto num `<span>`:

```html
<nav class="abas" id="abas" role="tablist" aria-label="Abas do relatório">
  <div class="abas-marca"><b>Águas do Rio</b><small>Painel Comercial</small></div>
  <div class="abas-grupo">Arrecadação</div>
  <button role="tab" data-aba="arrecadacao" class="ativo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/></svg><span>Arrecadação</span></button>
  <!-- … demais abas … -->
  <div class="abas-rodape"><b>Superintendência Leste</b><small>Comercial</small></div>
</nav>
```

Troque "Painel Comercial" pelo nome do painel e o rodapé pela área certa.

### Ícones (traço, 24×24, `stroke=currentColor`)

| Assunto | `<path>`/forma dentro do `<svg>` |
|---|---|
| Documento / DRE | `<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>` |
| Calendário / mês a mês | `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h2M11 14h2M15 14h2M7 17h2M11 17h2"/>` |
| Tendência / receita | `<path d="M3 17l6-6 4 4 7-7"/><path d="M15 8h5v5"/>` |
| Carteira / caixa | `<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V7z"/><path d="M4 7l11-3v3"/><circle cx="16" cy="13.5" r="1.3"/>` |
| Barras / arrecadação | `<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>` |
| Página / one page | `<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>` |
| Apresentação / fechamento | `<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8M7 12l3-3 2 2 4-4"/>` |
| Pessoas / clientes, cobrança | `<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .7 3.2 2.4 3.6 5.2"/>` |
| Fatura / faturamento | `<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>` |
| Lista / tarefas, plano de ação | `<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>` |
| Mapa / localidades | `<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>` |
| Alerta / pendências | `<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/>` |
| Visão geral / início | `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>` |

## CSS (no fim da folha de estilo)

Ajuste `.abas button.ativo` para a classe de aba ativa que o painel já usa, e `#painel` para o contêiner que só aparece
com os dados carregados (se não houver, use só `body`).

```css
:root { --azul-mar:#0027BD; --azul-mar-sombra:#111799; --turquesa:#17E3CB; --turquesa-sombra:#9DEEE7; }
.abas svg { width:18px; height:18px; flex:0 0 18px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.abas-marca, .abas-grupo, .abas-rodape { display:none; }
.abas button { display:inline-flex; align-items:center; gap:8px; }
@media screen and (min-width:900px) {
  body:has(#painel:not([hidden])) { padding-left:188px; }
  .abas { position:fixed; left:0; top:0; bottom:0; width:188px; z-index:40; display:flex; flex-direction:column; gap:2px; padding:18px 12px 14px;
    background:var(--azul-mar-sombra); border:0; overflow-y:auto; overflow-x:hidden; box-shadow:2px 0 14px rgba(17,23,153,.18); }
  .abas-marca { display:block; padding:6px 10px 16px; margin-bottom:8px; border-bottom:1px solid rgba(255,255,255,.14); color:#fff; }
  .abas-marca b { display:block; font:700 21px/1.1 Arial, Helvetica, sans-serif; }
  .abas-marca small { display:block; margin-top:4px; font:700 10.5px Arial, sans-serif; letter-spacing:1.6px; text-transform:uppercase; color:var(--turquesa); }
  .abas-grupo { display:block; padding:14px 10px 6px; font:700 10px Arial, sans-serif; letter-spacing:1.6px; text-transform:uppercase; color:var(--turquesa-sombra); }
  .abas button { width:100%; padding:10px 12px; border:0; border-radius:10px; background:transparent; color:#fff; font:700 13px Arial, Helvetica, sans-serif; text-align:left; white-space:normal; opacity:.86; cursor:pointer; }
  .abas button:hover { background:rgba(255,255,255,.08); color:#fff; opacity:1; }
  .abas button.ativo { background:var(--azul-mar); color:#fff; opacity:1; box-shadow:0 4px 12px rgba(0,0,0,.25), inset 3px 0 0 var(--turquesa); border-bottom-color:transparent; }
  .abas-rodape { display:block; margin-top:auto; padding:14px 10px 2px; border-top:1px solid rgba(255,255,255,.14); color:#fff; }
  .abas-rodape b { display:block; font:700 11px Arial, sans-serif; letter-spacing:1px; text-transform:uppercase; }
  .abas-rodape small { display:block; margin-top:3px; font-size:11.5px; color:var(--turquesa-sombra); }
  .filtros { top:0; } /* barra de filtros fixa, se houver */
}
@media print { .abas { display:none !important; } body { padding-left:0 !important; } }
```

- Celular (< 900 px): continua a barra horizontal que o painel já tinha, agora com os ícones ao lado do texto.
- Se o painel tiver um modo de arquivo de uma aba só (HTML independente), esconda o menu nele e tire o `padding-left`.
- Se algum conteúdo calcula a largura pela janela (zoom, gráficos, slides), confira se ainda cabe com 188 px a menos.

## Testar antes de publicar

Tirar print no PC (1536 px), rolando a página, e no celular (Pixel 7): menu visível ao rolar, aba ativa certa, troca de
aba funcionando, filtros fixos no topo, nenhum erro no console. Gerar o PDF/impressão e conferir que saiu igual a antes
(sem menu e sem a margem esquerda). Mostrar a prévia ao usuário e só publicar com o ok.
