# Histórico de versões do painel

Cada versão publicada fica no histórico do Git (branch `claude/nice-hypatia-t7216h`).
As versões marcantes também ficam congeladas em `versoes/<nome>/`, com link próprio no GitHub Pages:
`https://fbandeirarodrigues-cmd.github.io/DRE_ARREC/versoes/<nome>/`.

Para congelar a versão atual: `tools/congelar-versao.sh v2.0-caixa`.
A versão do código aparece no rodapé do painel ("Painel vX.Y.Z").

Os **dados** não entram no repositório. O histórico diário dos números fica na pasta do OneDrive:
ao clicar em **⬇ Baixar HTML independente** com a pasta conectada, uma cópia vai para
`Historico_painel/Painel_Arrecadacao_AAAAMMDD.html`, ao lado da planilha.

## 3.38.3 — 31/12/2026
- Gráfico do ano: o rótulo da meta (RF) só aparece nos meses (ou trimestres) ainda sem realizado; nos fechados, o desvio no topo já mostra a comparação.

## 3.38.2 — 31/12/2026
- Gráfico do ano: rótulos nunca se sobrepõem. Mais espaço acima das barras; o rótulo da meta vai para a margem direita; um rótulo que bateria em outro (ou no traço do inicial do mês) sobe até ficar livre.
- Gráfico do ano: o rótulo da meta (RF) aparece em todos os meses no Mensal e no Trimestral; no Acumulado, só no último.

## 3.38.1 — 31/12/2026
- Gráfico do ano: faixa no topo com o desvio previsto contra a meta em cada mês (forecast atual − meta, em R$ milhões e %), também no Acumulado e no Trimestral; negativo em vermelho.

## 3.38.0 — 31/12/2026
- Previsão do ano: novo método, escolhido no teste de 2025 e 2026 entre 5 alternativas. Cada mês = média do mesmo mês do ano anterior e da sazonalidade média dos anos completos da base × a média mensal do ano anterior (erro médio por mês de 3,2%, contra 3,4% usando só o mesmo mês do ano anterior).
- Forecast atual do ano: os meses em aberto passam a ser corrigidos pela metade do desvio do ano (no teste errou menos que pelo desvio inteiro ou sem correção).
- Reajuste de 2026 cadastrado: 9,8% a partir da referência 12/25, para 2026 ser medido com a mesma regra de 2027.
- Nomes separados: barra laranja = "Previsão do ano" (feita no começo do ano, fixa); botão "Inicial do mês" (desligado ao abrir) mostra o forecast do 1º dia útil como um traço sobre a barra laranja, na visão mensal. O card "Acurácia da previsão" mostra também a acurácia do inicial do mês.
- Gráfico do ano: a barra cinza (forecast atual) só aparece onde ele difere da previsão do ano, também no Acumulado e no Trimestral.
- Dica do gráfico do ano: deltas da previsão do ano e do forecast inicial do mês contra o realizado. Popup do % da meta: colunas "Forecast inicial do mês", "Previsão − realizado" e "Inicial do mês − realizado".

## 3.37.1 — 31/12/2026
- Aba Forecast: filtro "Ano" ao lado do "Mês" (o Mês lista só os meses do ano escolhido). Os botões Mensal / Acumulado / Trimestral do forecast do ano ficam acima do gráfico, no mesmo formato dos botões do gráfico do mês.
- Meta do ano seguinte: o orçamento de arrecadação da planilha do RF agora entra também nos meses que a Arrecadação Diária ainda não tem no calendário (dias úteis pelos feriados). Com isso, a meta de 2027 do RF3T26 aparece no forecast do ano e no card "% da meta do ano".
- Botões "Meta" no forecast do ano: escolhem o RF da meta (RF3 do ano anterior, RF1, RF2, RF3 do ano). Abre no RF3 do ano anterior (2027 → RF3T26). Mês fechado sem orçado no RF escolhido usa o realizado como meta (*).

## 3.37.0 — 31/12/2026
- Aba Forecast: forecast do ano em barras, com botões Mensal, Acumulado e Trimestral. Laranja = forecast inicial (fixo no ano), azul = realizado quando o mês fecha, cinza = forecast atual dos meses em aberto; verde = meta do ano, quando o orçamento tem os 12 meses. Cards: inicial, atual, realizado no ano, acurácia do inicial e atual vs meta.
- Forecast inicial do ano = mesmo mês do ano anterior × (1 + reajuste × parte do reajuste que já chega ao caixa). Reajuste 2027 cadastrado: Bloco 1 +5,2684% e Bloco 4 +6,6113% a partir da referência 12/26 (pro rata na 12/26, cheio a partir da 01/27).
- Forecast atual do ano = realizado + forecast do mês em andamento + meses futuros corrigidos pelo desvio do ano.
- Seletor "Mês" da aba Forecast vai até dezembro do ano seguinte quando estamos em dezembro (meses marcados "previsão"). No mês futuro: forecast atual e inicial do mês, mesmo mês do ano anterior, reajuste no caixa e o acumulado previsto por dia útil.
- Premissas: itens "Forecast do ano", "Reajuste" e "Mês futuro".
- Card "% da meta do ano": forecast atual ÷ meta do ano; ao clicar, popup mês a mês com meta, forecast inicial, atual (realizado, em andamento ou previsão), % da meta do atual e do inicial e atual − meta.

## 3.36.0 — 31/12/2026
- Forecast continua quando o mês fecha: no One Page o card "Forecast – mês (fechado)" mostra o forecast final (penúltimo dia útil) e o inicial com a acurácia contra o realizado; na aba Arrecadação o botão "Forecast inicial" do gráfico diário e a linha do forecast nos KPIs continuam.
- Aba Forecast: seletor "Mês" no topo com os últimos 13 meses. Mês fechado mostra meta, realizado, forecast final, forecast inicial (com acurácia diária) e resultado vs meta, com o gráfico acumulado e o de acurácia diária. As listas para fechar a meta ficam só no mês em andamento.
- Premissas: item "Mês fechado" nas métricas.

## 3.35.0 — 30/12/2026
- Forecast: a distribuição pelos dias passa a ser escolhida por carteira. O total de cada carteira continua vindo do vencimento; o formato pelos dias é o que mais acertou os 12 meses anteriores: curva do vencimento, vencimento ajustado por dia da semana, emenda de feriado e posição no mês, perfil dos meses anteriores, valor igual em todos os dias (carteiras que pagam em bloco, como o faturão do Público) ou metade vencimento e metade perfil. A escolha é refeita a cada mês. O total do mês não muda.
- Aba Forecast: acurácia diária do forecast inicial (1 − soma dos erros de cada dia ÷ arrecadado) no card do Forecast inicial e na tabela dos meses fechados.
- Aba Forecast: botões "Acumulado | Acurácia diária" ao lado do botão "Forecast inicial", acima do gráfico. O gráfico acumulado não muda e abre sempre por ele; a visão de acurácia mostra uma barra por dia, a acurácia do mês e a média dos meses fechados. O botão "Forecast inicial" fica sempre visível (na visão de acurácia, volta ao acumulado já com a linha).
- Aba Forecast: a sanfona "Premissas do forecast" descreve o passo 4 (distribuição pelos dias, com o formato de cada carteira no mês) e ganhou a seção "Métricas", com a definição de forecast vivo, acurácia, faixa, forecast inicial, atual vs inicial, acurácia diária e cores das barras.

## 3.34.3 — 30/12/2026
- Aba Forecast: "Clientes que escorregam o pagamento" mostra só os 5 primeiros; "Ver todos os N clientes ›" abre o popup com a lista inteira e o Excel.
- Ícone da aba do navegador com o símbolo da Águas do Rio (`assets/img/favicon.svg`) no lugar do globo.

## 3.34.2 — 29/12/2026
- Faturões estaduais (Bloco 1 da Pública) com a sigla do órgão em vez do nome longo: 52 · SEEDUC UE, 57 · PMERJ, 66 · SEAP, 69 · TJRJ, 92 · CBMERJ etc. Os faturões municipais continuam como estavam.

## 3.34.1 — 29/12/2026
- Aba Forecast: com a meta já batida, a frase abaixo dos cards passa a dizer "Meta do mês já batida", quanto o realizado passou da meta, quanto o forecast ainda projeta nos dias restantes e o fechamento (% da meta). Antes mostrava "faltam" com valor negativo.

## 3.34.0 — 29/12/2026
- Forecast inicial: a mesma conta do forecast feita só com os dados do 1º dia útil do mês (sem os créditos dos dias seguintes como piso). Fica fixo no mês; o forecast "vivo" continua se recalibrando com o realizado.
- Aba Forecast: 5º card "Forecast inicial (1º DU)" com a acurácia dele (1 − erro médio nos meses fechados), o % da meta e o desvio "Atual vs inicial" (R$ e %); sanfona "Forecast inicial × vivo nos meses fechados" com o erro de cada um contra o realizado (últimos 12 meses).
- Gráficos acumulados (aba Forecast e aba Arrecadação, também no diário): botão "Forecast inicial" liga ou desliga a linha pontilhada laranja, com o valor do fim do mês. Sempre começa desligado ao abrir o painel.

## 3.33.1 — 29/12/2026
- Removido o botão "📄 Abrir arquivo" do topo: as bases entram só pelo "📁 Conectar pasta" (Chrome ou Edge no computador).

## 3.33.0 — 29/12/2026
- Inadimplentes, Radar e Excel: conta "Quitada a Menor" (o cliente pagou parte e a diferença foi cobrada na conta seguinte, linha "Crédito/Débito de arrecadação" na Fatura de ciclo da referência seguinte) deixa de contar como vencida: a diferença vence junto com a nova conta. Aparece como "quitada a menor · dif. na MM/AA", com o valor da diferença ao passar o mouse. Se a diferença for maior que a própria conta, ela veio de uma conta mais antiga e a regra não se aplica. Antes, a diferença era contada duas vezes (vencida na conta antiga e a vencer na nova).
- A Fatura de ciclo é relida uma vez para guardar esse valor.

## 3.32.0 — 29/12/2026
- Tratativas: ao escolher o plano "Previsão" abre o campo "Data prevista de pagamento" (obrigatório para salvar). A data fica gravada no registro (`prev`) e o chip passa a mostrar "Previsão | 30/12" no lugar de "Em andamento" (One Page, Radar e listas do Forecast). O histórico mostra "pagamento em …" e o Excel leva a data junto com o plano.

## 3.31.0 — 29/12/2026
- Identidade por cor da superintendência: fundo azul claro (Azul Mar clareado) no Leste e turquesa claro (Turquesa Rio clareado) no Interior, faixa fina da mesma cor embaixo do cabeçalho e seletor do menu em Turquesa no Interior. Impressão e PDF continuam em fundo branco.

## 3.30.0 — 29/12/2026
- Meta de dez/26 ajustada: o RF3T26 de dezembro/26 trazia um reajuste tarifário indevido; a meta revisada (mesmos valores do RF3T25 da aba ARQUIVO e da coluna "RF3_26_Reajustado" da Arrecadação Diária) passa a valer só nesse mês, em One Page, Arrecadação, Forecast, Caixa, Fechamento e HTML independente.
- Aviso "Meta dez/26 ajustada" no topo das abas de arrecadação, com a citação de quanto seria a meta com o reajuste; card RF3T26 com a marca "ajustado*" e nota no One Page.

## 3.29.9 — 29/12/2026
- Acomp. de Arrecadação dividido por tamanho ("… R4 1", "… R4 2", "… R4 3"): as partes são somadas e não disparam mais o aviso de possível cópia. O detalhe da barra de atualização resume os arquivos por mês e região (ex.: "R4 em 3 partes").
- Arquivo "Acomp" sem a linha de cabeçalho (ex.: parte dividida sem cabeçalho) passa a aparecer como arquivo com problema, em vez de ficar de fora sem aviso.

## 3.29.8 — 28/12/2026
- Barra de atualização: o aviso de abas incompletas que só alimentam o Fechamento (Notas pagas e Cluster_Pag, agora chamada "Cluster de pagamento") só aparece quando o mês já fechou na planilha, que é quando o Fechamento é gerado.

## 3.29.7 — 28/12/2026
- Feriados bancários saem dos dias úteis (semanas do One Page e da Arrecadação, gráficos diários e contagem de dias úteis fora do calendário da planilha): nacionais fixos, Carnaval, Sexta-feira Santa, Corpus Christi e São Jorge (RJ). Ex.: 25/12 não aparece mais.

## 3.29.6 — 28/12/2026
- Perfil de pagamento por carteira: quantidade de faturas pagas e de ligações por faixa de atraso, ao lado do valor (balão da barra, indicadores e tabela do detalhe da carteira, com o total da superintendência). Ligações são contadas uma vez por faixa e por mês.
- Na primeira abertura, relê uma vez os 3 arquivos "Acomp. de Arrecadação" mais recentes para contar faturas e ligações.

## 3.29.5 — 28/12/2026
- Perfil de pagamento por carteira: cada cor da barra tem o próprio balão (faixa de atraso, % do valor e média por mês), que só aparece com o mouse sobre ela.
- Clique na carteira abre o detalhe: paga em dia, metade paga em, atraso típico e quanto ainda entra no mês (com a média da superintendência), curva do valor pago dia a dia em relação ao vencimento e tabela por faixa de atraso.

## 3.29.4 — 28/12/2026
- Aba Forecast, "Perfil de pagamento por carteira" mais enxuto: barra + "Paga em dia" + "Atraso típico" (dias até 80% do valor) + "Ainda entra em <mês>"; saem as colunas "Até 5 dias" e "Até 30 dias" (os % ficam na dica da barra).
- A frase do quadro destaca a carteira de maior peso, as que pagam rápido e a mais lenta (calculada a cada atualização); "Sem carteira" vai para a nota.

## 3.29.3 — 28/12/2026
- Barra de atualização sem o texto "Atualizar: …" / "Não carregada: …": ficam só as bolinhas por base e o "▾ detalhes" (o resumo vai para a dica do mouse). Mesmo ajuste no Anl_Pagantes (v37) e no Anl_Condominos (0.11.3).

## 3.29.2 — 28/12/2026
- Menu: grupo Arrecadação na ordem One Page, Arrecadação, Forecast, Fechamento.
- A aba "Forecast e Perfil de Pagamento" passa a se chamar só "Forecast" (menu e títulos).

## 3.29.1 — 28/12/2026
- Aba Forecast: as listas fixas mostram o top 5 (o "Ver todos" continua abrindo a lista inteira).

## 3.29.0 — 28/12/2026
- Seletor LESTE | INTERIOR único no menu lateral, abaixo do logo: vale para todas as abas (no celular, fica no começo da barra de abas).
- Saem os seletores de diretoria de cada aba (DRE, Caixa, Arrecadação, One Page, Fechamento e Forecast); o HTML independente da One Page mantém o dele.
- Filtros da aba Arrecadação renumerados (1 · Ano a 7 · Dias úteis).
- O subtítulo do topo acompanha a superintendência escolhida; sai o rodapé "Superintendência Leste / Comercial" do menu.

## 3.28.5 — 28/12/2026
- Aba Forecast: a coluna Tratativa mostra só o chip (plano e situação); o texto da anotação fica no popup.
- Listas do forecast no formato do One Page: nome e curva na 1ª linha, carteira e executivo embaixo, Nº ligação em coluna própria.

## 3.28.4 — 28/12/2026
- Aba Forecast: cada lista (recuperáveis, desafiadores, proteger o forecast) mostra o top 10; "Ver todos" abre um popup com a lista inteira.
- Botão Excel em cada lista (e no popup), com a aba das unidades dos faturões.
- Clique no número da ligação copia (listas, popup e unidades do faturão), como no One Page.
- Nome do cliente vem da Base_Mat (NOM_CLIENTE) quando falta no Acomp e na fatura; a Base_Mat é relida uma vez para guardar os nomes.

## 3.28.3 — 28/12/2026
- Aba Forecast: cenários de fechamento viram cards-botão com marca de cor (forecast, recuperáveis, desafiadores); o clique mostra a lista de clientes do cenário.
- "Garantir o forecast" (clientes pontuais com conta a vencer) passa para dentro do card do forecast.

## 3.28.2 — 28/12/2026
- Aba Arrecadação: o gráfico do mês mostra, em cinza, o valor do último dia do forecast (diário e acumulado).
- Visão acumulada soma também os créditos de fim de semana e feriado, e fecha com o total do mês.

## 3.28.1 — 28/12/2026
- Aba Arrecadação: botão Diário/Acumulado no gráfico do mês, com o mesmo layout (barras do orçamento, linha do realizado, diferenças e forecast tracejado); a escolha fica lembrada no navegador.
- Aba Forecast: rótulos de valor no dia da atualização, no dia seguinte e no fim do mês, em todas as linhas.

## 3.28.0 — 28/12/2026
- Aba Forecast: cenários de fechamento (forecast; + clientes recuperáveis; + desafiadores) e o risco se os clientes pontuais escorregarem para o mês seguinte.
- Lista para fechar a meta recalibrada: até 6 contas vencidas por ligação; régua de R$ 3 mil na Leste e R$ 1 mil no Interior; quem já pagou algo no mês fica de fora (deixa o resto para o mês seguinte).
- Clientes desafiadores em bloco próprio, com o motivo (jurídico, pagamento irregular, 4 a 6 contas), multa e juros, atraso médio e a tratativa (mesmo registro do One Page).
- Nova lista "Proteger o forecast": clientes que costumam pagar em dia, com conta do mês a vencer e ainda sem pagamento.
- Forecast: corte num fim de semana ou feriado (crédito antecipado no Acomp) não conta o dia útil seguinte como já realizado.
- Cenários com quantidade de clientes e valor; faturão conta como 1 cliente e, se qualquer unidade pagou no mês, sai inteiro da lista.
- Clique no faturão abre as unidades (ligação, contas e saldo); o Excel ganha a aba "Unidades dos faturões".
- Métricas calculadas a cada atualização: quantos clientes pagam sozinhos até o fim do mês e quantos pagam de novo (mês anterior, mesmo dia de corte) e o erro do "realizado + RF restante".
- Proteger o forecast usa a conta que vence no mês de qualquer referência (o grupo 65, de grandes clientes, é faturado no fim do mês anterior).
- Excel da lista com a classificação (recuperável ou desafiador) e uma aba "Proteger o forecast".

## 3.27.0 — 24/12/2026
- Forecast do fechamento do mês (Leste e Interior), calculado no navegador a partir da Arrecadação Diária: vencimento arrecadável × % de pagamento por carteira, combinado com a curva de participação do mês. No teste com jan/25 a nov/26 errou em média 2,5% (Leste) e 3,0% (Interior), contra 5,2% e 8,6% de "realizado + RF restante".
- One Page: cards de orçamento passam a ser o RF3 vigente (meta), o ajuste mais recente e o RF3 anterior; o 4º card é o Forecast do mês, com a faixa de erro.
- Arrecadação: linha cinza tracejada com o forecast dos dias em aberto, forecast do mês no card do RF e marca do forecast na barra da meta.
- Nova aba "Forecast e Perfil de Pagamento": meta × resultado, perfil de pagamento por carteira, virada de mês, clientes que escorregam o pagamento (Excel) e, em sanfona, premissas, acurácia e histórico do forecast.
- Aba Forecast: lista "Para fechar a meta" com clientes que não pagaram no mês, pagaram em pelo menos 1 dos 3 meses anteriores e têm de 1 a 3 contas vencidas de R$ 3 mil ou mais no Saldo de contas (faturão entra inteiro), até cobrir o gap entre o forecast e o RF3; Excel com a lista completa.
- Acurácia do forecast (100% − erro médio neste ponto do mês) no card do One Page, no card do RF e na aba Forecast.
- Os arquivos "Acomp. de Arrecadação" dos 3 meses mais recentes passam a guardar o perfil de pagamento (atraso por carteira e contas atrasadas pagas no mês); os que já estavam lidos são relidos uma vez.

## 3.26.0 — 24/12/2026
- One Page: com atualização parcial, "Realizado até dd/mm*" e uma frase na linha de fonte ("* dd/mm a dd/mm estimado pelo Acomp. de Arrecadação (Arrecadação Diária até dd/mm)"). Sai no PDF; continua em uma página A4.
- Barra de atualização, item "Acomp. de Arrecadação":
  - avisa "possível cópia (soma em dobro)" quando há dois arquivos do mesmo mês e da mesma região (R1, R4; sem sufixo conta como R1);
  - mostra "estimativa × Diária: x,x% (n dias)": o painel guarda no navegador o valor que o Acomp estimou em cada dia de atualização parcial (90 dias) e compara quando a Diária chega com esses dias completos.
- Tempo de carregamento medido (máquina de teste): 1ª leitura da Diária ~8 s e do Acomp + Base de matrículas ~8 s; reabertura com cache ~1 s cada. Sem mudança necessária.

## 3.25.0 — 24/12/2026
- Atualização parcial da arrecadação pelo "Acomp. de Arrecadação": quando a Arrecadação Diária atrasa, os dias que ela ainda não tem completos vêm do Acomp (todas as situações de pagamento, Leste e Interior pela Base de matrículas; arquivos R1 e R4 do mesmo mês somados). A troca começa no 1º dia, entre os 10 anteriores ao fim da Diária, em que o Acomp passa a Diária em mais de 2% e R$ 20 mil. No teste com 01 a 22/12, o Acomp ficou 0,4% abaixo da Diária na Leste e 0,3% na Interior.
- Repasse, Desconto SAC, notas pagas, perfil de pagamento e metas continuam só da Diária; o repasse fica no último dia completo dela.
- Aviso "⚠ Atualização parcial" em chips (Acomp. dd/mm a dd/mm · Diária até dd/mm) com "▾ detalhes"; some quando entrar a Diária atualizada. Não sai na impressão. A barra de atualização também indica a parte parcial.
- O Acomp passa a ser lido ao abrir o painel (qualquer aba). Os totais diários só são guardados do mês vigente e do anterior; os meses antigos seguem no cache do navegador.
- Correção: na planilha, o Interior de dez/26 vem como "Lagos" também nas abas de fatos (ARREC, notas, perfil, vencimentos, desconto). Agora "Interior" e "Lagos" contam como Interior; "Prolagos" nunca entra.

## 3.24.3 — 24/12/2026
- Barra de atualização: exceção pontual para arquivo de correção (`CORRECOES_ARREC` em painel.js). Em 24/12 a planilha de arrecadação salva hoje com dados só até 23/12 é uma correção da base de ontem: fica "atualizar hoje" (laranja), e não verde. Vale só para esse arquivo (o painel guarda a hora em que ele foi salvo); uma versão salva depois volta a contar como atualizada. A exceção só vale nesse dia.

## 3.24.2 — 24/12/2026
- Barra de atualização: novos itens mensais "Base de matrículas" e "Carteira Executiva". A Carteira fica em dia com os arquivos do mês corrente (o mês vem do nome, ex.: "GC Privado - Jan.27.xlsx"); com 1 mês de atraso fica em atenção, mais que isso desatualizada, e avisa se faltar um dos 3 arquivos. Mesma barra e mesma ordem nos painéis Anl_Pagantes e Anl_Condominos.

## 3.24.1 — 23/12/2026
- Faturão da Pública abreviado na linha do cliente para caber numa linha: "99 - SECRETARIA DE EDUCAÇÃO SÃO GONÇALO" vira "Faturão 99 · Sec. Educação SG" (cidades com as siglas da Localidade: SG, ITA, MAR, TAN, SAQ, RJ). O nome completo continua na dica ao passar o mouse, na busca e no Excel.

## 3.24.0 — 23/12/2026
- Nova base "Carteira Executiva" (pasta `HOST_BASES\Carteira Executiva`): Judicial (matrícula e analista), GC Privado (matrícula e executivo) e Pública (ligação e faturão). O painel usa o arquivo mais recente de cada tipo e cruza pela matrícula.
- One Page: o responsável aparece na linha de baixo do nome do cliente (👤) nas listas de inadimplentes, pagantes e no Radar; sem executivo ou faturão, fica em branco. No Excel entram as colunas "Executivo de contas (GC Privado)", "Analista judicial" e "Faturão (Pública)" (no Radar, "Executivo de contas").
- Barra de pesquisa nas listas de clientes: busca por nº da ligação, nome ou executivo em todos os inadimplentes (não só no Top 30), mantendo a posição de cada cliente no ranking.

## 3.23.1 — 23/12/2026
- Menu lateral mais fino (188 px em vez de 236 px), com os nomes das abas quebrando em duas linhas: sobra mais espaço para o painel.
- Trimestres: tudo alinhado à esquerda, com o rótulo pequeno em cima e o valor embaixo; nenhum valor parte no meio nem passa da borda do card.
- Cards do topo: o valor principal se ajusta à largura do card (ex.: o repasse não vaza mais).

## 3.23.0 — 23/12/2026
- Padrão do Guia de Marca Aegea: logo Águas do Rio em vetor no topo do menu lateral (Turquesa Rio sobre o Azul Mar Sombra).
- Cabeçalho com a textura "Lençóis" do guia (embutida no CSS, vale também no HTML independente) e botões com fundo azul translúcido para manter a leitura.
- Nova skill `marca-aegea` com as regras do guia e o passo a passo para os outros painéis.

## 3.22.2 — 22/12/2026
- Radar das tratativas, Recuperados: tratativa antiga sem o débito gravado passa a mostrar um valor estimado, marcado com *. É a soma das faturas das referências analisadas pagas com crédito no mês em análise (o do filtro "Mês"). Entra na soma do resumo e no Excel, que ganhou a coluna "Origem do débito".

## 3.22.1 — 22/12/2026
- Radar das tratativas: resumo no topo com a quantidade de clientes e a soma do valor da aba aberta (Recuperados: débito na tratativa; Em andamento e Pendentes: débito vencido), com o total exato no tooltip.

## 3.22.0 — 21/12/2026
- Maiores inadimplentes: nova coluna "Méd. dias PG", a média de dias entre o vencimento da fatura (Fatura de ciclo) e o primeiro crédito daquela referência (Acomp. de Arrecadação), nos últimos 6 ciclos disponíveis. Positivo = pagou com atraso, em vermelho; zero ou negativo (pagou em dia ou antes) fica na cor normal. O tooltip mostra o detalhe de cada ciclo.
- O painel passa a ler até 6 Faturas de ciclo e 7 meses de Acomp. de Arrecadação (a primeira leitura demora mais; depois fica guardada no navegador).
- Localidade abreviada nas listas (SG, ITA, MAR, TAN, SAQ…), com o nome completo no tooltip e no Excel.
- Excel dos inadimplentes com as colunas "Méd. dias PG (+ = atraso)" e "Ciclos na média".

## 3.21.3 — 21/12/2026
- Tratativas do One Page gravadas em `HOST_BASES\Registros JSON\tratativas_clientes.json` (a pasta é criada se não existir). É o mesmo arquivo usado pelo painel de condomínios.
- O arquivo antigo, solto na raiz da HOST_BASES, continua sendo lido e é juntado ao novo, sem repetir registros, na próxima tratativa salva.

## 3.21.2 — 21/12/2026
- Mensagens de ajuda sem os nomes de pasta antigos: o painel procura as bases em qualquer subpasta da HOST_BASES, pelo nome do arquivo.
- Base de matrículas também é reconhecida em qualquer pasta com "Matrículas" no nome (além do arquivo "Base_Mat…").

## 3.21.1 — 21/12/2026
- Receita (visão mensal): valor de cada coluna do realizado e da projeção; desvio % em todos os meses realizados. Mês sem orçamento no RF mostra "0,0%*" (orçado = realizado).
- Gráficos: rótulo de valor negativo fica abaixo da ponta da barra.

## 3.21.0 — 21/12/2026
- Menu lateral no lugar das abas de cima (no PC): fixo à esquerda, em Azul Mar – Sombra, com ícones, grupos "Resultado · DRE" e "Arrecadação" e a aba ativa em pílula Azul Mar com filete turquesa.
- No celular, o menu continua como barra no topo, agora com os ícones. Não aparece na impressão nem no HTML independente da One Page.

## 3.20.3 — 16/12/2026
- HTML independente da One Page: sem a faixa de bases, sem os botões Conectar pasta, Abrir arquivo, Baixar HTML e "⬇ HTML", e sem o "Imprimir / PDF" do topo; fica só o botão "🖨 PDF" da própria aba. O painel principal não muda.

## 3.20.2 — 16/12/2026
- One Page no celular (e telas estreitas): a página mantém o mesmo formato do PC e é reduzida inteira para caber na largura da tela; para ler detalhes, basta dar zoom. Vale também para o HTML independente.

## 3.20.1 — 16/12/2026
- HTML da One Page: o arquivo baixado passa a se chamar "AAAA.MM.DD_OnePage_Arrecadação.html" (data na frente, para organizar por data).

## 3.20.0 — 16/12/2026
- One Page Arrecadação: novo botão **⬇ HTML**, que baixa um HTML independente só desta aba (sem o menu das outras abas). Funciona sem conectar a pasta: troca de diretoria, RF e mês, semanas em sanfona, Top 30 com Excel, radar e popup das tratativas com o histórico (somente leitura).
- Da DRE, esse arquivo leva só o orçamento de arrecadação das planilhas do RF, para ficar menor.
- Botão de impressão da One Page encurtado para "🖨 PDF".

## 3.19.3 — 15/12/2026
- Versão congelada em `versoes/v3.19-fechamento/`.
- Fechamento de Arrecadação: os gráficos não crescem mais ao imprimir/gerar PDF (antes invadiam a caixa "Leitura do gráfico" e ficavam assim mesmo depois de cancelar a impressão).

## 3.19.2 — 15/12/2026
- Orçamento de arrecadação: quando a planilha do RF (aba CONSOLIDAÇÃO_DRE, moeda Nominal, Original + Calibração) estiver na pasta DRE - BI, o total de cada mês vem dela, distribuído nos dias no mesmo formato da aba ARQUIVO. Vale para Arrecadação, Caixa, One Page e Fechamento.
- Corrige meses em que a aba ARQUIVO trazia um orçamento diferente do RF oficial.

## 3.19.1 — 15/12/2026
- Fechamento de Arrecadação: textos que não cabem na caixa (ex.: "Leitura do gráfico") reduzem a fonte automaticamente até caber, inclusive depois de editados.

## 3.19.0 — 15/12/2026
- Nova aba **Fechamento de Arrecadação**: os 7 slides do fechamento mensal (Panorama, Realizado vs orçamentos, Acumulado no ano, Volume operacional, Composição, Tabela mensal e Conclusão), montados a partir da aba "Analise - Diarizado" da planilha de arrecadação.
- Escolha de diretoria (Leste/Interior), mês de fechamento (só meses fechados), Eq.: Reajustes SIM/NÃO e **RF master** (RF3T25, RF1T26, RF2T26, RF3T26); os demais RFs aparecem como citação.
- Meses sem orçamento do RF master: orçado = realizado, marcado com *.
- Textos gerados por regras a partir dos números, editáveis na tela antes de exportar ("↺ Textos originais" desfaz).
- Exportação em PDF (uma página 16:9 por slide) e em PPT (.pptx com gráficos editáveis), usando a biblioteca PptxGenJS (MIT), carregada só ao gerar o PPT.

## 3.18.0 — 11/12/2026
- One Page Arrecadação: o botão "Imprimir / salvar PDF" abre uma janela para escolher Leste, Interior ou Leste e Interior (separados). Com as duas, o PDF sai com 2 páginas A4, uma por diretoria, Leste na 1ª e Interior na 2ª; os números não são somados.
- A impressão só da diretoria que está na tela continua igual à de antes; ao terminar, a tela volta para a diretoria em que estava.

## 3.17.0 — 10/12/2026
- Tratativas: cada registro exige um plano de ação (Contato, Visita, Corte, Acordo ou Previsão), escolhido junto com o texto.
- O status mostra o plano da tratativa mais recente do mês na mesma caixinha: "Previsão | Em andamento". O histórico mostra o plano de cada registro.
- Excel (Top 30/50 e radar): nova coluna "Plano de ação"; o histórico traz o plano entre colchetes.
- Impressão em A4 igual à da 3.16.0.

## 3.16.0 — 10/12/2026
- One Page Arrecadação: radar das tratativas do mês. Barra fina na linha do título "Top 5 pagantes e inadimplentes", sobre o quadro dos inadimplentes: cinza = pendentes (Top 30 sem tratativa no mês), laranja = em andamento (com tratativa no mês e ainda com débito vencido), verde = recuperados (com tratativa no mês e sem débito vencido).
- Clique na barra: popup com as abas Recuperados, Em andamento e Pendentes, e download do radar em Excel.
- Cada tratativa salva passa a guardar o débito vencido do cliente no momento do registro.
- A barra não altera a altura da página: a impressão em A4 fica igual à da 3.15.1.

## 3.15.1 — 10/12/2026
- Saldo vencido em vermelho na lista dos inadimplentes.
- Tratativas por mês: "Em andamento" só quando há tratativa registrada no mês escolhido no filtro; sem registro no mês, o cliente volta a "Pendente". O histórico continua completo, com as tratativas do mês marcadas em laranja. O Excel segue a mesma regra no status.

## 3.15.0 — 10/12/2026
- One Page Arrecadação: lista dos maiores inadimplentes ganha a coluna "Saldo vencido", lida do arquivo "Saldo de contas - Vencido DD.MM.xlsx" (HTML_ANL_PG › SDC - Att), com a quantidade de contas; multa e juros no tooltip. No Excel: saldo vencido, contas vencidas, multa e juros.
- Popup da lista mais largo (até 1600 px), sem rolagem lateral.
- Aviso de bases: "Saldo de contas" entra na checagem diária.

## 3.14.1 — 10/12/2026
- Desfeita a 3.14.0: o One Page volta a contar só os pagamentos de ligações que estão na Base_Mat, como na 3.13.3.

## 3.14.0 — 10/12/2026
- One Page Arrecadação: pagamentos do Acomp. de Arrecadação cuja ligação não está na Base_Mat passam a contar, classificados como Leste ou Interior pela cidade (só cidades com ao menos 95% das ligações numa diretoria). A nota de rodapé informa quantos pagamentos e o valor; no Top 30 aparecem com a etiqueta "fora da Base_Mat".
- Abas consolidadas (Arrecadação, Caixa, DRE) sem mudança.

## 3.13.3 — 10/12/2026
- Acomp. de Arrecadação: um mês pode vir em vários arquivos com sufixos diferentes (ex.: "26.12 - Acomp. de Arrecadação R1" e "… R4"), que são somados.
  - Os maiores pagantes de cada arquivo são juntados, somando a mesma ligação.
  - Os pagamentos de todos os arquivos contam para os inadimplentes.
  - O mês vem do prefixo do nome (26.12 = dez/2026). O mesmo nome em duas pastas conta uma vez.

## 3.13.2 — 10/12/2026
- One Page Arrecadação: corrigido o gráfico que crescia e passava por cima da página ao trocar de aba do navegador ou redimensionar a janela.
  - O redimensionamento automático do gráfico contava o zoom da tela duas vezes. Agora o tamanho é controlado pelo painel e refeito ao redimensionar, ao voltar para a aba e na impressão.

## 3.13.1 — 09/12/2026
- Excel dos inadimplentes (Top 30 e Top 50): três colunas novas no fim, lidas da pasta na hora do download.
  - Status da tratativa.
  - Data da última tratativa.
  - Todas as tratativas com data e hora, a mais nova primeiro, uma por linha na célula.

## 3.13.0 — 09/12/2026
- One Page Arrecadação: novo botão "⬇ Baixar Excel (Top 50)", em azul mais claro, ao lado do Top 30, nas listas de inadimplentes e de pagantes. Gera arquivos como "Top50_Inadimplentes_LESTE_2026-12.xlsx".
- Bases por cliente: passam a guardar os 50 maiores pagantes (versão 7; a primeira abertura relê os arquivos).

## 3.12.1 — 09/12/2026
- HTML independente: leva uma cópia das tratativas, lida da pasta na hora em que o arquivo é gerado.
  - Quem abrir o arquivo vê o status (Pendente ou Em andamento) e o histórico de cada cliente.
  - É somente leitura: não aparece campo para escrever nem botão de salvar.

## 3.12.0 — 09/12/2026
- One Page Arrecadação: tratativas dos maiores inadimplentes.
  - No Top 5, cada cliente mostra o status: Pendente (cinza, sem tratativa) ou Em andamento (laranja, com tratativa escrita).
  - Clique no cliente (ou na coluna Tratativa do Top 30) para registrar a tratativa. O histórico fica com data e hora, do mais novo para o mais antigo.
  - As tratativas são gravadas em "tratativas_clientes.json" na pasta conectada (HOST_BASES), nunca no repositório.
  - No HTML independente, ou sem a pasta conectada, não dá para registrar.

## 3.11.3 — 09/12/2026
- One Page Arrecadação: a faixa da comparação volta a citar os dias úteis comparados: "01 a 09/Dez vs 01 a 11/Nov (7 dias úteis)".

## 3.11.2 — 09/12/2026
- One Page Arrecadação: faixa da comparação com o mês escrito, ex.: "01 a 09/Dez vs 01 a 11/Nov". No mês fechado: "Outubro vs Setembro (mês fechado)".

## 3.11.1 — 09/12/2026
- One Page Arrecadação: no destaque, a Líquida (L) aparece ao lado do realizado. À direita dela ficam Repasse, Desconto SAC e Total, um embaixo do outro.
- One Page: "(meta …)" vai para a linha de baixo do "vs RF… no período".
- "Desconto" passa a se chamar "Desconto SAC" em todo o painel.
- Tabela mês a mês (Caixa): nova linha de Repasse; a arrecadação líquida também desconta o repasse.

## 3.11.0 — 09/12/2026
- Arrecadação: repasse lido da aba "Repasse" da planilha, com a mesma regra da aba do mês (ex.: "Dezembro-26").
  - Repasse do bloco (1 e 4) × MIN(1, N ÷ maior dia útil do repasse no mês) × participação do recorte na arrecadação do bloco.
  - Como na planilha, N conta os dias corridos do mês até a data de corte.
  - Conferido com a base de dez/26: Leste até 09/12 = −175.538 (planilha −175.538).
  - Planilhas antigas sem a aba Repasse continuam abrindo (o card mostra "sem repasse na base").
- Cards da aba Arrecadação, na ordem:
  1. Realizado (fundo verde-água claro): Comercial (C) em destaque e Líquida (L) embaixo.
  2. Repasse e desconto.
  3. RF com o atingimento embaixo.
  4. Faturas pagas.
  5. Economias pagantes, com clientes pagantes embaixo.
  6. Ganho real acumulado.
- Os números de todos os cards ficam alinhados à esquerda, no mesmo padrão.
- Líquida (L) = comercial − desconto − repasse (antes só tirava o desconto).
- Leitura da planilha: versão de extração 5 (a primeira abertura relê a planilha inteira).

## 3.10.5 — 09/12/2026
- One Page Arrecadação: o gráfico é desenhado com mais resolução e não fica mais borrado com o zoom da tela (também sai mais nítido no PDF).

## 3.10.4 — 09/12/2026
- O menu de abas fica visível ao rolar o painel, fixo no topo, com os filtros logo abaixo dele.

## 3.10.3 — 09/12/2026
- One Page Arrecadação: no PC, a página aparece maior na tela (140% em telas a partir de 1600 px, 120% a partir de 1300 px). O PDF continua do mesmo tamanho.
- A dica do gráfico acompanha o zoom e cai no dia certo.

## 3.10.2 — 09/12/2026
- One Page Arrecadação: o PDF cabe em uma página A4.
  - Quando o mês chega na última semana (ou está fechado), só essa semana fica com os dias abertos no PDF, e o gráfico fica mais alto.
  - No meio do mês, a semana vigente e a anterior continuam abertas; as mais antigas fecham se não couber.
  - No papel, a semana e as datas ficam na mesma linha, e a carteira fica ao lado do nome no Top 5.
  - Só reduz o tamanho se ainda não couber. A tela não muda.

## 3.10.1 — 09/12/2026
- Lista Top 30: nova coluna **Economias** (Eco_total da Base_Mat), também no Excel.
- Lista Top 30: valores abreviados em **mil / Mi** (o valor completo aparece ao passar o mouse; no Excel vai o valor
  completo) e linhas mais baixas (localidade e situação da fatura numa linha só).

## 3.10.0 — 09/12/2026
- One Page: botão **☰ Top 30** nos quadros de pagantes e inadimplentes abre uma lista detalhada (popup) com nº da
  ligação, carteira, curva, categoria, localidade e, nos inadimplentes, os meses em que pagou, as faturas de cada
  referência (valor, vencimento e situação) e o débito vencido.
- Clique no **nº da ligação** copia o número.
- Botão **⬇ Baixar Excel (Top 30)** gera um .xlsx com a lista (gerador próprio, sem biblioteca: `assets/js/xlsx-gravar.js`).

## 3.9.0 — 09/12/2026
- Avisos de atualização: entram o **Acomp. de Arrecadação** e o **Faturamento** (Faturas de ciclo), ambos diários,
  com alerta de "atualizar hoje" / "N dias úteis sem atualizar" e de arquivo com problema.
- Faixa de avisos **compacta**: uma linha com uma bolinha por base; "▾ detalhes" abre o detalhe de cada uma.
- Tooltip de cada base mostra o **nome do arquivo** lido (ou os arquivos, com a data em que foram salvos).
- No **HTML independente** os avisos de atualização não aparecem.

## 3.8.3 — 08/12/2026
- Versão congelada em `versoes/v3.8-onepage/` (One Page Arrecadação com Top 5 pagantes e inadimplentes).
- Fatura de ciclo: linhas com ";" dentro do endereço (arquivo sem aspas) eram descartadas porque as colunas
  saíam do lugar; agora são realinhadas e entram na conta dos inadimplentes.

## 3.8.2 — 08/12/2026
- One Page, Top 5 inadimplentes = **débito vencido em aberto hoje**: fatura das referências M-1 e M vencida até ontem
  e sem pagamento daquela referência em nenhum Acomp. de Arrecadação lido (crédito em qualquer mês até hoje).
  Nos meses anteriores, quem pagou depois sai da lista.

## 3.8.1 — 08/12/2026
- One Page, regra do Top 5 inadimplentes ajustada: faturas das referências M-1 e M **vencidas até ontem** (qualquer
  data de vencimento) e **sem pagamento daquela referência** com crédito em M-1 ou M. A conta é por fatura: o cliente
  que pagou outra referência continua na lista pelo valor da fatura em aberto.

## 3.8.0 — 08/12/2026
- One Page, **nova regra do Top 5 inadimplentes**: faturas das referências M-1 e M vencidas até ontem, de clientes
  **sem nenhuma arrecadação quitada** (Data Crédito) em M-1 nem em M no "Acomp. de Arrecadação". Antes bastava a
  fatura daquela referência não estar paga. Se faltar o Acomp. de Arrecadação de um dos meses, aparece um aviso.
- Nomes com acento "duplo" vindos do sistema (ex.: "ANTÃ”NIO") são corrigidos na tela ("ANTÔNIO").

## 3.7.2 — 08/12/2026
- Mês corrente **travado em hoje**: créditos com data futura na planilha (ex.: 09/12 vista em 08/12) ficam de fora
  em todas as abas de arrecadação (Arrecadação, Caixa e One Page). No HTML independente vale o dia em que foi gerado.

## 3.7.1 — 08/12/2026
- One Page: as Faturas de ciclo no formato novo (sem a linha "sep=;", sem aspas, referência "set/26" e vencimento
  "dd/mm/aaaa") passam a ser lidas; o BOM no início do arquivo não atrapalha mais o nome da primeira coluna.
- One Page: um arquivo com problema não derruba mais a leitura das bases por cliente: ele é ignorado e o nome
  dele aparece no quadro com o motivo (ex.: "sem a coluna Data de Vencimento").

## 3.7.0 — 08/12/2026
- Aba "OnePage" passa a se chamar **One Page Arrecadação**; a aba **Drivers comerciais** saiu do painel.
- One Page: tipografia do guia Águas do Rio: Arial (negrito em títulos e subtítulos), destaque do título em
  Georgia itálico ("Leste: *Arrecadação diária* – 08/12/26") e sem textos em maiúsculas (só siglas).
- One Page: valor realizado da arrecadação em negrito.

## 3.6.2 — 08/12/2026
- OnePage: título do mês em andamento passa a ser "ARRECADAÇÃO DIÁRIA" (o mês fechado continua "FECHAMENTO DO MÊS").

## 3.6.1 — 08/12/2026
- OnePage: o RF mais recente (ex.: **RF3T26**) é o padrão e o primeiro card; cards e botões do mais novo para o mais antigo.
- OnePage: fonte trocada (Segoe UI, sem serifa e sem itálico no título).
- OnePage: semanas em **sanfona** (clique abre/fecha os dias); a semana vigente e a anterior começam abertas.
- OnePage: números do gráfico maiores; nos meses com muitos dias os deltas alternam em duas linhas para não se sobrepor.

## 3.6.0 — 08/12/2026
- Nova aba **OnePage** (relatório de uma página, A4 retrato para imprimir/PDF), por superintendência e mês:
  realizado vs RF, barras de parcial e meta, cartões dos RFs, tabela semanal/diária, gráfico diário com deltas
  e comparação com o mês anterior no mesmo número de dias úteis (arrecadação, pagantes, faturas, economias).
- **Top 5 pagantes**: soma do valor autenticado dos pagamentos quitados com crédito no mês ("Acomp. de Arrecadação").
- **Top 5 inadimplentes**: carteiras 1. Empresarial, 3. Público, 5. MCMV e 7. Privado (Base_Mat), faturas das
  referências M e M-1 ("Fatura de ciclo MM-AAAA") vencidas até ontem e sem pagamento.
- Bases por cliente lidas da pasta `HOST_BASES\HTML_ANL_PG`, com cache no navegador. Em teste com os dados oficiais.

## 3.5.1 — 08/12/2026
- Projeção da Receita em **Turquesa Rio** (#17E3CB) no lugar do laranja, que lembrava resultado negativo.

## 3.5.0 — 08/12/2026
- Aba Receita: **projeção até dezembro em laranja** (barras no mensal, linha tracejada no acumulado, com o valor final).
  Média dos 3 últimos meses realizados, sem os meses de evento que afetam a série (ex.: set/2026 na receita líquida).
  Só aparece quando o mês escolhido é o último da base.

## 3.4.0 — 08/12/2026
- Aba Receita: botão **Mensal | Acumulado** no gráfico. No acumulado: barras cinza = RF acumulado, linha azul = realizado
  acumulado com o valor em cada mês, e ▲▼ com a diferença em R$ Mi (mesmo formato do gráfico acumulado da Arrecadação).
  Vale para receita líquida e bruta.

## 3.3.1 — 08/12/2026
- Aba Receita: botão **Líquida | Bruta** no gráfico mensal (a escolha fica salva).

## 3.3.0 — 08/12/2026
- Aba **Receita** (mesma base da DRE): cards do acumulado (bruto, líquido, direto, indireto) com desvio contra o RF;
  receita líquida mês a mês (orçado × realizado, desvio % do mês acima das barras); leitura executiva montada com os
  números da base (água e esgoto abertos em economias, volume e tarifa; indireto; cancelamentos; pior mês);
  eventos relevantes; composição do desvio líquido (direto + indireto + cancelamentos).
- Check de bases: arquivo não carregado aparece como "Não carregada" no título.
- Percentuais muito próximos de zero aparecem como 0,0% (sem "-0,0%" em vermelho).

## 3.2.0 — 08/12/2026
- Check de bases no topo: **um item por arquivo** (Arrecadação, DRE Leste, DRE Interior, Orçamento RF), com a regra de cada um:
  - Arrecadação: **diária**. Salva no dia útil de hoje = em dia; 1 dia útil de atraso = "atualizar hoje" (amarelo); 2 ou mais = vermelho.
    Checagens internas da planilha (notas, perfil, vencimentos, descontos, orçamento, calendário) só aparecem se faltar algo.
  - DRE do BI: **mensal**. Espera o mês anterior fechado; amarelo se faltar o último mês, vermelho se faltar mais.
  - Planilha RF: **trimestral**, só informa o período orçado.
- Dias úteis contados pelo calendário D.U. da planilha (que numera pela data de crédito, D+1), com seg a sex como reserva.

## 3.1.1 — 08/12/2026
- Nota de rodapé nas abas DRE e DRE mês a mês (Cancelamentos e Faturamento Líquido): cancelamento em massa de set/2026,
  não previsto no orçamento, com o valor de cada superintendência. Novos eventos entram na lista `EVENTOS` de `assets/js/dre.js`.

## 3.1.0 — 08/12/2026
- DRE lê o orçamento da planilha **RF3T26** (`DRE - BI/i. RF3T26 AdR - RECEITA_*.xlsx`): aba CONSOLIDAÇÃO_DRE,
  **moeda Nominal**, superintendência Leste/Interior; orça de out/2026 a dez/2031. O RF3T26 aparece nos botões de RF.
- Regra: **sem orçado no RF, o realizado vale como meta** (marcado com *, desvio zero), no mês e no acumulado.
- Faixa do topo mostra o período do RF lido da planilha.

## 3.0.0 — 08/12/2026
- Abas **DRE** e **DRE mês a mês** a partir dos CSVs do BI (`DRE - BI/DRE_LESTE_MM.AA.csv` e `DRE_INTERIOR_MM.AA.csv`).
- DRE: botões de mês; mês à esquerda e acumulado à direita; LESTE/INTERIOR e RF.
- DRE mês a mês: botões de indicador e de "até o mês", com desvio e barra de atingimento.
- Volume médio e tarifa média recalculados dos componentes; desvio % com o sinal do desvio em R$ (favorável = positivo).
- HTML independente leva também a DRE; faixa do topo mostra até quando vai a DRE.
- Versão congelada: `versoes/v3.0-dre`.

## 2.3.0 — 07/12/2026
- Cards do topo: 5 em vez de 7. RF + Atingimento e Clientes + Economias pagantes juntos, lado a lado.

## 2.2.0 — 07/12/2026
- Card "Realizado no mês": delta comercial (C) e líquido (L) lado a lado contra o RF.

## 2.1.0 — 07/12/2026
- Card "Realizado no mês": arrecadação líquida e desconto aplicado logo abaixo do valor.

## 2.0.0 — 07/12/2026
- Abas do relatório: DRE, DRE mês a mês, Receita e Drivers comerciais (aguardando o relatório de DRE/faturamento), **Caixa** e **Arrecadação**.
- Nova aba **Caixa | Arrecadação**: mês e acumulado, realizado × RF, desvio R$ e %, troca LESTE/INTERIOR e RF.
- Histórico diário do HTML independente na pasta `Historico_painel`.
- Versão congelada: `versoes/v2.0-caixa`.

## 1.x — até 07/12/2026
- Dashboard de Arrecadação (replica a aba "Analise - Diarizado"), Eq.: Reajustes SIM/NÃO, semanas com detalhe diário,
  tabela comparativa sem rolagem, negativos em vermelho, delta realizado × orçado em todos os meses,
  faixa de conferência das bases, HTML independente com a seleção da tela, orçamento do Interior ("LAGOS" = INTERIOR).
- Versão congelada: `versoes/v1-arrecadacao`.
