// PredicTrader AI — Social Copy-Trading Engine
// Followers mirror leader fills via IOC crosses. DRY_RUN safe.

export type CopyConfig = {
  leaderAddress: string;
  followerAddress: string;
  sizeMultiplier: number; // e.g. 0.5 = half size
  maxSlippageBps: number; // skip if price moved > X bps
  dryRun: boolean;
};

export type LeaderFill = {
  marketId: string;
  yesSymbol: string;
  side: "BUY_YES" | "BUY_NO";
  price: number;
  quantity: number;
  txHash: string;
  timestamp: number;
};

const recentFills = new Map<string, number>(); // txHash -> timestamp (dedup)

export function shouldCopy(fill: LeaderFill, cfg: CopyConfig, currentAsk?: number): { copy: boolean; reason: string } {
  if (recentFills.has(fill.txHash)) return { copy: false, reason: "duplicate tx" };
  if (currentAsk !== undefined) {
    const slippage = Math.abs(currentAsk - fill.price) / fill.price;
    if (slippage * 10000 > cfg.maxSlippageBps) {
      return { copy: false, reason: `slippage ${(slippage * 100).toFixed(2)}% > ${cfg.maxSlippageBps}bps` };
    }
  }
  return { copy: true, reason: "ok" };
}

export function markCopied(txHash: string) {
  recentFills.set(txHash, Date.now());
  // prune old
  for (const [k, t] of recentFills) if (Date.now() - t > 3600_000) recentFills.delete(k);
}

export function copySize(leaderQty: number, cfg: CopyConfig): number {
  return leaderQty * cfg.sizeMultiplier;
}
