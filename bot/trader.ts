// PredicTrader AI — Trader with ALL gotchas handled
import { ticks, lots, ONE, TICK } from "../lib/dreamdex";

export const ORDER_TYPE = { LIMIT: 0, MARKET: 1, FILL_OR_KILL: 2, POST_ONLY: 3 } as const;

export function toOrderParams(opts: {
  pool: string;
  side: "BUY_YES" | "BUY_NO" | "SELL_YES" | "SELL_NO";
  price: number; // human (0,1) YES terms
  quantity: number; // human
  expireSec?: number;
}) {
  const priceTicks = ticks(opts.price);
  const qtyLots = lots(opts.quantity);
  if (qtyLots === 0n) return null; // below one lot — skip
  const expireNs = BigInt(Math.floor(Date.now() / 1000 + (opts.expireSec ?? 300)) * 1_000_000_000);
  return {
    pool: opts.pool as `0x${string}`,
    side: opts.side,
    price: priceTicks,
    quantity: qtyLots,
    orderType: ORDER_TYPE.MARKET, // IOC
    expireTimestampNs: expireNs,
  };
}

export function minLeftSec(intervalSec: number | null): number {
  if (!intervalSec) return 300;
  if (intervalSec <= 120) return 30;
  if (intervalSec <= 600) return 90;
  return 180;
}

export function isTradable(onchain: { status: number }): boolean {
  return onchain.status === 1; // Trading
}
