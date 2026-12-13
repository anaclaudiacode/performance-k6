import http from 'k6/http';
import { check } from 'k6';

import { BASE_URL } from '../../config/env.js';

export const jsonHeaders = {
  'Content-Type': 'application/json',
};

export function login(credentials, checkName = 'login 200') {
  const response = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify(credentials),
    { headers: jsonHeaders }
  );

  const success = check(response, {
    [checkName]: (res) => res.status === 200,
  });

  return {
    success,
    response,
    token: success ? response.json('token') : null,
  };
}

export function authHeaders(token) {
  return {
    ...jsonHeaders,
    Authorization: `Bearer ${token}`,
  };
}
