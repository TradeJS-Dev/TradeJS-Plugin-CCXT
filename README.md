# CCXT for TradeJS

[По-русски](README.ru.md) · [Marketplace](https://tradejs.dev/marketplace/ccxt) · [ccxt 4.5.99](https://www.npmjs.com/package/ccxt)

Read closed BTCUSDT perpetual candles from OKX through CCXT in TradeJS. Register the read-only CCXTOKX connector and select ccxtokx. The connector uses the OKX public candle endpoint through CCXT. It keeps only confirmed candles, sorts and deduplicates results and rejects gaps. The base volume is in BTC and turnover is in USDT.

> **[Trading risks](https://docs.tradejs.dev/introduction/trading-risks)**
>
> This read-only adapter places no orders. Quotes can be delayed or incomplete and do not constitute investment advice. Trading can result in losses.

## Installation

Node.js 24 · TradeJS 3.1.30

```sh
npm install --save-exact @tradejs/plugin-ccxt
```

Add the package to the existing list in tradejs.config.ts.

```ts
connectors: ['@tradejs/plugin-ccxt'],
```

## Example

Read five closed one-minute bars from OKX with no exchange account. Times are UTC milliseconds. The end boundary excludes any candle still open at that time.

```sh
node --input-type=module <<'JS'
import { connectorEntries } from '@tradejs/plugin-ccxt';
const okx = await connectorEntries[0].creator({userName: 'demo'});
const end = Math.floor(Date.now() / 60000) * 60000 - 60000;
console.table(await okx.kline({symbol: 'BTCUSDT', interval: '1', start: end - 300000, end}));
JS
```

This release supports BTC-USDT-SWAP at 1, 3, 5, 15, 30 and 60 minutes only. Use explicit symbols. It does not expose account data, an exchange-wide ticker feed or trading.

## Local checks

```sh
corepack enable
yarn install --immutable
yarn checks
```

MIT · [TradeJS](https://tradejs.dev)
