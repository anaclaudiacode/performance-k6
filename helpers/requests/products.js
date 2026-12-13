import http from 'k6/http';

import { BASE_URL } from '../../config/env.js';

export function browseProducts(page = 1, limit = 20) {
  return http.get(`${BASE_URL}/products?page=${page}&limit=${limit}`, {
    tags: { endpoint: 'products' },
  });
}

export function searchProducts(query, page = 1, limit = 20) {
  return http.get(
    `${BASE_URL}/search/products?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`,
    { tags: { endpoint: 'search_products' } }
  );
}

export function getProduct(productId) {
  return http.get(`${BASE_URL}/products/${productId}`, {
    tags: { endpoint: 'product_detail' },
  });
}
