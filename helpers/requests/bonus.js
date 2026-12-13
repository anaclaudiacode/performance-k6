import http from 'k6/http';

import { BASE_URL } from '../../config/env.js';
import { authHeaders } from './login.js';

export function requestBonusEndpoint(endpoint, token = null) {
  const headers = endpoint.requiresAuth
    ? authHeaders(token)
    : {};

  const params = {
    headers,
    tags: { endpoint: endpoint.tag },
  };

  if (endpoint.method === 'POST') {
    return http.post(`${BASE_URL}${endpoint.path}`, null, params);
  }

  return http.get(`${BASE_URL}${endpoint.path}`, params);
}
