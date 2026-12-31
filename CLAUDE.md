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
- Conectar sempre a pasta `HOST_BASES`. O painel lê todas as subpastas (até 6 níveis) e reconhece cada base pelo nome do arquivo, não pela pasta:
  planilha de arrecadação diária (Excel com "Arrecadação" no nome, a mais recente fora de pastas com "Fechamento" no nome),
  `DRE_LESTE_MM.AA.csv` e `DRE_INTERIOR_MM.AA.csv`, planilha do RF (`i. RF3T26 AdR - RECEITA_*.xlsx`, aba CONSOLIDAÇÃO_DRE, moeda Nominal),
  `Base_Mat*.xlsx` (ou Excel numa pasta com "Matrículas" no nome), `Saldo de contas*.xlsx`, `AA.MM - Acomp. de Arrecadação*.csv` e `Fatura de ciclo MM-AAAA*.csv`.
- Carteira Executiva (pasta `HOST_BASES\Carteira Executiva`): `Judicial*.xlsx` (colunas B matrícula e C analista), `GC Privado*.xlsx` (aba Carteira, A matrícula e D executivo) e `Pública*.xlsx` (A ligação e C faturão). Vale o mais recente de cada tipo; mostra o responsável na linha do cliente das listas do One Page e no Excel.
- `tratativas_clientes.json` fica em `HOST_BASES\Registros JSON` (o antigo, solto na raiz, ainda é lido e juntado).
- Atualização parcial: quando a Arrecadação Diária atrasa, os dias que ela ainda não tem completos (1º dia em que o Acomp passa a Diária em mais de 2% e R$ 20 mil, olhando só os 10 dias antes do fim dela) vêm do "Acomp. de Arrecadação" (todas as situações de pagamento, Leste e Interior pela Base_Mat). Repasse, Desconto SAC, notas, perfil e metas ficam só da Diária. Aviso "Atualização parcial" no topo; some quando a Diária nova cobre os dias.
- Na planilha, o Interior pode vir como "Interior" ou "Lagos" (os dois contam); "Prolagos" nunca entra.
- Arquivos "Acomp. de Arrecadação" do mesmo mês e "Fatura de ciclo" da mesma referência são somados: cópias antigas na pasta duplicam valores.

## Regras de negócio
- Sem orçado no RF, o realizado vale como meta (marcar com *).
- Meta ajustada pontual (`AJUSTES_META` em calculos.js): dez/26 o RF3T26 usa os valores do RF3T25 da ARQUIVO (meta revisada sem o reajuste tarifário, = coluna "RF3_26_Reajustado"), com aviso no topo e citação do RF3T26 original. Só esse mês.
- Desvio % = (realizado − orçado) / |orçado|; favorável = realizado − orçado ≥ 0.
- Cards de orçamento: RF3 vigente (meta do ano), o ajuste mais recente (RF1/RF2) e o RF3 anterior; o 4º card é o Forecast (forecast.js: vencimento por carteira + curva; no mês fechado mostra o forecast final, do penúltimo dia útil, e o inicial contra o realizado). Forecast inicial = a mesma conta só com o 1º dia útil (`prever(sup, ym, 1, {semPiso:true})`), fixo no mês; comparado com o vivo nos meses fechados.
- Distribuição diária do forecast: o total de cada carteira vem do vencimento; o formato pelos dias (venc, ajuste por dia da semana/emenda/posição, hist, plano, meio) é escolhido por carteira pelo menor erro diário nos 12 meses anteriores (forecast.js `escolha`). Acurácia diária = 1 − Σ|erro do dia| ÷ arrecadado, só na aba Forecast (botão "Acurácia diária" no gráfico, que abre sempre no acumulado). A aba Forecast tem seletor de mês (últimos 13 meses).
- Forecast do ano (aba Forecast, barras Mensal/Acumulado/Trimestral): "Previsão do ano" (laranja, fixa) = média do mesmo mês do ano anterior e da sazonalidade dos anos completos × média mensal do ano anterior (à mesma tarifa) × (1 + reajuste × rampa de caixa); "Forecast inicial do mês" (traço sobre a barra laranja) = o do 1º dia útil; atual = realizado + forecast do mês + futuros × (1 + metade do desvio do ano). Reajuste em `REAJUSTES` (painel.js): 2026 = 9,8% desde a ref. 12/25; 2027 = Bloco 1 +5,2684%, Bloco 4 +6,6113% (matrícula começa com 1 ou 4; na Leste só Paquetá é Bloco 4; Interior todo Bloco 1), desde a ref. 12/26 com pro rata ≈ 47%. Azul = realizado, cinza = atual. Seletor de ano e mês (em dezembro, até dez do ano seguinte). Meta do ano: botões com os RFs do ano; padrão = RF3 do ano anterior (2027 → RF3T26); mês fechado sem orçado usa o realizado (*).
- Lista para fechar a meta (aba Forecast): não pagou nada no mês (quem pagou algo deixa o resto para o mês seguinte), pagou em 1 dos 3 meses anteriores (Acomp), 1 a 6 contas vencidas por ligação e saldo ≥ R$ 3 mil na Leste e ≥ R$ 1 mil no Interior (Saldo de contas mais recente); faturão (Pública) conta como 1 cliente e entra inteiro (sai inteiro se alguma unidade pagou no mês).
- Desafiadores: jurídico (Projuris/Judicial), pagamento irregular (pagou em menos da metade dos meses anteriores) ou 4 a 6 contas vencidas. Cenários: forecast; + recuperáveis; + desafiadores.
- Proteger o forecast: cliente pontual (média de até 3 dias de atraso, 2 ciclos ou mais) com conta do mês a vencer e sem pagamento no mês.
- Conta "Quitada a Menor": o cliente pagou parte e a diferença foi cobrada na conta seguinte ("Crédito/Débito de arrecadação" positivo na Fatura de ciclo da referência seguinte, até o valor da conta; acima disso veio de conta mais antiga; o pagamento parcial nem sempre vem no Acomp com a referência). Não conta como vencida; aparece como "quitada a menor · dif. na MM/AA".
- Grupo 65 (grandes clientes) é faturado no fim do mês: a conta que vence no mês vem da Fatura de ciclo do mês anterior.
- Métricas de texto (pagam sozinhos, erro do RF) são calculadas a cada atualização, nunca fixas.
- Nome do cliente: Acomp ou Fatura de ciclo; se faltar, NOM_CLIENTE da Base_Mat (guardado à parte e lido só para os clientes das listas).
- Dia útil: seg a sex sem feriados bancários (nacionais fixos, Carnaval, Sexta-feira Santa, Corpus Christi e São Jorge no RJ; `Feriados` em calculos.js).
- Números negativos sempre em vermelho.
- Cores: skill `cores-aguas`.
