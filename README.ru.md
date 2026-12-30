# CCXT для TradeJS

[English](README.md) · [Marketplace](https://tradejs.dev/marketplace/ccxt) · [ccxt 4.5.99](https://www.npmjs.com/package/ccxt)

Загружает через CCXT закрытые свечи бессрочного контракта BTCUSDT с OKX. Зарегистрируйте коннектор CCXTOKX и выберите ccxtokx. Через CCXT он получает публичные свечи OKX, оставляет подтверждённые, упорядочивает по времени, убирает повторы и сообщает о пропусках. Объём указан в BTC, оборот — в USDT.

> **[Риски торговли](https://docs.tradejs.dev/ru/introduction/trading-risks)**
>
> Этот адаптер только читает данные и не выставляет заявки. Котировки могут запаздывать или поступать с пропусками. Они не являются инвестиционной рекомендацией. При торговле возможны убытки.

## Установка

Node.js 24 · TradeJS 3.1.30

```sh
npm install --save-exact @tradejs/plugin-ccxt
```

Добавьте пакет в существующую конфигурацию проекта в tradejs.config.ts.

```ts
connectors: ['@tradejs/plugin-ccxt'],
```

## Пример

Загрузите пять закрытых минутных свечей OKX без ключей биржи. Время указано в миллисекундах UTC. Свеча, которая ещё не закрылась к концу интервала, исключается.

```sh
node --input-type=module <<'JS'
import { connectorEntries } from '@tradejs/plugin-ccxt';
const okx = await connectorEntries[0].creator({userName: 'demo'});
const end = Math.floor(Date.now() / 60000) * 60000 - 60000;
console.table(await okx.kline({symbol: 'BTCUSDT', interval: '1', start: end - 300000, end}));
JS
```

Версия поддерживает только BTC-USDT-SWAP и интервалы 1, 3, 5, 15, 30 и 60 минут. Указывайте тикер явно. Нет доступа к счёту, общему списку котировок биржи и торговле.

## Локальная проверка

```sh
corepack enable
yarn install --immutable
yarn checks
```

MIT · [TradeJS](https://tradejs.dev)
