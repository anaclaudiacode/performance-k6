export const BONUS_ENDPOINTS = {
  products: {
    path: '/products?page=1&limit=20',
    tag: 'products',
    requiresAuth: false,
  },
  search: {
    path: '/search/products?q=Notebook&page=1&limit=20',
    tag: 'search_products',
    requiresAuth: false,
  },
  cart: {
    path: '/cart',
    tag: 'cart',
    requiresAuth: true,
  },
  orders: {
    path: '/orders',
    tag: 'orders',
    method: 'POST',
    successStatus: 201,
    requiresAuth: true,
  },
  orders_list: {
    path: '/orders',
    tag: 'orders_list',
    requiresAuth: true,
  },
};

export function getBonusEndpoint(endpointName) {
  const endpoint = BONUS_ENDPOINTS[endpointName];

  if (!endpoint) {
    const validNames = Object.keys(BONUS_ENDPOINTS).join(', ');
    throw new Error(`ENDPOINT inválido: ${endpointName}. Use: ${validNames}.`);
  }

  return endpoint;
}
