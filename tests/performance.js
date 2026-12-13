import { check, sleep, group } from 'k6';
import { SharedArray } from 'k6/data';

import { scenarios } from '../config/cenarios.js';
import { generateUniqueUser } from '../helpers/geradorData.js';
import {
  checkoutDuration,
  checkoutSuccessRate,
  ordersCreatedCounter,
} from '../helpers/metricas.js';
import { login } from '../helpers/requests/login.js';
import { register } from '../helpers/requests/register.js';
import { addCartItem } from '../helpers/requests/cart.js';
import { createOrder } from '../helpers/requests/orders.js';
import {
  browseProducts,
  getProduct,
  searchProducts,
} from '../helpers/requests/products.js';

// Leitura de massa externa em memória compartilhada
const usersData = new SharedArray('seed-users', function () {
  return JSON.parse(open('../data/users.json'));
});

const selectedScenario = __ENV.TEST_SCENARIO || 'closed';
if (!['closed', 'open'].includes(selectedScenario)) {
  throw new Error('TEST_SCENARIO deve ser "closed" ou "open".');
}

const isOpenModel = selectedScenario === 'open';

export const options = {
  scenarios: isOpenModel
    ? { catalogo_aberto: scenarios.catalogo_aberto }
    : { jornada_compra_fechado: scenarios.jornada_compra_fechado },
  thresholds: isOpenModel
    ? {
        'http_req_duration{endpoint:products}': ['avg<400'],
        'http_req_duration{endpoint:search_products}': ['avg<400'],
        'http_req_duration{endpoint:product_detail}': ['avg<400'],
        http_req_failed: ['rate<0.01'],
      }
    : {
        http_req_duration: ['p(95)<1500'],
        http_req_failed: ['rate<0.10'],
        checkout_duration: ['p(95)<1000'],
        checkout_success_rate: ['rate>0.90'],
    },
};

// Executado uma única vez antes da carga começar
export function setup() {
  if (isOpenModel) return {};

  const runId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const checkoutScenario = scenarios.jornada_compra_fechado;
  const checkoutMaxVUs = checkoutScenario.stages.reduce(
    (max, stage) => Math.max(max, stage.target),
    checkoutScenario.startVUs
  );
  const maxVUs = checkoutMaxVUs;
  const usersByVu = [];

  for (let vu = 1; vu <= maxVUs; vu++) {
    const userTemplate = usersData[(vu - 1) % usersData.length];
    const user = generateUniqueUser(`setup_${runId}_vu_${vu}`, userTemplate);
    const regRes = register(user);

    if (!check(regRes, { [`setup: usuário do VU ${vu} criado (201)`]: (r) => r.status === 201 })) {
      throw new Error(`Falha ao criar usuário para o VU ${vu}: HTTP ${regRes.status}`);
    }

    usersByVu[vu - 1] = user;
  }

  return { runId, usersByVu };
}

// Modelo Fechado (VUs)
export function checkoutFlow(data) {
  const user = data.usersByVu[__VU - 1];
  if (!user) {
    throw new Error(`Não há usuário de setup associado ao VU ${__VU}`);
  }
  const userTemplate = usersData[(__VU - 1) % usersData.length];
  const uniqueUser = generateUniqueUser(
    `vu_${data.runId}_${__VU}_${__ITER}`,
    userTemplate
  );
  let token = '';
  let loginSucceeded = false;

  group('01. Login e Cadastro Único', () => {
    // Cadastro dinâmico único para validar endpoint sem conflito 409
    const regRes = register(uniqueUser);
    check(regRes, { 'cadastro único 201': (r) => r.status === 201 });

    const loginResult = login(user);
    loginSucceeded = loginResult.success;
    token = loginResult.token;
  });

  if (!loginSucceeded || !token) {
    checkoutSuccessRate.add(false);
    return;
  }

  sleep(1); // Think time

  let cartAdded = false;
  group('02. Carrinho e Pedido', () => {
    const productId = Math.floor(Math.random() * 5000) + 1;
    const cartRes = addCartItem(token, productId, 1);
    cartAdded = check(cartRes, { 'item adicionado 201': (r) => r.status === 201 });
    if (!cartAdded) return;

    sleep(1); // Think time antes de fechar pedido

    const orderRes = createOrder(token);
    const success = check(orderRes, { 'pedido criado 201': (r) => r.status === 201 });

    // Alimenta métricas customizadas
    checkoutDuration.add(orderRes.timings.duration);
    checkoutSuccessRate.add(success);
    if (success) ordersCreatedCounter.add(1);
  });

  if (!cartAdded) {
    checkoutSuccessRate.add(false);
    return;
  }

  sleep(1);
}

// Modelo aberto: uma iteração gera uma requisição ao catálogo.
export function catalogBrowseFlow() {
  const operation = (__VU + __ITER) % 3;

  if (operation === 0) {
    const response = browseProducts(1, 20);
    check(response, { 'GET /products retorna 200': (res) => res.status === 200 });
    return;
  }

  if (operation === 1) {
    const response = searchProducts('Notebook', 1, 20);
    check(response, { 'GET /search/products retorna 200': (res) => res.status === 200 });
    return;
  }

  const productId = ((__VU + __ITER) % 5000) + 1;
  const response = getProduct(productId);
  check(response, { 'GET /products/{id} retorna 200': (res) => res.status === 200 });
}

