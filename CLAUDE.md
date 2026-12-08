# DRE_ARREC: instruções do projeto

Painel HTML estático (GitHub Pages) de acompanhamento da arrecadação (SCAE) e da DRE (Power BI) da Águas do Rio.

## Publicação (autorizado pelo dono do repositório)
- A cada versão: commit no ramo de trabalho **e push direto no `main`** (sem pull request).
- Antes do push no `main`, trazer o que estiver no `main` para o ramo (`git fetch origin main && git merge FETCH_HEAD`), sem force-push.
- Toda versão sobe `VERSAO_PAINEL` em `assets/js/painel.js` e ganha entrada no `CHANGELOG.md`.

## Dados: nunca entram no repositório (repositório público)
- Não commitar planilhas, CSVs, HTML gerados com dados nem a pasta `Historico_painel/` (já no `.gitignore`).
- Não escrever o caminho completo do OneDrive (contém o nome de usuário); usar só `HOST_BASES\DRE_ARREC`.

## Bases
- `HOST_BASES\DRE_ARREC`: planilha de arrecadação diária (a mais recente fora de `Fechamentos`).
- `HOST_BASES\DRE_ARREC\DRE - BI`: `DRE_LESTE_MM.AA.csv`, `DRE_INTERIOR_MM.AA.csv` e a planilha do RF
  (`i. RF3T26 AdR - RECEITA_*.xlsx`, aba CONSOLIDAÇÃO_DRE, moeda Nominal).

## Regras de negócio
- Sem orçado no RF, o realizado vale como meta (marcar com *).
- Desvio % = (realizado − orçado) / |orçado|; favorável = realizado − orçado ≥ 0.
- Números negativos sempre em vermelho.
- Cores: skill `cores-aguas`.
