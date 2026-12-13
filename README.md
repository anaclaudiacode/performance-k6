# Testes de performance com K6

Projeto do **Desafio de Testes de Performance com K6**. Usa a API de eCommerce indicada no enunciado, executada localmente, com dados em memória.

## Preparar o ambiente

Requisitos: Node.js 18 ou superior, npm e K6.

Em um terminal, instale as dependências e inicie a API:

```bash
npm install
npm start
```

A API fica em `http://localhost:3000` e o Swagger em `http://localhost:3000/api-docs`.

Credenciais padrão: `admin@ecommerce.local` / `123456`.

## Executar

Testes funcionais da API:

```bash
npm test
```

O teste K6 usa o modo fechado por padrão:

```bash
k6 run tests/performance.js
```

Para executar o modelo aberto:

```bash
TEST_SCENARIO=open k6 run tests/performance.js
```

O modelo fechado é selecionado com `TEST_SCENARIO=closed`. Para usar outra instância da API, configure `BASE_URL`, por exemplo:

```bash
BASE_URL=http://localhost:3000 k6 run tests/performance.js
```

### Exportar dashboards

Dashboard da execução fechada:

```bash
K6_WEB_DASHBOARD=true \
K6_WEB_DASHBOARD_EXPORT=reports/performance.html \
k6 run tests/performance.js
```

Dashboard da execução aberta:

```bash
K6_WEB_DASHBOARD=true \
K6_WEB_DASHBOARD_EXPORT=reports/open-model.html \
TEST_SCENARIO=open k6 run tests/performance.js
```

## Onde os conceitos do trabalho aparecem

| Conceito | Aplicação |
|---|---|
| Ramp-up e ramp-down | `ramping-vus` e `ramping-arrival-rate`, com `stages` em `config/cenarios.js` e `tests/bonusPerformance.js`. |
| Think time | `sleep(1)` entre as etapas do checkout, em `tests/performance.js`. |
| Checks | Status esperados para cadastro, login, carrinho, pedido e rotas do catálogo, nos dois scripts K6. |
| Thresholds | Critérios de duração e falhas HTTP para checkout, catálogo e endpoints investigados. |
| Dados únicos | `helpers/geradorData.js` combina o template com run ID, VU e iteração para criar nomes e emails únicos. |
| Reuso de resposta | O JWT recebido no login é enviado como Bearer token nas requests protegidas de carrinho e pedido. |
| Variáveis de ambiente | `BASE_URL` aponta para a API; `TEST_SCENARIO` seleciona o modo principal; `ENDPOINT` seleciona o endpoint bônus; `TEST_USER_EMAIL` e `TEST_USER_PASSWORD` configuram autenticação. |
| Massa externa e `SharedArray` | `data/users.json` contém templates de clientes, carregados e compartilhados pelos VUs em `tests/performance.js` e `tests/bonusPerformance.js`. |
| `setup` | Prepara usuários antes do checkout; no teste bônus, prepara usuários e tokens quando necessário. |
| Métricas customizadas | `checkout_duration` (`Trend`) mede a duração de `POST /orders`; `checkout_success_rate` (`Rate`) registra o sucesso do fluxo; `orders_created_total` (`Counter`) conta pedidos criados. Há thresholds para o Trend e o Rate, mas não para o Counter. |
| Modelo fechado | `ramping-vus` aplica carga pela quantidade de VUs na jornada de compra. |
| Modelo aberto | `ramping-arrival-rate` aplica throughput ao catálogo, independentemente da latência. |
| Modularização | Cenários, ambiente, dados, métricas e requests ficam separados em `config/`, `data/` e `helpers/`; os scripts ficam em `tests/`. |

## Cenários principais

### Checkout fechado

Script: `tests/performance.js`. O fluxo registra um usuário único, autentica um usuário preparado no `setup`, adiciona um produto ao carrinho e cria um pedido.

| Etapa | Carga |
|---|---|
| Ramp-up | 0 a 5 VUs em 20 s |
| Platô | 5 VUs por 40 s |
| Ramp-down | 5 a 0 VUs em 20 s |
| Ramp-down gracioso | 10 s |

Thresholds do modo fechado:

| Métrica | Limite |
|---|---|
| `http_req_duration` | p95 < 1500 ms |
| `http_req_failed` | taxa < 10% |
| `checkout_duration` | p95 < 1000 ms |
| `checkout_success_rate` | taxa > 90% |

`checkout_duration` mede apenas a resposta de `POST /orders`, não a jornada inteira.

### Catálogo aberto

Script: `tests/performance.js` com `TEST_SCENARIO=open`. Cada iteração envia uma request para uma destas rotas públicas do Swagger: `GET /products`, `GET /search/products` ou `GET /products/{id}`. Assim, a taxa de chegada das iterações corresponde ao RPS das requests.

| Etapa | Carga |
|---|---|
| Início | 5 iterações/s |
| Ramp-up | até 20 iterações/s em 20 s |
| Platô | 20 iterações/s por 40 s |
| Ramp-down | até 0 em 20 s |
| Capacidade | 20 VUs pré-alocados, até 60 VUs |

Thresholds do modo aberto, alinhados ao SLO do trabalho:

- Duração média abaixo de 400 ms por rota do catálogo.
- Taxa de falhas HTTP abaixo de 1%.

Os modos fechado e aberto são executados separadamente para manter isoladas as métricas do checkout e do catálogo.

## Teste bônus: endpoints fora do SLO

`tests/bonusPerformance.js` permite selecionar a rota com `ENDPOINT`. A API aplica estes perfis de desempenho, definidos em `src/utils/performance.js`:

| Endpoint | Perfil |
|---|---|
| `GET /products` | Latência gradual |
| `GET /search/products` | Latência abrupta |
| `GET /orders` | Erros graduais; use `ENDPOINT=orders_list` |
| `POST /orders` | Erros abruptos acima de aproximadamente 10 requests/s |

O cenário bônus começa em 10 iterações/s, sobe até 70 em 20 s, mantém 70 por 30 s e reduz a taxa em 20 s. Ele disponibiliza até 200 VUs para catálogo e 50 para `POST /orders`. No teste de pedidos, cada iteração adiciona um item ao carrinho e envia o pedido; por isso, também há uma request ao carrinho por iteração.

Execuções públicas:

```bash
ENDPOINT=products k6 run tests/bonusPerformance.js
ENDPOINT=search k6 run tests/bonusPerformance.js
ENDPOINT=orders k6 run tests/bonusPerformance.js
```

Rotas protegidas:

```bash
ENDPOINT=orders_list \
TEST_USER_EMAIL=admin@ecommerce.local \
TEST_USER_PASSWORD=123456 \
k6 run tests/bonusPerformance.js
```

```bash
ENDPOINT=cart \
TEST_USER_EMAIL=admin@ecommerce.local \
TEST_USER_PASSWORD=123456 \
k6 run tests/bonusPerformance.js
```

Os thresholds por endpoint seguem o SLO: `avg<400` e taxa de falhas abaixo de 1%. Uma execução pode terminar com status de falha do K6 quando um threshold é ultrapassado; no teste bônus, isso pode ser o resultado esperado da investigação. Os dashboards continuam sendo exportados para análise.

Para exportar dashboards por endpoint:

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

## Resultados e evidências

Execuções realizadas em 13/12/2026 com K6 v2.4.0:

| Execução | Resultado |
|---|---|
| Checkout fechado | 97 iterações, 100% dos checks, 0% de falhas HTTP, 100% de sucesso do checkout; p95 de `POST /orders` em 76,5 ms. |
| Catálogo aberto | 1.249 iterações, 100% dos checks, 0% de falhas HTTP; médias: catálogo 52,60 ms, busca 54,58 ms e detalhe 1,18 ms. Todos os thresholds passaram. |
| `GET /products` | Média de 610,61 ms, p95 de 808,78 ms, 0% de falhas HTTP; acima do SLO de duração. |
| `GET /search/products` | Média de 1.410 ms, p95 de 2.010 ms, 0% de falhas HTTP; acima do SLO de duração. |

Dashboards dos dois modos em `tests/performance.js`:

- [Modelo fechado](reports/performance.html)
- [Modelo aberto](reports/open-model.html)

O dashboard disponível para a investigação bônus de `GET /products` e os resultados medidos dos endpoints estão descritos em [reports/evidencias-bonus.md](reports/evidencias-bonus.md).

## Estrutura

```text
config/    cenários, endpoints bônus e URL da API
data/      templates externos de clientes
helpers/   geração de dados, métricas e requests reutilizáveis
src/       API de eCommerce
tests/     testes funcionais e scripts K6
reports/   dashboards HTML e evidências do bônus
```
