# OCC Data Extract

Aplicação web para extrair tabelas de documentos contratuais da Unimed em PDF e gerar arquivos CSV.

## Funcionalidades

- Interface React/Vite para envio de PDFs.
- API Azure Functions em Node.js 22, localizada em `api/`.
- Extração da tabela de procedimentos médicos, incluindo `Tipo Local PS`, rede, validade, `Vlr. CO` e `Vlr. HM`.
- Leitura orientada por coordenadas do PDF para preservar a associação entre códigos e valores em páginas tabulares.
- Extração da tabela de remuneração de gabaritos.

## Requisitos

- Node.js 22 ou superior.
- Azure Functions Core Tools v4 para executar a API localmente.

## Execução local

Em dois terminais, ambos na raiz do projeto:

```powershell
# Terminal 1: API
npm run api:install
npm run api:start
```

```powershell
# Terminal 2: frontend
npm install
npm run dev
```

Abra o endereço indicado pelo Vite, geralmente `http://localhost:5173`. Durante o desenvolvimento, o Vite encaminha chamadas `/api` para `http://localhost:7071`.

## Endpoint

`POST /api/ProcessFile`

```json
{
  "fileBase64": "<conteúdo do PDF em Base64>",
  "type": "medical-procedures"
}
```

Tipos aceitos:

- `medical-procedures`
- `remuneration`

A resposta bem-sucedida é um arquivo CSV UTF-8.

## Publicação no Azure Static Web Apps

O workflow [azure-static-web-apps-purple-pond-08837380f.yml](.github/workflows/azure-static-web-apps-purple-pond-08837380f.yml) publica o frontend gerado em `dist` e a API em `api`.

No GitHub, configure o secret `AZURE_STATIC_WEB_APPS_API_TOKEN` com o token do recurso Azure Static Web Apps. A configuração de runtime (`node:22`) fica em `public/staticwebapp.config.json`, que o Vite copia para o diretório de publicação.
