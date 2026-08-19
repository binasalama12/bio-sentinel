"use client";
import type { CopyLeader } from "../../lib/types";
const LEADERS: CopyLeader[] = [
  { address: "0x1234...abcd", name: "OracleSentinel", pnl: 342.5, winRate: 0.62, trades: 128, followers: 42, avatar: "🤖" },
  { address: "0x5678...ef01", name: "StaleHunter", pnl: 198.0, winRate: 0.58, trades: 89, followers: 27, avatar: "⚡" },
  { address: "0x9abc...2345", name: "MomentumX", pnl: 87.3, winRate: 0.54, trades: 203, followers: 15, avatar: "📈" },
];
export default function CopyTrading() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-8">
      <h1 className="text-2xl font-black">Copy-Trading Leaderboard</h1>
      <p className="text-sm text-slate-400 mt-1">Follow top predictors · on-chain proof · slippage guard · auto IOC mirror</p>
      <div className="mt-6 space-y-3">
        {LEADERS.map((l, i) => (
          <div key={l.address} className="glass rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="text-2xl">{l.avatar}</div>
              <div>
                <div className="font-bold">#{i+1} {l.name} <span className="text-xs font-mono text-slate-400">{l.address}</span></div>
                <div className="text-xs text-slate-400">{l.trades} trades · {(l.winRate*100).toFixed(0)}% win · {l.followers} followers</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-black text-emerald-300">+{l.pnl} USDso</div>
              <button className="mt-1 px-4 py-1.5 rounded-full bg-violet-600 text-white text-xs font-bold hover:bg-violet-500">Copy 1-click</button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 glass rounded-xl p-4 text-sm text-slate-300">
        <b>How copy works:</b> followers mirror leader fills via IOC crosses. Dedup by txHash · slippage check (maxSlippageBps) · size multiplier. DRY_RUN safe.
      </div>
    </main>
  );
}
