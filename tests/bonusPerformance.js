import { check } from 'k6';
import { SharedArray } from 'k6/data';

import { getBonusEndpoint } from '../config/bonus.js';
import { generateUniqueUser } from '../helpers/geradorData.js';
import { register } from '../helpers/requests/register.js';
import { login } from '../helpers/requests/login.js';
import { addCartItem, clearCart } from '../helpers/requests/cart.js';
import { requestBonusEndpoint } from '../helpers/requests/bonus.js';

const usersData = new SharedArray('bonus-seed-users', function () {
  return JSON.parse(open('../data/users.json'));
});

const endpointName = __ENV.ENDPOINT || 'products';
const endpoint = getBonusEndpoint(endpointName);
// Busca e listagem podem demorar até 2.5s; reserve VUs suficientes para sustentar a chegada.
const bonusMaxVUs = endpointName === 'orders' ? 50 : 200;
const bonusPreAllocatedVUs = Math.min(150, bonusMaxVUs);

export const options = {
  scenarios: {
    bonus_endpoint_over_60_rps: {
      executor: 'ramping-arrival-rate',
      exec: 'bonusEndpointFlow',
      startRate: 10,
      timeUnit: '1s',
      preAllocatedVUs: bonusPreAllocatedVUs,
      maxVUs: bonusMaxVUs,
      stages: [
        { duration: '20s', target: 70 },
        { duration: '30s', target: 70 },
        { duration: '20s', target: 0 },
      ],
    },
  },
  thresholds: {
    [`http_req_duration{endpoint:${endpoint.tag}}`]: ['avg<400'],
    [`http_req_failed{endpoint:${endpoint.tag}}`]: ['rate<0.01'],
  },
};

export function setup() {
  if (endpointName === 'orders') {
    const runId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const vus = [];

    // Usuário e produto exclusivos por VU evitam carrinhos compartilhados.
    for (let vu = 1; vu <= bonusMaxVUs; vu++) {
      const userTemplate = usersData[(vu - 1) % usersData.length];
      const user = generateUniqueUser(`bonus_${runId}_vu_${vu}`, userTemplate);
      const regRes = register(user);
      if (!check(regRes, { [`orders setup: cadastro ${vu} criado`]: (res) => res.status === 201 })) {
        throw new Error(`Falha ao criar usuário do bônus para VU ${vu}: HTTP ${regRes.status}`);
      }

      const loginResult = login(user, `orders setup: login ${vu} realizado`);
      if (!loginResult.success) {
        throw new Error(`Falha no login do bônus para VU ${vu}: HTTP ${loginResult.response.status}`);
      }

      // IDs 199, 399, ... têm estoque inicial alto na massa da API.
      const productId = 199 + ((vu - 1) % 25) * 200;
      vus[vu - 1] = { token: loginResult.token, productId };
    }

    return { vus };
  }

  if (!endpoint.requiresAuth) {
    return { token: null };
  }

  const credentials = {
    email: __ENV.TEST_USER_EMAIL || 'admin@ecommerce.local',
    password: __ENV.TEST_USER_PASSWORD || '123456',
  };

  const loginResult = login(credentials, 'bonus: login 200');

  if (!loginResult.success) {
    throw new Error(`Falha no login do bônus: HTTP ${loginResult.response.status}`);
  }

  return { token: loginResult.token };
}

export function bonusEndpointFlow(data) {
  let token = data.token;
  if (endpointName === 'orders') {
    const vuData = data.vus[__VU - 1];
    token = vuData.token;
    const cartRes = addCartItem(token, vuData.productId, 1);
    if (!check(cartRes, { 'orders setup: item válido adicionado ao carrinho': (res) => res.status === 201 })) {
      return;
    }
  }

  const response = requestBonusEndpoint(endpoint, token);
  if (endpointName === 'orders' && response.status !== endpoint.successStatus) {
    // Uma falha 503 acontece antes de a API consumir o carrinho; limpa para a próxima iteração.
    clearCart(token);
  }

  check(response, {
    [`${endpointName}: HTTP ${endpoint.successStatus || 200}`]: (res) => res.status === (endpoint.successStatus || 200),
  });
}
