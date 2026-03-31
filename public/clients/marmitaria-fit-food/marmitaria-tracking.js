(function (window, document) {
  'use strict';

  if (window.__MKTNOW_LI__ && window.__MKTNOW_LI__.booted) {
    return;
  }

  var VERSION = '2026-03-31.1';
  var CONFIG = window.__MKTNOW_LI_CONFIG__ || {};
  var STORAGE_SKU_CONTEXT = 'MKTNOW_LI_SKU_CONTEXT_V1';
  var STORAGE_GROUP_DEFAULT = 'MKTNOW_LI_GROUP_DEFAULT_V1';
  var MAX_EVENT_HISTORY = 50;

  function safeJsonParse(value, fallback) {
    try {
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function readStorage(key, fallback) {
    try {
      return safeJsonParse(window.localStorage.getItem(key), fallback);
    } catch (error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      return;
    }
  }

  function normalizeText(value) {
    return value == null ? '' : String(value).replace(/\s+/g, ' ').trim();
  }

  function normalizeBrand(value) {
    var brand = normalizeText(value);
    return brand.toLowerCase() === 'none' ? '' : brand;
  }

  function normalizeEmail(value) {
    return normalizeText(value).toLowerCase();
  }

  function normalizePhone(value) {
    var digits = normalizeText(value).replace(/\D/g, '');
    if (!digits) {
      return '';
    }
    if (digits.length === 10 || digits.length === 11) {
      return '55' + digits;
    }
    return digits;
  }

  function normalizePrice(value) {
    if (value == null) {
      return 0;
    }
    var text = String(value).replace(/[^\d,.-]/g, '');
    if (!text) {
      return 0;
    }
    if (text.indexOf(',') > -1 && text.indexOf('.') > -1) {
      text = text.replace(/\./g, '').replace(',', '.');
    } else if (text.indexOf(',') > -1) {
      text = text.replace(',', '.');
    }
    var parsed = parseFloat(text);
    return isNaN(parsed) ? 0 : parseFloat(parsed.toFixed(2));
  }

  function getCookie(name) {
    var escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var match = document.cookie.match(new RegExp('(?:^|; )' + escaped + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  }

  function getBodyClassList() {
    return document.body ? Array.prototype.slice.call(document.body.classList) : [];
  }

  function hasBodyClass(name) {
    return document.body && document.body.classList.contains(name);
  }

  function getPageType() {
    if (hasBodyClass('pagina-produto')) {
      return 'product';
    }
    if (hasBodyClass('pagina-categoria')) {
      return 'category';
    }
    if (hasBodyClass('pagina-carrinho')) {
      return 'cart';
    }
    if (hasBodyClass('pagina-finalizacao')) {
      return 'checkout';
    }
    if (hasBodyClass('pagina-inicial')) {
      return 'home';
    }
    if (/\/buscar/.test(window.location.pathname)) {
      return 'search';
    }
    return 'other';
  }

  function getCategoryIdsFromClassName(className) {
    var ids = [];
    String(className || '')
      .split(/\s+/)
      .forEach(function (token) {
        var match = token.match(/^prod-cat-(\d+)$/);
        if (match) {
          ids.push(match[1]);
        }
      });
    return ids;
  }

  function textFrom(root, selectors) {
    var index;
    var node;
    for (index = 0; index < selectors.length; index += 1) {
      node = root.querySelector(selectors[index]);
      if (node && normalizeText(node.textContent)) {
        return normalizeText(node.textContent);
      }
    }
    return '';
  }

  function attrFrom(root, selectors, attr) {
    var index;
    var node;
    for (index = 0; index < selectors.length; index += 1) {
      node = root.querySelector(selectors[index]);
      if (!node) {
        continue;
      }
      var value = node.getAttribute(attr);
      if (normalizeText(value)) {
        return normalizeText(value);
      }
    }
    return '';
  }

  function firstTruthy(values) {
    var index;
    for (index = 0; index < values.length; index += 1) {
      if (normalizeText(values[index])) {
        return normalizeText(values[index]);
      }
    }
    return '';
  }

  function getQueryParam(name) {
    try {
      return new URL(window.location.href).searchParams.get(name) || '';
    } catch (error) {
      return '';
    }
  }

  function clone(obj) {
    return safeJsonParse(JSON.stringify(obj), null);
  }

  var skuContextCache = readStorage(STORAGE_SKU_CONTEXT, {});
  var groupDefaultCache = readStorage(STORAGE_GROUP_DEFAULT, {});
  var lastSignatures = {};

  function saveSkuContext(entry) {
    if (!entry || !entry.item_id) {
      return;
    }
    skuContextCache[entry.item_id] = {
      item_group_id: normalizeText(entry.item_group_id),
      item_name: normalizeText(entry.item_name),
      item_category: normalizeText(entry.item_category),
      item_brand: normalizeBrand(entry.item_brand),
      item_variant: normalizeText(entry.item_variant)
    };
    writeStorage(STORAGE_SKU_CONTEXT, skuContextCache);
  }

  function saveGroupDefault(groupId, sku) {
    var normalizedGroup = normalizeText(groupId);
    var normalizedSku = normalizeText(sku);
    if (!normalizedGroup || !normalizedSku) {
      return;
    }
    groupDefaultCache[normalizedGroup] = normalizedSku;
    writeStorage(STORAGE_GROUP_DEFAULT, groupDefaultCache);
  }

  function resolveDefaultSku(groupId) {
    var normalizedGroup = normalizeText(groupId);
    if (!normalizedGroup) {
      return '';
    }
    return normalizeText(
      (CONFIG.groupToDefaultSku && CONFIG.groupToDefaultSku[normalizedGroup]) ||
      groupDefaultCache[normalizedGroup]
    );
  }

  function getUserContext() {
    var userDataCookie = safeJsonParse(getCookie('LI-UserData'), {});
    var city = firstTruthy([
      getCookie('cidade'),
      getCookie('city')
    ]);
    var region = firstTruthy([
      getCookie('estado'),
      getCookie('state'),
      getCookie('uf')
    ]);
    var postalCode = firstTruthy([
      getCookie('cep'),
      getCookie('postal_code')
    ]).replace(/\D/g, '');

    return {
      email: normalizeEmail(getCookie('user_email')),
      phone_number: normalizePhone(getCookie('phone') || getCookie('telefone') || getCookie('celular')),
      first_name: normalizeText(userDataCookie.first_name || getCookie('first_name')).toLowerCase(),
      last_name: normalizeText(userDataCookie.last_name || getCookie('last_name')).toLowerCase(),
      city: city.toLowerCase(),
      region: region.toLowerCase(),
      postal_code: postalCode,
      user_id: normalizeText(userDataCookie.id),
      logged: Boolean(userDataCookie.logged),
      click_ids: {
        fbp: getCookie('_fbp'),
        fbc: getCookie('_fbc'),
        gclid: getQueryParam('gclid') || sessionStorage.getItem('gclid') || ''
      }
    };
  }

  function getPageContext() {
    var breadcrumbs = Array.prototype.slice.call(document.querySelectorAll('.breadcrumbs a, .breadcrumb a'))
      .map(function (node) {
        return normalizeText(node.textContent);
      })
      .filter(Boolean);

    return {
      page_type: getPageType(),
      url: window.location.href,
      path: window.location.pathname,
      title: document.title,
      search: window.location.search,
      body_classes: getBodyClassList(),
      breadcrumbs: breadcrumbs,
      search_term: getQueryParam('q')
    };
  }

  function emit(eventName, payload, dedupeKey) {
    var body = {
      event: eventName,
      mktnow_li: clone(payload)
    };
    var signature = JSON.stringify(body);
    if (dedupeKey && lastSignatures[dedupeKey] === signature) {
      return;
    }
    if (dedupeKey) {
      lastSignatures[dedupeKey] = signature;
    }
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(body);
    api.events.push({
      name: eventName,
      payload: body.mktnow_li,
      ts: Date.now()
    });
    if (api.events.length > MAX_EVENT_HISTORY) {
      api.events = api.events.slice(api.events.length - MAX_EVENT_HISTORY);
    }
  }

  function getListContextLabel() {
    if (getPageType() === 'search') {
      return normalizeText(getQueryParam('q')) || 'search';
    }
    return firstTruthy([
      textFrom(document, ['.titulo-categoria', 'h1.titulo', 'h1']),
      document.title
    ]);
  }

  function collectListingItems() {
    return Array.prototype.slice.call(document.querySelectorAll('.listagem-item')).map(function (card) {
      var groupId = textFrom(card, ['.produto-sku']) || normalizeText(card.getAttribute('data-code'));
      var resolvedSku = resolveDefaultSku(groupId);
      var url = attrFrom(card, ['.produto-sobrepor', '.nome-produto', '.botao-comprar', '.tag-comprar'], 'href');
      return {
        item_id: resolvedSku || '',
        default_item_id: resolvedSku || '',
        item_group_id: groupId,
        item_name: textFrom(card, ['.nome-produto']),
        item_category_ids: getCategoryIdsFromClassName(card.className),
        item_brand: 'Marmitaria Fit Food',
        item_variant: '',
        price: normalizePrice(textFrom(card, ['.preco-a-partir .preco-venda', '.preco-venda', '.preco-promocional'])),
        currency: 'BRL',
        item_url: url,
        li_product_id: normalizeText(card.getAttribute('data-id'))
      };
    }).filter(function (item) {
      return item.item_group_id && item.item_name;
    });
  }

  function handleListingPage() {
    var items = collectListingItems();
    emit('mktnow_li_view_item_list_context', {
      version: VERSION,
      page: getPageContext(),
      list: {
        list_name: getListContextLabel(),
        items: items
      }
    }, 'view_item_list:' + window.location.href);

    document.addEventListener('click', function (event) {
      var anchor = event.target.closest('.listagem-item a, .listagem-item button');
      if (!anchor) {
        return;
      }
      var card = anchor.closest('.listagem-item');
      if (!card) {
        return;
      }
      var item = collectListingItems().find(function (entry) {
        return entry.li_product_id === normalizeText(card.getAttribute('data-id'));
      });
      if (!item) {
        return;
      }
      emit('mktnow_li_select_item_context', {
        version: VERSION,
        page: getPageContext(),
        item: item,
        click_target: normalizeText(anchor.className || anchor.textContent)
      });
    }, true);
  }

  function getGroupSkuFromProductPage() {
    var parentBlock = document.querySelector('.pagina-produto .acoes-produto[data-variacao-id=""]');
    if (!parentBlock) {
      return textFrom(document, ['.pagina-produto [itemprop="sku"]']);
    }
    var classes = parentBlock.className.split(/\s+/);
    var skuClass = classes.find(function (name) {
      return /^SKU-/.test(name);
    });
    return normalizeText((skuClass || '').replace(/^SKU-/, ''));
  }

  function getProductCategory() {
    var crumbs = Array.prototype.slice.call(document.querySelectorAll('.breadcrumbs a, .breadcrumb a'))
      .map(function (node) {
        return normalizeText(node.textContent);
      })
      .filter(Boolean);
    return crumbs.length >= 2 ? crumbs[crumbs.length - 2] : '';
  }

  function collectProductVariants() {
    var groupSku = getGroupSkuFromProductPage();
    var productName = firstTruthy([
      textFrom(document, ['h1.titulo', 'h1.nome-produto', '.produto .nome-produto']),
      document.title.replace(/\s*-\s*Marmitaria Fit Food\s*$/, '')
    ]);
    var brand = normalizeBrand(firstTruthy([
      textFrom(document, ['[itemprop="brand"]', '.marca-produto']),
      'Marmitaria Fit Food'
    ]));
    var category = getProductCategory();

    return Array.prototype.slice.call(document.querySelectorAll('.pagina-produto .acoes-produto[data-variacao-id]')).map(function (block) {
      var variationId = normalizeText(block.getAttribute('data-variacao-id'));
      var productId = normalizeText(block.getAttribute('data-produto-id'));
      var sku = firstTruthy([
        attrFrom(block, ['meta[itemprop="sku"]'], 'content'),
        (block.className.match(/SKU-([^\s]+)/) || [])[1]
      ]);
      var option = document.querySelector('.pagina-produto .atributo-item[data-variacao-id="' + variationId + '"]');
      var variantName = option ? normalizeText(option.getAttribute('data-variacao-nome') || option.textContent) : '';
      var addUrl = attrFrom(block, ['a.botao-comprar[href*="/carrinho/produto/"]'], 'href');
      var price = normalizePrice(textFrom(block, ['.preco-venda', '.preco-promocional', '.preco-a-partir .preco-venda']));
      var variant = {
        item_id: sku,
        item_group_id: groupSku,
        item_name: productName,
        item_category: category,
        item_brand: brand,
        item_variant: variantName,
        li_product_id: productId,
        li_variation_id: variationId,
        add_url: addUrl,
        price: price,
        currency: 'BRL'
      };
      saveSkuContext(variant);
      saveGroupDefault(groupSku, sku);
      return variant;
    }).filter(function (item) {
      return item.item_id;
    });
  }

  function getSelectedVariationId() {
    var active = document.querySelector('.pagina-produto .atributos li.active .atributo-item, .pagina-produto .atributo-item.active');
    if (active) {
      return normalizeText(active.getAttribute('data-variacao-id'));
    }
    var firstOption = document.querySelector('.pagina-produto .atributo-item[data-variacao-id]');
    return firstOption ? normalizeText(firstOption.getAttribute('data-variacao-id')) : '';
  }

  function getSelectedProductState() {
    var variants = collectProductVariants();
    var selectedVariationId = getSelectedVariationId();
    var selected = variants.find(function (item) {
      return item.li_variation_id === selectedVariationId;
    }) || variants[0] || null;
    var quantity = parseInt(firstTruthy([
      attrFrom(document, ['input.qtde-carrinho', 'input[name="quantidade"]', 'input[name="qtde-carrinho"]'], 'value'),
      '1'
    ]), 10) || 1;
    var groupSku = getGroupSkuFromProductPage();

    return {
      page: getPageContext(),
      product: {
        item_group_id: groupSku,
        default_item_id: variants[0] ? variants[0].item_id : '',
        selected_item_id: selected ? selected.item_id : '',
        item_name: selected ? selected.item_name : '',
        item_category: selected ? selected.item_category : '',
        item_brand: selected ? selected.item_brand : '',
        item_variant: selected ? selected.item_variant : '',
        price: selected ? selected.price : normalizePrice(window.produto_preco),
        quantity: quantity,
        li_product_id: selected ? selected.li_product_id : '',
        li_variation_id: selected ? selected.li_variation_id : '',
        variants: variants
      }
    };
  }

  function emitProductState(eventName, dedupeKey) {
    var state = getSelectedProductState();
    emit(eventName, {
      version: VERSION,
      page: state.page,
      product: state.product
    }, dedupeKey);
  }

  function handleProductPage() {
    emitProductState('mktnow_li_pdp_context', 'pdp:' + window.location.href);

    document.addEventListener('click', function (event) {
      var option = event.target.closest('.pagina-produto .atributo-item[data-variacao-id]');
      if (!option) {
        return;
      }
      window.setTimeout(function () {
        emitProductState('mktnow_li_variant_changed', 'variant:' + option.getAttribute('data-variacao-id'));
      }, 50);
    }, true);

    document.addEventListener('click', function (event) {
      var button = event.target.closest('.pagina-produto .acoes-produto a.botao-comprar, .pagina-produto a.botao-comprar[href*="/carrinho/produto/"]');
      if (!button) {
        return;
      }
      var state = getSelectedProductState();
      emit('mktnow_li_add_to_cart_intent', {
        version: VERSION,
        page: state.page,
        product: state.product,
        click_url: normalizeText(button.getAttribute('href'))
      });
    }, true);
  }

  function getCartObject() {
    if (window.cart && Array.isArray(window.cart.items)) {
      return window.cart;
    }
    return null;
  }

  function enrichCartItem(item, cartCurrency) {
    var sku = normalizeText(item.item_sku);
    var cached = skuContextCache[sku] || {};
    return {
      item_id: sku,
      item_group_id: normalizeText(cached.item_group_id),
      item_name: normalizeText(item.item_name || cached.item_name),
      item_category: normalizeText(cached.item_category),
      item_brand: normalizeBrand(cached.item_brand || 'Marmitaria Fit Food'),
      item_variant: normalizeText(cached.item_variant),
      price: normalizePrice(item.price),
      quantity: parseInt(item.quantity, 10) || 1,
      currency: cartCurrency || 'BRL',
      li_product_id: normalizeText(item.item_id)
    };
  }

  function emitCartState(eventName, dedupeKey) {
    var cart = getCartObject();
    if (!cart) {
      return;
    }
    emit(eventName, {
      version: VERSION,
      page: getPageContext(),
      cart: {
        cart_id: normalizeText(cart.id),
        currency: normalizeText(cart.currency) || 'BRL',
        value: normalizePrice(cart.value),
        coupon: normalizeText(cart.coupon),
        items: cart.items.map(function (item) {
          return enrichCartItem(item, cart.currency);
        })
      }
    }, dedupeKey);
  }

  function handleCartPage() {
    emitCartState('mktnow_li_view_cart_context', 'cart:' + window.location.href);

    var observerTarget = document.querySelector('.carrinho-interno, .carrinho-interno-ajax');
    if (!observerTarget || typeof MutationObserver !== 'function') {
      return;
    }

    var observer = new MutationObserver(function () {
      window.setTimeout(function () {
        emitCartState('mktnow_li_cart_mutated', null);
      }, 100);
    });

    observer.observe(observerTarget, {
      childList: true,
      subtree: true,
      attributes: true
    });
  }

  function getFormValue(selectors) {
    var index;
    var node;
    for (index = 0; index < selectors.length; index += 1) {
      node = document.querySelector(selectors[index]);
      if (!node) {
        continue;
      }
      if (normalizeText(node.value)) {
        return normalizeText(node.value);
      }
    }
    return '';
  }

  function getCheckoutLikeUserData() {
    return {
      email: normalizeEmail(getFormValue([
        'input[type="email"]',
        'input[name*="email"]',
        '#id_email'
      ])),
      phone_number: normalizePhone(getFormValue([
        'input[name*="telefone"]',
        'input[name*="phone"]',
        'input[name*="celular"]',
        '#id_telefone'
      ])),
      first_name: normalizeText(getFormValue([
        'input[name*="nome"]',
        '#id_nome'
      ])).toLowerCase(),
      last_name: normalizeText(getFormValue([
        'input[name*="sobrenome"]',
        '#id_sobrenome'
      ])).toLowerCase(),
      city: normalizeText(getFormValue([
        'input[name*="cidade"]',
        '#id_cidade'
      ])).toLowerCase(),
      region: normalizeText(getFormValue([
        'input[name*="estado"]',
        'select[name*="estado"]',
        '#id_estado'
      ])).toLowerCase(),
      postal_code: getFormValue([
        'input[name*="cep"]',
        '#id_cep'
      ]).replace(/\D/g, '')
    };
  }

  function handleCheckoutLikePages() {
    emit('mktnow_li_checkout_context', {
      version: VERSION,
      page: getPageContext(),
      user: getCheckoutLikeUserData(),
      cart: getCartObject()
    }, 'checkout:' + window.location.href);

    document.addEventListener('change', function (event) {
      if (!event.target || !/input|select|textarea/i.test(event.target.tagName)) {
        return;
      }
      emit('mktnow_li_checkout_user_context', {
        version: VERSION,
        page: getPageContext(),
        user: getCheckoutLikeUserData()
      }, null);
    }, true);
  }

  function bindThemeAsyncEvents() {
    if (!window.jQuery || !document.body) {
      return;
    }
    window.jQuery('body').on('user_state_changed', function () {
      emit('mktnow_li_user_state_changed', {
        version: VERSION,
        page: getPageContext(),
        user: getUserContext()
      }, null);
    });
    window.jQuery('body').on('minicart_state_changed', function () {
      emit('mktnow_li_minicart_state_changed', {
        version: VERSION,
        page: getPageContext(),
        cart: getCartObject()
      }, null);
    });
  }

  function bootstrap() {
    emit('mktnow_li_ready', {
      version: VERSION,
      page: getPageContext(),
      user: getUserContext()
    }, 'ready:' + window.location.href);

    bindThemeAsyncEvents();

    switch (getPageType()) {
      case 'home':
      case 'category':
      case 'search':
        handleListingPage();
        break;
      case 'product':
        handleProductPage();
        break;
      case 'cart':
        handleCartPage();
        handleCheckoutLikePages();
        break;
      case 'checkout':
        handleCheckoutLikePages();
        break;
      default:
        break;
    }
  }

  var api = {
    booted: true,
    version: VERSION,
    config: CONFIG,
    events: [],
    getPageContext: getPageContext,
    getUserContext: getUserContext,
    getSelectedProductState: getSelectedProductState,
    getCartObject: getCartObject,
    collectListingItems: collectListingItems
  };

  window.__MKTNOW_LI__ = api;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window, document);
