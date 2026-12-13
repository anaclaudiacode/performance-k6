# Evidências do bônus de performance

## Ambiente e método

- Data: 13/12/2026
- API: `http://localhost:3000`, repositório E-commerce Performance Lab API
- Ferramenta: K6 v2.4.0
- Execução: `tests/bonusPerformance.js`, com uma execução separada por endpoint
- Carga: `ramping-arrival-rate`, iniciando em 10 iterações/s, ramp-up até 70 iterações/s em 20 s, platô de 30 s e ramp-down de 20 s
- Thresholds do SLO: duração média menor que 400 ms e erros HTTP abaixo de 1%

O cenário executou uma request por iteração para os dois endpoints abaixo. O limite foi excedido por duração; as respostas foram HTTP 200 e não houve erros HTTP. O threshold de duração falhar é o resultado da investigação.

## Resultados medidos

| Request | Requests concluídas | Duração média | p95 | Erros HTTP | Checks HTTP 200 | Avaliação do SLO |
|---|---:|---:|---:|---:|---:|---|
| `GET /products?page=1&limit=20` | 3.599 | 610,61 ms | 808,78 ms | 0% | 100% | Fora do SLO por duração média |
| `GET /search/products?q=Notebook&page=1&limit=20` | 3.596 | 1.410 ms | 2.010 ms | 0% | 100% | Fora do SLO por duração média |

Comparação: `GET /products` excedeu 400 ms em 210,61 ms; `GET /search/products` excedeu em 1.010 ms. Os dois endpoints atendem ao limite de erros nesta execução.

## Evidências anexas

- Dashboard do modelo fechado de checkout (`tests/performance.js`): [performance.html](performance.html)
- Dashboard do teste bônus de `GET /products` (`tests/bonusPerformance.js`): [bonusPerformance-summary.html](bonusPerformance-summary.html)
- Dashboard de `GET /search/products`: não está atualmente em `reports/`; use o comando de reprodução abaixo para gerá-lo.

Os endpoints e perfis de carga estão implementados em `config/bonus.js`, `helpers/requests/bonus.js` e `tests/bonusPerformance.js`. Os perfis de latência da API estão em `src/utils/performance.js`.

## Execução reproduzível

Com a API iniciada em outro terminal:

```bash
K6_WEB_DASHBOARD=true \
K6_WEB_DASHBOARD_EXPORT=reports/bonusPerformance-summary.html \
ENDPOINT=products k6 run tests/bonusPerformance.js
```

```bash
K6_WEB_DASHBOARD=true \
K6_WEB_DASHBOARD_EXPORT=reports/bonus-search.html \
ENDPOINT=search k6 run tests/bonusPerformance.js
```

O K6 retorna status de execução não zero quando um threshold é cruzado. Isso é esperado neste teste de investigação; use o resumo do terminal e o dashboard para analisar os valores observados.
