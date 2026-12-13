export const scenarios = {
  // Modelo Fechado: baseado em VUs com Ramp-up, Platô e Ramp-down
  jornada_compra_fechado: {
    executor: 'ramping-vus',
    exec: 'checkoutFlow',
    startVUs: 0,
    stages: [
      { duration: '20s', target: 5 }, // Ramp-up
      { duration: '40s', target: 5 }, // Platô
      { duration: '20s', target: 0 },  // Ramp-down
    ],
    gracefulRampDown: '10s',
  },

  // Modelo aberto: uma iteração gera uma requisição ao catálogo.
  catalogo_aberto: {
    executor: 'ramping-arrival-rate',
    exec: 'catalogBrowseFlow',
    startRate: 5,
    timeUnit: '1s',
    preAllocatedVUs: 20,
    maxVUs: 60,
    stages: [
      { duration: '20s', target: 20 },
      { duration: '40s', target: 20 },
      { duration: '20s', target: 0 },
    ],
  },
};
