import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import plugin, { closedCandles, connectorEntries } from '@tradejs/plugin-ccxt';
const bar = (n) => [
  String(60000 * n),
  '10',
  '12',
  '9',
  '11',
  '200',
  '2',
  '22',
  '1',
];
const query = {
  symbol: 'BTCUSDT',
  interval: '1',
  start: 60000,
  end: 102 * 60000,
};
test('page boundaries, duplicate, chronology, confirmation, volume and partial end', async () => {
  const calls = [];
  const rows = await closedCandles(
    { ...query, end: 103 * 60000 },
    async (q) => {
      calls.push(q);
      return calls.length === 1
        ? Array.from({ length: 100 }, (_, i) => bar(100 - i))
        : [bar(100), bar(101), [...bar(102).slice(0, 8), '0']];
    },
    102 * 60000 + 125,
  );
  assert.equal(calls.length, 2);
  assert.equal(calls[1].before, String(101 * 60000 - 1));
  assert.equal(rows.length, 101);
  assert.equal(rows.at(-1).timestamp, 101 * 60000);
  assert.equal(rows[0].volume, 2);
  assert.equal(rows[0].turnover, 22);
  assert.equal(rows[0].dt, '1970-01-01T00:01:00.000Z');
});
test('fail on gaps, incomplete candles, invalid intervals and conflicts', async () => {
  const q = { ...query, end: 180000 };
  await assert.rejects(
    closedCandles(q, async () => [bar(1)]),
    /Missing/,
  );
  await assert.rejects(
    closedCandles(q, async () => [bar(1), [...bar(2).slice(0, 8), '0']]),
    /Missing/,
  );
  await assert.rejects(
    closedCandles(q, async () => [
      bar(1),
      [...bar(1).slice(0, 6), '4', '44', '1'],
    ]),
    /Conflicting/,
  );
  await assert.rejects(
    closedCandles(q, async () => [[]]),
    /Invalid/,
  );
  await assert.rejects(
    closedCandles({ ...q, interval: 'D' }, assert.fail),
    /interval/,
  );
  await assert.rejects(
    closedCandles({ ...q, symbol: 'BTCUSDC' }, assert.fail),
    /BTCUSDT/,
  );
  assert.deepEqual(
    await closedCandles({ ...q, cacheOnly: true }, assert.fail),
    [],
  );
});
test('TradeJS connector contract, public data only', async () => {
  assert.deepEqual(plugin.connectorEntries, connectorEntries);
  const [entry] = connectorEntries;
  assert.equal(
    createRequire(import.meta.url)('@tradejs/plugin-ccxt').connectorEntries[0]
      .name,
    entry.name,
  );
  let cache;
  const c = await entry.creator(
    { userName: 'test' },
    {
      createCachedKline(options) {
        cache = options;
        return options.request;
      },
      resolveTradingAccount: assert.fail,
    },
  );
  assert.equal(cache.provider, 'ccxtokx');
  assert.equal((await c.listInstruments())[0].settleAsset, 'USDT');
  assert.deepEqual(await c.listInstruments({ symbols: ['ETHUSDT'] }), []);
  await assert.rejects(entry.creator({ userName: 'test', universe: 'tradfi' }));
  for (const method of [
    'placeOrder',
    'closePosition',
    'setStopLoss',
    'setTakeProfits',
  ])
    assert.equal(await c[method]({}), false);
});
