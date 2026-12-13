import http from 'k6/http';

import { BASE_URL } from '../../config/env.js';
import { authHeaders } from './login.js';

export function getCart(token) {
  return http.get(`${BASE_URL}/cart`, {
    headers: authHeaders(token),
  });
}

export function addCartItem(token, productId, quantity = 1) {
  return http.post(
    `${BASE_URL}/cart/items`,
    JSON.stringify({ productId, quantity }),
    { headers: authHeaders(token) }
  );
}

export function clearCart(token) {
  return http.del(`${BASE_URL}/cart`, null, {
    headers: authHeaders(token),
  });
}
