---
name: registro-json
description: Cria em um site ou painel HTML estático (GitHub Pages, sem servidor) o registro de informações por item gravado num arquivo JSON na pasta compartilhada (OneDrive/SharePoint), no mesmo modelo das tratativas do painel DRE_ARREC. Cada item (cliente, ligação, contrato, OS, imóvel) ganha um chip de status, um popup com botões de categoria (ex.: plano de ação), campo de texto, botão Salvar e histórico com data e hora; várias pessoas gravam no mesmo arquivo sem apagar o que a outra salvou. Use quando pedirem "tratativas", "registro de acompanhamento", "anotações por cliente", "histórico de ações", "salvar comentários na pasta", "log de ocorrências", "plano de ação por item" ou para replicar as tratativas do One Page em outro trabalho.
---

# Registro de informações em JSON na pasta conectada

Modelo das tratativas do painel DRE_ARREC (One Page e aba Forecast): o site lê e grava um JSON dentro da pasta que o usuário
conectou (File System Access API). Não há servidor nem banco: o arquivo fica no OneDrive/SharePoint e quem conecta a mesma
pasta vê os mesmos registros.

Arquivos desta skill:
- `registro-json.js`: o módulo pronto (`criaRegistro`). Copie para o projeto em vez de reescrever.
- `registro-json.css`: popup e chip no padrão Águas do Rio (skill `cores-aguas`).
- `exemplo.html`: uso completo com uma lista de 2 clientes.
- Depende de `pasta-conectada.js` da skill `conectar-pasta` (`lerJson` e `atualizarJson`).

## Formato do arquivo

```json
{
  "100651256": {
    "nome": "NOME DO CLIENTE",
    "grupo": "LESTE",
    "hist": [
      { "em": "2026-12-16T14:32:05.120Z", "cat": "Acordo", "txt": "Entrei em contato com ...", "valor": 272500 }
    ]
  }
}
```

- A chave é o identificador do item, sempre em texto (ligação, matrícula, contrato, OS...).
- `nome` e `grupo` são gravados no primeiro registro, para o item aparecer mesmo quando sair da lista (ex.: um cliente que pagou e
  virou "Recuperado").
- `hist` só cresce: não se edita nem se apaga registro. `em` (data e hora ISO, UTC) é a identidade de cada registro e serve
  para juntar arquivos sem duplicar.
- `cat` é a categoria escolhida nos botões (no DRE_ARREC, o campo se chama `plano`). `valor` é um número opcional gravado no
  momento do registro (no DRE_ARREC, `deb`, o débito vencido), que permite medir depois quanto foi recuperado.
- O arquivo fica numa subpasta própria, `Registros JSON/` na pasta conectada, e é criado sozinho na primeira gravação.

## Passo a passo

1. Copie `pasta-conectada.js` (skill `conectar-pasta`), `registro-json.js` e `registro-json.css` para o projeto e carregue os
   dois scripts nessa ordem antes do código da página.
2. Crie o registro:
   ```js
   const reg = criaRegistro({
     pasta: () => pasta,                               // instância de criaPastaConectada
     arquivo: "Registros JSON/tratativas_x.json",      // um arquivo por tipo de registro
     categorias: ["Contato", "Visita", "Corte", "Acordo", "Previsão"], // [] = sem botões
     rotuloCategoria: "Plano de ação",
   });
   ```
3. Depois de conectar a pasta: `await reg.carregar()` e redesenhe a lista.
4. Na linha de cada item: `reg.chip(id, mes)` mostra "Pendente" (cinza) ou "Em andamento" (laranja, com a categoria do último
   registro do mês).
5. No clique: `reg.abrir(dialogEl, { id, titulo, subtitulo, grupo, valor }, mes, redesenhar)`. O `<dialog>` usa a classe
   `rj-dlg`. O `subtitulo` aceita HTML (ex.: `Ligação <b>…</b> · carteira · débito vencido <b>R$ …</b>`).
6. No Excel da lista: `reg.colunasExcel(id, mes)` devolve `[status, categoria, data do último, histórico completo]`.

## Regras que vieram do uso real

- **Status por mês.** "Em andamento" só conta registros do mês em análise (o filtro de mês do painel, não o mês de hoje). No mês
  seguinte o item volta a "Pendente", e o histórico mostra os registros do mês em laranja. Assim a equipe precisa tratar de novo
  todo mês.
- **Gravação segura entre pessoas.** `atualizarJson` lê o arquivo na hora, acrescenta só o registro novo e grava, com fila na
  aba e trava entre abas (Web Locks). Nunca grave o objeto que estava na memória por cima do arquivo: apagaria o que outra
  pessoa salvou nesse meio tempo.
- **JSON corrompido não é sobrescrito.** Se o arquivo não for JSON válido, nada é gravado e aparece um aviso.
- **Exigir categoria e texto.** O Salvar avisa "Escolha uma opção em \"Plano de ação\"…" ou "Escreva o registro…" e mantém o que já foi
  digitado.
- **Mudança de lugar do arquivo.** Passe os caminhos antigos em `antigos: ["tratativas_clientes.json"]`: eles são lidos,
  juntados sem duplicar (por `em`) e passam para o arquivo novo na próxima gravação. Avise o usuário para apagar o antigo só
  depois.
- **Sem pasta, só leitura.** Sem pasta conectada o botão Salvar fica desligado, com o aviso "Conecte a pasta para registrar.".
- **HTML independente (skill `html-independente`).** Embuta `reg.exportar()` no arquivo gerado e passe
  `embutido: () => window.__BASE_EMBUTIDA && window.__BASE_EMBUTIDA.trat`. O popup mostra "🔒 Somente leitura", sem campo de
  texto.
- **Repositório público.** O JSON tem dados de clientes: nunca vai para o Git (coloque `Registros JSON/` e `*.json` de
  registros no `.gitignore`) e nunca escreva o caminho completo do OneDrive no código.

## Adaptar a outro trabalho

Troque só os parâmetros: `arquivo`, `categorias`, `rotuloCategoria`, `placeholder`, `rotuloValor` e `formataValor` (ou não
passe `valor` se não houver número a guardar). Exemplos:
- Ordens de serviço: id = número da OS, categorias "Vistoria", "Execução", "Pendência", "Concluída".
- Fiscalização/fraude: id = matrícula, categorias "Notificado", "Autuado", "Regularizado".
- Grandes clientes: id = CNPJ, categorias "Reunião", "Proposta", "Contrato".

## Conferência antes de entregar

- Gravar dois registros em duas abas abertas ao mesmo tempo: os dois ficam no arquivo.
- Fechar e reabrir a página: o chip e o histórico voltam iguais.
- Mudar o mês em análise: o status muda, o histórico continua completo.
- Abrir sem pasta: Salvar desligado e sem erro no console.
