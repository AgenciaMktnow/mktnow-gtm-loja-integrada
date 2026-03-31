# Marmitaria Fit Food

Cliente Loja Integrada com script dedicado para expor contexto canônico de ecommerce e user data ao `dataLayer`, antes da etapa de tracking no GTM.

## Público

- `public/clients/marmitaria-fit-food/marmitaria-tracking.js`

## Observações

- `view_item_list` e `select_item` ainda dependem de `groupToDefaultSku` se a listagem continuar expondo apenas SKU pai.
- `PDP` e `carrinho` já têm contexto bom no HTML/JS da loja.
