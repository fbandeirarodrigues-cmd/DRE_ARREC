# DRE_ARREC
PAINEL DE ACOMPANHAMENTO DA ARRECADAÇÃO, VINDA DO SCAE E DRE VINDO DO POWERBI

## Dados
As bases **não ficam neste repositório**. O painel lê os arquivos direto da pasta `HOST_BASES` (OneDrive/SharePoint)
pelo botão "📁 Conectar pasta", no navegador, sem enviar nada para servidor. O `.gitignore` bloqueia planilhas e CSVs.

## Skills do projeto (`.claude/skills/`)
- `cores-aguas`: paleta institucional Aegea / Águas do Rio (Azul Mar, Turquesa Rio, secundárias e neutras).
- `conectar-pasta`: módulo `pasta-conectada.js` para ler e gravar na pasta conectada.
