---
name: "cores-aguas"
description: Padrão visual oficial dos painéis e relatórios da Águas do Rio, pelo Guia de Marca Aegea v14 (19/12/2023) e pela apresentação "Padrão Águas do Rio": paleta institucional (Azul Mar e Turquesa Rio), proporção de cores, contraste, logo em vetor e cor do logo por fundo, tipografia, ícones, texturas (com a textura Lençóis pronta), grafismos e fotos. Use esta skill sempre que for criar ou ajustar qualquer painel HTML, relatório, planilha Excel, apresentação PowerPoint, documento Word ou gráfico para a Águas do Rio, mesmo que o usuário não peça as cores de forma explícita. Use também quando o usuário mencionar "cores águas", "paleta Águas do Rio", "paleta Aegea", "padrão visual", "cores do painel", "cores do relatório" ou pedir que algo fique "com a cara da marca".
---

# Cores Águas (padrão visual Águas do Rio / Aegea)

Fontes:
- **Guia de Marca Aegea v14** (19/12/2023, 229 páginas; "231109_GUIA_DE_MARCA_AEGEA - Atual.pdf"). Em conflito, vale o guia.
- Apresentação "Padrão Águas do Rio" (slides "Paleta Institucional", "Outros grafismos" e "Ícones").

A paleta antiga dos painéis (marinho `#1A2740` com laranja `#E8710A`) **não deve mais ser usada**.

Arquivos de marca nesta skill (tirados do PDF na maior resolução que ele tem):

| Arquivo | O que é | Página do guia |
|---|---|---|
| `assets/logo-aguas-do-rio.svg` | Logo da concessionária "ÁGUAS DO / ae RIO" em vetor, cor = `currentColor` | p. 52 |
| `assets/textura-lencois.jpg` | Textura "Lençóis" (marinho → Azul Mar → Turquesa), 924×515 px | p. 85-86 |

Use as cores **exatamente** como estão aqui. Não invente tons novos; se faltar uma cor para algum uso, escolha a mais
próxima destas tabelas e diga ao usuário qual foi usada.

## Hierarquia (regra do guia)

1. **Paleta principal** (Azul Mar e Turquesa Rio, com as sombras): deve **prevalecer** no layout, principalmente em
   faixas, caixas e outros elementos de grande área.
2. **Paleta secundária**: **só em pequenos detalhes**, como ícones, elementos, números de destaque e gráficos.
3. **Paleta neutra**: complementa a principal (fundos, bordas, textos).

### Proporção nas peças (guia p. 69)

As cores institucionais dominam. Combinações sugeridas pelo guia, sempre somando 100%:
- 50% Azul Mar · 20% Turquesa Rio · 10% secundária · 20% neutra;
- 50% neutra (branco/cinza) · 20% Azul Mar · 10% Turquesa · 20% secundária, para peças claras, como os painéis.

Mesmo em pouca quantidade, o Turquesa Rio se destaca: não precisa de muita área.

## Paleta principal

| Nome | HEX | RGB |
|---|---|---|
| Azul Mar | `#0027BD` | 0 39 189 |
| Azul Mar – Sombra | `#111799` | 17 23 153 |
| Turquesa Rio | `#17E3CB` | 23 227 203 |
| Turquesa Rio – Sombra | `#9DEEE7` | 157 238 231 |

## Paleta secundária (só detalhes)

| Nome | HEX |
|---|---|
| Amarelo Pequi | `#F8DC00` |
| Laranja-da-Baía | `#FE952B` |
| Vermelho Pitanga | `#FF5C60` |
| Magenta Pitaia | `#E12379` |
| Roxo Açaí | `#A11FFF` |
| Rosa Goiaba | `#FF8FE1` |
| Marrom Claro Cacau | `#AD6547` |
| Marrom Escuro Café | `#332727` |

## Paleta neutra

| Nome | HEX |
|---|---|
| Branco | `#FFFFFF` |
| Cinza 1 | `#E2E5F0` |
| Cinza 2 | `#8C91A4` |
| Cinza 3 | `#44495C` |
| Cinza 4 | `#191B23` |

## Como aplicar (painéis e relatórios)

| Uso | Cor |
|---|---|
| Cabeçalho, faixas, títulos, cabeçalho de tabela, série principal dos gráficos | Azul Mar `#0027BD` |
| Degradê do cabeçalho, texto forte, linha de total | Azul Mar – Sombra `#111799` |
| Destaques, sublinhado da aba ativa, barras de progresso, série de comparação | Turquesa Rio `#17E3CB` |
| Fundo de destaque, série clara (ex.: período anterior), hover | Turquesa Rio – Sombra `#9DEEE7` |
| Fundo da página, bordas, zebra, fundo de linha de total | Cinza 1 `#E2E5F0` (zebra: `#F4F5FA`, mistura de Cinza 1 com branco) |
| Eixos, ícones, rótulos grandes (notas pequenas: Cinza 3) | Cinza 2 `#8C91A4` |
| Texto padrão | Cinza 3 `#44495C` |
| Valores fortes | Cinza 4 `#191B23` |
| Negativo / abaixo da meta (marcador, borda, barra fina, número) | Vermelho Pitanga `#FF5C60` |
| Alerta / atenção | Laranja-da-Baía `#FE952B` |
| Positivo / acima da meta | marcador Turquesa Rio, texto Azul Mar |

Regra de significado: **Azul Mar = principal · Turquesa = destaque/positivo · Pitanga = negativo · Laranja-da-Baía = alerta.**

### Contraste (obrigatório)

- **Turquesa Rio, Turquesa Sombra, Amarelo Pequi e Rosa Goiaba não servem para texto sobre branco** (contraste baixo).
  Use-os só em preenchimentos, barras, tags e marcadores. Texto sobre eles: Azul Mar – Sombra `#111799` ou Cinza 4.
- Cinza 2 `#8C91A4` tem contraste 3,1 sobre branco: use só em eixos, grade, ícones e texto a partir de 18px (ou 14px
  negrito). Notas e rótulos pequenos vão em Cinza 3 `#44495C`.
- Sobre Azul Mar e Azul Mar – Sombra, o texto é Branco (ou Turquesa Rio para destaque).
- Número negativo em texto: Vermelho Pitanga só em tamanho grande/negrito; em texto pequeno use `#D93A3F`
  (Pitanga escurecido, contraste 4,5) e avise o usuário que é a variação de contraste.

## Logo (guia p. 44-52)

- Use sempre o arquivo original (`assets/logo-aguas-do-rio.svg`). Não redesenhe, não distorça, não gire, não aplique sombra,
  gradiente, efeito ou contorno (outline), não troque a fonte nem a posição dos elementos.
- **Cor do logo pelo fundo:**

| Fundo | Logo |
|---|---|
| Azul Mar ou Azul Mar – Sombra | Turquesa Rio `#17E3CB` (versão negativa) |
| Branco, Cinza 1 ou Turquesa | Azul Mar `#0027BD` |
| Pitaia, Açaí, Cacau ou Café | Branco |

- Área de proteção: em volta do logo, no mínimo a altura do "a" do símbolo.
- Tamanho mínimo em tela: 35 px de altura (logo completo) e 24 px (só o símbolo "ae").
- Em HTML, embuta o SVG no código (não use `<img src>`), para a cor vir do CSS (`color:`) e o logo ir junto no HTML
  independente.

## Tipografia (guia p. 71-79)

- Aegea Sans (títulos) e Aegea Move (destaques) são fontes proprietárias: não existem na web nem no Office comum.
- **DM Sans** (Google Fonts) é a fonte do guia para web e textos longos: Medium nos subtítulos, Regular no texto corrido.
- **Arial** (e Georgia) é a alternativa oficial quando não dá para usar as fontes institucionais, inclusive em e-mails e
  documentos do Office. **Painéis, Excel, Word e PowerPoint ficam em Arial**: não depende de internet nem muda a impressão.
- Números de destaque: negrito, maiores, na cor principal.

## Ícones (guia p. 80-84)

- Estilo de linha, leve, com pequenas aberturas e cantos curvos (inspirado no logo). Grade de 24×24 px; tamanhos 12, 24, 32
  e 64 px.
- **Uma cor só por ícone**, da paleta. Ícone Azul Mar só sobre Branco, Cinza 1 ou Turquesa Sombra.
- Não use gradiente, efeito, contorno extra nem rotação; não distorça e não mude a espessura da linha.

## Texturas (guia p. 85-92)

- São desenhos próprios da marca, inspirados em lençóis, praias, rios e lagos. Use sempre o original (`assets/textura-lencois.jpg`).
- Podem ser **fundo de capa ou de cabeçalho**. Não distorça (em CSS: `background-size: cover`, nunca esticar), não aplique
  efeitos e não use cores fora da paleta.
- Texto por cima precisa de contraste: ponha um véu Azul Mar – Sombra translúcido do lado do texto e use texto branco.
- Nas texturas da marca, o Turquesa Rio é a cor de destaque, com o Azul Mar fazendo a transição.

```css
.topo { color:#fff; background-color:#111799;
  background-image:linear-gradient(90deg, rgba(17,23,153,.78) 0%, rgba(17,23,153,.45) 40%, rgba(17,23,153,0) 70%),
    url("data:image/jpeg;base64,COLE_AQUI"); /* base64 -w0 assets/textura-lencois.jpg */
  background-size:cover, cover; background-position:center, center 64%; background-repeat:no-repeat; }
```
Embutir em base64 (≈ 22 KB) faz a textura valer no GitHub Pages, no HTML independente e sem internet.

## Grafismos e tags (guia p. 98-101 e "Padrão Águas do Rio")

- **Grafismos** (formas orgânicas que dão movimento e protegem textos e fotos): podem ser redimensionados, girados e
  espelhados. Não distorça, não aplique efeitos, não use cores fora da paleta e não sangre o grafismo em só um lado da peça.
- **Tags**: pílulas (cantos totalmente arredondados) preenchidas com uma cor da paleta, para situação ("Acima da meta",
  "Abaixo", "Em análise"). Texto em cor com contraste (ver Contraste).
- **Setas `›`** (chevrons) nas cores da paleta como marcadores de lista e navegação.
- **Linhas finas** em Azul Mar e Cinza 1 como divisórias.
- **No máximo 3 tipos de elemento complementar na mesma peça** (ícones, texturas, grafismos, fotos). Num painel com textura
  no cabeçalho e ícones no menu, não acrescente grafismo.

## Fotos (guia p. 102 em diante)

- Naturais, realistas e leves, com pessoas reais, diversidade e luz natural; foco no tema da mensagem.
- Evite: baixa qualidade, fotos superproduzidas ou com excesso de efeitos, imagens fantasiosas ou muito abstratas, fotos
  poluídas e **água suja ou poluída**.

## Bloco CSS pronto (HTML)

```css
:root {
  /* principal */
  --azul-mar:#0027BD; --azul-mar-sombra:#111799; --turquesa:#17E3CB; --turquesa-sombra:#9DEEE7;
  /* secundária (só detalhes) */
  --amarelo:#F8DC00; --laranja:#FE952B; --pitanga:#FF5C60; --pitanga-texto:#D93A3F; --magenta:#E12379;
  --roxo:#A11FFF; --rosa:#FF8FE1; --cacau:#AD6547; --cafe:#332727;
  /* neutra */
  --branco:#FFFFFF; --cinza-1:#E2E5F0; --cinza-2:#8C91A4; --cinza-3:#44495C; --cinza-4:#191B23; --zebra:#F4F5FA;
  /* papéis */
  --bg:var(--cinza-1); --texto:var(--cinza-3); --forte:var(--cinza-4); --linha:var(--cinza-1);
  --positivo:var(--turquesa); --negativo:var(--pitanga); --alerta:var(--laranja);
  --graf-atual:var(--azul-mar); --graf-anterior:var(--turquesa-sombra); --graf-grade:var(--cinza-1);
}
```

Fonte: **Arial** (fonte do tema do guia), com reserva `Helvetica, sans-serif`.

## Aplicar fora do HTML

- **Excel (openpyxl):** fonte Arial; código sem `#`. Cabeçalho de tabela fundo `0027BD`, fonte branca; sub-cabeçalho `111799`;
  linha de total `E2E5F0` em negrito; zebra `F4F5FA`; bordas `E2E5F0`; negativo fonte `D93A3F`.
- **PowerPoint:** fonte Arial; títulos `0027BD`; faixas em Azul Mar ou Turquesa; capa com a textura Lençóis e o logo em
  Turquesa (sobre fundo azul) ou Azul Mar (sobre branco); detalhes com a paleta secundária.
- **Word:** títulos `0027BD`, subtítulos `111799`, notas `8C91A4`; tabelas como no Excel.
- **Gráficos em Python (matplotlib):** atual `#0027BD`, anterior `#9DEEE7`, destaque `#17E3CB`, negativo `#FF5C60`,
  grade `#E2E5F0`, texto `#44495C`.
