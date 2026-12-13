import http from 'k6/http';

import { BASE_URL } from '../../config/env.js';
import { jsonHeaders } from './login.js';

export function register(user) {
  return http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify(user),
    { headers: jsonHeaders }
  );
}
