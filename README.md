# DRE_ARREC

Abas: **DRE**, **DRE mês a mês** e **Receita** (CSVs do BI na pasta `DRE_ARREC/DRE - BI`: `DRE_LESTE_MM.AA.csv`, `DRE_INTERIOR_MM.AA.csv`, mais a planilha do RF), **Caixa**, **Arrecadação** e **One Page Arrecadação** (planilha Arrecadação Diária; Top 5 com as bases da pasta HTML_ANL_PG). Versões: veja `CHANGELOG.md`.
Painel de acompanhamento da arrecadação (SCAE) e, depois, da DRE (Power BI) · Águas do Rio · Superintendência Leste.

## Dashboard de Arrecadação (`index.html`)
Abra o site (GitHub Pages ou `python -m http.server`) no Chrome ou Edge e clique em **📁 Conectar pasta**, escolhendo
`HOST_BASES` (ou `HOST_BASES\DRE_ARREC`) no OneDrive. O painel usa sempre a planilha *Arrecadação Diária* mais recente
**fora** da pasta `Fechamentos` (as de `Fechamentos` são ignoradas). Em outro navegador, use **📄 Abrir arquivo**.

A faixa no topo confere se as abas usadas (arrecadação diária, notas, perfil de pagamento, vencimentos, descontos, orçamento e calendário) chegam até o último dia útil da base. O botão **⬇ Baixar HTML independente** gera um único arquivo `.html` com os dados embutidos (compactados), que abre em qualquer navegador sem conectar pasta, para compartilhar. Esse arquivo contém dados: não suba para o repositório.

- A planilha (~230 MB) é lida **no navegador**, só nas abas necessárias, em ~5 s; depois fica guardada (IndexedDB) e abre na hora.
  Nenhum dado sai do computador nem entra no repositório.
- Filtros: Diretoria (LESTE / INTERIOR), Ano, Mês, Carteira, Curva, Referência (RF), **Eq.: Reajustes (SIM/NÃO)** e corte por **dias úteis**.

### Regras de cálculo (iguais à aba "Analise - Diarizado")
| Indicador | Aba | Observação |
|---|---|---|
| Arrecadação, faturas, clientes, economias | ARREC | data de crédito ajustada; Reajustes = SIM usa a coluna *Reajuste* |
| NFC / NFA / Parcelas | Arrec_Nota | por tipo de fatura |
| Antecipação / Dentro do mês / Recuperação | Cluster_Pag | Reajustes = SIM usa *Reajuste* |
| Vencimentos | VENC_ARRECADAVEL | Reajustes = SIM usa *Reajuste* |
| Desconto | Desconto | |
| Orçamento (RF) | ARQUIVO | só com Carteira e Curva = TODOS; SUP "LAGOS" conta como INTERIOR |
| Dias úteis | Dia.Util | |

Filtro fixo: Empresa = *Aguas do Rio*. Textos comparados sem diferenciar maiúsculas (como o SUMIFS): "Leste" = "LESTE".
Mês parcial: a base vai até o último dia com arrecadação relevante; comparações com outros meses usam o mesmo dia útil.

### Estrutura
- `assets/js/xlsx-stream.js` — leitor de .xlsx por streaming (sem bibliotecas)
- `assets/js/extracao.js` — o que ler de cada aba · `leitor-worker.js` — leitura em paralelo
- `assets/js/base.js` — escolha do arquivo e cache · `calculos.js` — motor de cálculo · `painel.js` / `graficos.js` — tela
- `assets/vendor/chart.umd.js` — Chart.js 4.4.7 (MIT), local para não depender de CDN

### Testes
```bash
node tests/validar.js "/caminho/Arrecadação Diária - AdR - dez.xlsx"
```
Confere os números contra valores conhecidos (LESTE, Ago/26 e Jul/25).

## Skills do projeto (`.claude/skills/`)
- `cores-aguas`: paleta institucional Aegea / Águas do Rio.
- `conectar-pasta`: módulo `pasta-conectada.js` para ler e gravar na pasta conectada.
