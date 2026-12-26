import { defineConnectorPlugin } from '@tradejs/core/config';
import {
  resolveConnectorUniverse,
  type ConnectorCreator,
  type ConnectorRegistryEntry,
  type Interval,
  type KlineRequest,
  type KlineChartItem,
} from '@tradejs/types';
import { okx } from 'ccxt';

const intervals: Partial<Record<Interval, string>> = {
  '1': '1m',
  '3': '3m',
  '5': '5m',
  '15': '15m',
  '30': '30m',
  '60': '1H',
};
const provider = 'ccxtokx';
const instId = 'BTC-USDT-SWAP';
const symbol = 'BTCUSDT';
const capabilities = {
  supportedUniverses: ['crypto'],
  defaultUniverse: 'crypto',
} as const;
const minutes = (i: Interval) => (intervals[i] ? Number(i) : null);
export interface CandlePage {
  instId: string;
  bar: string;
  before: string;
  after: string;
  limit: string;
}
export type ReadPage = (request: CandlePage) => Promise<unknown>;

function decode(raw: unknown): KlineChartItem | null {
  // The unified OHLCV response omits OKX's confirmation flag and quote turnover.
  if (!Array.isArray(raw) || raw.length < 9) throw Error('Invalid OKX candle');
  if (raw[8] === '0') return null;
  const [timestamp, open, high, low, close, , volume, turnover] = raw
    .slice(0, 8)
    .map((v: unknown) =>
      typeof v === 'string' && v.trim() ? Number(v) : NaN,
    ) as [number, number, number, number, number, number, number, number];
  if (
    raw[8] !== '1' ||
    ![timestamp, open, high, low, close, volume, turnover].every(
      Number.isFinite,
    ) ||
    !Number.isSafeInteger(timestamp) ||
    timestamp < 0 ||
    low <= 0 ||
    low > Math.min(open, close) ||
    high < Math.max(open, close) ||
    volume < 0 ||
    turnover < 0
  )
    throw Error('Invalid OKX candle');
  return {
    timestamp,
    open,
    high,
    low,
    close,
    volume,
    turnover,
    dt: new Date(timestamp).toISOString(),
  };
}

export async function closedCandles(
  q: KlineRequest,
  read: ReadPage,
  now = Date.now(),
): Promise<KlineChartItem[]> {
  if (q.symbol !== symbol) throw Error('CCXTOKX supports only BTCUSDT');
  const bar = intervals[q.interval];
  if (!bar) throw Error('Unsupported OKX interval');
  if (q.cacheOnly) return [];
  const step = Number(q.interval) * 60_000;
  const start =
    q.start ??
    Math.max(0, Math.floor(Math.min(now, q.end) / step) * step - 100 * step);
  if (
    ![start, q.end, now].every((t) => Number.isSafeInteger(t) && t >= 0) ||
    q.end < start
  )
    throw Error('Invalid time range');
  const first = Math.ceil(start / step) * step;
  const end = Math.floor(Math.min(q.end, now) / step) * step;
  const candles = new Map<number, KlineChartItem>();
  for (let from = first; from < end; from += 100 * step) {
    const to = Math.min(end, from + 100 * step);
    const result = await read({
      instId,
      bar,
      before: String(from - 1),
      after: String(to),
      limit: '100',
    });
    if (!Array.isArray(result)) throw Error('Expected OKX candle array');
    for (const raw of result) {
      const c = decode(raw);
      if (!c || c.timestamp < first || c.timestamp >= end) continue;
      if (c.timestamp % step) throw Error('Unaligned OKX timestamp');
      const prior = candles.get(c.timestamp);
      if (prior && JSON.stringify(prior) !== JSON.stringify(c))
        throw Error('Conflicting OKX candle at ' + c.timestamp);
      candles.set(c.timestamp, c);
    }
  }
  const sorted: KlineChartItem[] = [];
  for (let ts = first; ts < end; ts += step) {
    const c = candles.get(ts);
    if (!c) throw Error('Missing confirmed OKX candle at ' + ts);
    sorted.push(c);
  }
  return sorted;
}
const creator: ConnectorCreator = async (config, runtime) => {
  const universe = resolveConnectorUniverse(capabilities, config.universe);
  const exchange = new okx({ enableRateLimit: true, timeout: 15000 });
  const read: ReadPage = async (query) => {
    const result = await exchange.publicGetMarketHistoryCandles(query);
    if (result.code !== '0') throw Error('OKX refused candle request');
    return result.data;
  };
  const request = (q: KlineRequest) => closedCandles(q, read);
  let state: object = {};
  return {
    universe,
    capabilities,
    listInstruments: async (query) => {
      resolveConnectorUniverse(capabilities, query?.universe ?? universe);
      if (
        (query?.symbols?.length && !query.symbols.includes(symbol)) ||
        (query?.assetClasses?.length && !query.assetClasses.includes('crypto'))
      )
        return [];
      return [
        {
          provider,
          symbol,
          kind: 'perpetual',
          universe,
          assetClass: 'crypto',
          baseAsset: 'BTC',
          quoteAsset: 'USDT',
          settleAsset: 'USDT',
          status: 'unknown',
          displayName: instId,
        },
      ];
    },
    kline:
      runtime?.createCachedKline({
        provider,
        request,
        intervalToMinutes: minutes,
        limit: 100,
      }) ?? request,
    getTickers: async () => [],
    getState: async () => state,
    setState: async (next) => {
      state = { ...next };
    },
    getPosition: async () => null,
    getPositions: async () => [],
    placeOrder: async () => false,
    setTakeProfits: async () => false,
    setStopLoss: async () => false,
    closePosition: async () => false,
  };
};
export const connectorEntries: ConnectorRegistryEntry[] = [
  { name: 'CCXTOKX', creator, providers: [provider] },
];
export default defineConnectorPlugin({ connectorEntries });
