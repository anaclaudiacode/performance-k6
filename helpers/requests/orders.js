import http from 'k6/http';

import { BASE_URL } from '../../config/env.js';
import { authHeaders } from './login.js';

export function createOrder(token) {
  return http.post(`${BASE_URL}/orders`, null, {
    headers: authHeaders(token),
  });
}
