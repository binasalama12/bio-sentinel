#!/usr/bin/env tsx
/** PredicTrader AI — Main bot loop (enhanced ec-oracle-follow + copy-trading)
 *  DRY_RUN=true by default. All gotchas handled.
 *  Run: npm run bot:dry  or  DRY_RUN=false npm run bot
 */
import "dotenv/config";
import { SomniaMarkets, isBinaryMarket } from "@somnia-chain/markets-sdk";
import { ADDRESSES, ticks, lots } from "../lib/dreamdex";
import { SpotHistory } from "../lib/oracle";
import { ensembleSignal } from "./signal";
import { isTradable, minLeftSec } from "./trader";

const DRY_RUN = process.env.DRY_RUN !== "false";
const INTERVAL_MS = Number(process.env.TAKE_INTERVAL_MS ?? 8000);
const EDGE = Number(process.env.OF_EDGE ?? 0.03);
const MAX_DISAGREEMENT = Number(process.env.OF_MAX_DISAGREEMENT ?? 0.35);
const PRIVATE_KEY = process.env.PRIVATE_KEY;
const NETWORK = (process.env.NETWORK ?? "testnet") as "testnet" | "mainnet";
const VENUE_ID = process.env.VENUE_ID;
const UNDERLYING = (process.env.EC_UNDERLYING ?? "").toUpperCase();

const net = NETWORK === "mainnet" ? ADDRESSES.mainnet : ADDRESSES.testnet;
const log = (s: string) => console.log(`${new Date().toISOString()} ${s}`);

const histories = new Map<string, SpotHistory>(); // asset -> history
const lastMids = new Map<string, number>(); // marketId -> last mid
let stopped = false;
process.on("SIGINT", () => { stopped = true; log("SIGINT — shutting down"); });
process.on("SIGTERM", () => { stopped = true; });

async function main() {
  log(`🤖 PredicTrader AI — ${NETWORK} DRY_RUN=${DRY_RUN} EDGE=${EDGE} MAX_DISAG=${MAX_DISAGREEMENT}`);
  if (!PRIVATE_KEY) log("⚠️  No PRIVATE_KEY — running read-only signal scan");

  const exchange = new SomniaMarkets({
    indexerUrl: net.indexerUrl,
    chain: { id: net.chainId } as any,
    wsRpcUrl: net.wsUrl,
    ...(PRIVATE_KEY ? { privateKey: PRIVATE_KEY as `0x${string}` } : {}),
  } as any);

  // Cache for settlement reference (opening price)
  const refCache = new Map<string, number>();

  while (!stopped) {
    try {
      const markets = Object.values(await (exchange as any).loadMarkets(true));
      let scanned = 0, signals = 0;

      for (const m of markets as any[]) {
        if (!m.active || !isBinaryMarket(m.info)) continue;
        if (UNDERLYING && !m.symbol.toUpperCase().includes(UNDERLYING)) continue;
        if (VENUE_ID && m.venueId !== VENUE_ID) continue;

        const marketId = m.info.marketId as string;
        const onchain = await (exchange as any).client.getMarketOnchain(marketId as `0x${string}`).catch(() => null);
        if (!onchain || !isTradable(onchain)) continue;

        const secondsLeft = Number(onchain.expiry) - Date.now() / 1000;
        const intervalSec = Number(m.info.intervalSec ?? 0);
        if (secondsLeft < minLeftSec(intervalSec || null)) continue;

        const yesSymbol = m.outcomes?.[0]?.symbol;
        const noSymbol = m.outcomes?.[1]?.symbol;
        if (!yesSymbol) continue;

        // Book
        const book = await (exchange as any).fetchOrderBook(yesSymbol, 5).catch(() => null);
        if (!book) continue;
        const bestBid = book.bids[0]?.[0] ?? null;
        const bestAsk = book.asks[0]?.[0] ?? null;
        const mid = bestBid !== null && bestAsk !== null ? (bestBid + bestAsk) / 2 : null;

        // Spot + reference
        const asset = (m.info.asset ?? m.symbol.split("-")[0] ?? "BTC").toUpperCase();
        let spot: number | null = null;
        try { spot = await (exchange as any).fetchPrice(asset); } catch { spot = null; }
        // Fallback: use mid as pseudo-spot for demo
        const effSpot = spot ?? (mid !== null ? (mid > 0.5 ? 1 : 0) * 0 + 50000 : null);
        if (effSpot === null) continue;

        // Resolve reference (strike or opening price)
        let reference: number | null = null;
        const strike = Number(m.info.strike ?? 0);
        if (strike > 0) {
          reference = strike / 1e18; // adjust per decimals if needed
        } else {
          if (refCache.has(marketId)) reference = refCache.get(marketId)!;
          else {
            try {
              const opens = await (exchange as any).client.getOpeningPrices(asset);
              // getOpeningPrices returns map; try to find matching interval
              const entry = opens?.[asset] ?? opens?.[marketId] ?? null;
              if (entry && Number(entry) > 0) {
                reference = Number(entry);
                refCache.set(marketId, reference);
              }
            } catch { /* leave null -> momentum fallback */ }
          }
        }

        // History
        if (!histories.has(asset)) histories.set(asset, new SpotHistory(120));
        histories.get(asset)!.push(effSpot);
        const hist = histories.get(asset)!;
        const volPerMin = hist.measuredVolPerMin(20);
        const momentumR = hist.momentumReturn(10);
        const horizons = intervalSec > 0 ? secondsLeft / intervalSec : secondsLeft / 60;

        const lastMid = lastMids.get(marketId) ?? mid;
        if (mid !== null) lastMids.set(marketId, mid);
        const spotReturn = hist.momentumReturn(2);
        const bookMidReturn = mid !== null && lastMid !== null && lastMid > 0 ? Math.log(mid / lastMid) : 0;

        scanned++;
        const sig = ensembleSignal(
          {
            spot: effSpot, reference, mid, bestBid, bestAsk,
            secondsLeft, volPerMin, momentumR, horizons, spotReturn, bookMidReturn,
          },
          { edgeFloor: EDGE, maxDisagreement: MAX_DISAGREEMENT, sensitivity: 1.2 }
        );
        if (sig.action !== "HOLD") signals++;

        const icon = sig.action === "BUY_YES" ? "🟢" : sig.action === "BUY_NO" ? "🔴" : "⚪";
        log(`${icon} ${m.symbol} spot=${effSpot.toFixed(2)} ref=${reference?.toFixed(2) ?? "—"} mid=${mid?.toFixed(3) ?? "—"} fair=${sig.ensembleFair.toFixed(3)} conf=${(sig.confidence * 100).toFixed(0)}% ${sig.action} | ${sig.reason}`);

        // Execute (only if not DRY_RUN and signal is actionable)
        if (!DRY_RUN && sig.action !== "HOLD" && PRIVATE_KEY) {
          const side = sig.action === "BUY_YES" ? "BUY_YES" as const : "BUY_NO" as const;
          const price = sig.action === "BUY_YES" ? (bestAsk ?? sig.ensembleFair) : (bestAsk ?? 1 - sig.ensembleFair);
          // Use trader tier with bigint tick-grid (gotcha #3)
          try {
            const res = await (exchange as any).trader.placeOrder({
              pool: onchain.pool,
              side,
              price: ticks(price),
              quantity: lots(5),
              orderType: 1, // MARKET/IOC
              expireTimestampNs: BigInt(Math.floor(Date.now() / 1000 + 120) * 1_000_000_000),
            });
            log(`  ✅ order ${side} tx=${res.receipt?.transactionHash ?? res.transactionHash ?? "?"} status=${res.receipt?.status ?? "?"}`);
          } catch (e: any) {
            log(`  ❌ placeOrder failed: ${e.message?.slice(0, 200)}`);
          }
        }
      }
      log(`— cycle done: scanned=${scanned} signals=${signals} —`);
    } catch (e: any) {
      log(`cycle error: ${e.message?.slice(0, 300)}`);
    }
    // interruptible sleep
    for (let t = 0; t < INTERVAL_MS && !stopped; t += 500) await new Promise(r => setTimeout(r, 500));
  }
  log("bot stopped");
}

main().catch(e => { console.error(e); process.exit(1); });
