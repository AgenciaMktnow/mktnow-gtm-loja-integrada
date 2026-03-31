# mktnow-gtm-loja-integrada

Assets de tracking e suporte a GTM para lojas Loja Integrada.

## Objetivo

Este repositório publica arquivos estáticos versionados para serem carregados nas lojas via `script src`, sem depender do app principal.

## Estrutura

- `clients/<slug>/`
  - documentação do cliente
  - snippets de publicação
- `public/clients/<slug>/`
  - assets públicos servidos em produção

## Cliente atual

- `marmitaria-fit-food`

## URLs públicas esperadas

- `/clients/marmitaria-fit-food/marmitaria-tracking.js`
- `/clients/marmitaria-fit-food/loader.html`
- `/clients/marmitaria-fit-food/manifest.json`

## Rodar localmente

```bash
npm install
npm start
```

Servidor local:

- `http://localhost:8080`

## Deploy no Cloud Run

```bash
gcloud builds submit --config cloudbuild.yaml \
  --substitutions _SERVICE=mktnow-gtm-loja-integrada,_REGION=southamerica-east1
```

## Loader sugerido na Loja Integrada

```html
<script>
window.__MKTNOW_LI_CONFIG__ = window.__MKTNOW_LI_CONFIG__ || {
  groupToDefaultSku: {}
};
</script>
<script src="https://SEU-DOMINIO/clients/marmitaria-fit-food/marmitaria-tracking.js?v=20260331" defer></script>
```
