"use client";
import { useEffect, useState } from "react";
import { MarketCard } from "../components/MarketCard";
import type { MarketSignal } from "../lib/types";

// Mock signals for demo (replaced by live /api/signals when backend connected)
const MOCK: MarketSignal[] = [
  { marketId: "0x01", symbol: "BTC-0-26AUG26-1600", asset: "BTC", yesSymbol: "BTC-0-26AUG26-1600/USDso#YES", noSymbol: "BTC-0-26AUG26-1600/USDso#NO", spot: 63820, reference: 63475.6, fairPrice: 0.805, pUp: 0.805, mid: 0.765, bestBid: 0.74, bestAsk: 0.775, edge: 0.04, tilt: 0.04, model: "strike", action: "BUY_YES", confidence: 0.78, reason: "strike z=0.88 σ=0.97% + momentum blend | BUY_YES edge +4.0% ask=0.775", expiry: Date.now()/1000+1800, secondsLeft: 1800, oracleQuestionId: "12345" },
  { marketId: "0x02", symbol: "ETH-0-26AUG26-1600", asset: "ETH", yesSymbol: "ETH-0-26AUG26-1600/USDso#YES", noSymbol: "ETH-0-26AUG26-1600/USDso#NO", spot: 3120, reference: 3102, fairPrice: 0.62, pUp: 0.62, mid: 0.485, bestBid: 0.46, bestAsk: 0.51, edge: 0.135, tilt: 0.02, model: "strike", action: "BUY_YES", confidence: 0.65, reason: "strike z=0.56 σ=1.11% | BUY_YES edge +13.5%", expiry: Date.now()/1000+1800, secondsLeft: 1750 },
  { marketId: "0x03", symbol: "BTC-6389760-26AUG26-1540", asset: "BTC", yesSymbol: "BTC-6389760-26AUG26-1540/USDso#YES", noSymbol: "BTC-6389760-26AUG26-1540/USDso#NO", spot: 63820, reference: 63897.6, fairPrice: 0.42, pUp: 0.42, mid: 0.58, bestBid: 0.55, bestAsk: 0.61, edge: -0.16, tilt: 0, model: "strike", action: "BUY_NO", confidence: 0.61, reason: "strike z=-0.31 σ=0.97% | BUY_NO edge 16.0% (NO fair 0.580 ask 0.450)", expiry: Date.now()/1000+900, secondsLeft: 900 },
];

export default function Home() {
  const [signals, setSignals] = useState<MarketSignal[]>(MOCK);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const r = await fetch("/api/signals", { cache: "no-store" });
        if (r.ok) { const j = await r.json(); if (Array.isArray(j) && j.length) { setSignals(j); setLive(true); } }
      } catch {}
    }, 5000);
    return () => clearInterval(id);
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">BioSentinel <span className="text-violet-400">AI</span></h1>
          <p className="text-sm text-slate-400 mt-1">Early-warning health agent — wearable/FHIR vitals scored by a Φ-ensemble, alerts when patients drift from baseline · UnivaBio</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${live ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
          <span className="text-xs font-mono text-slate-400">{live ? "LIVE" : "DEMO"} · Shannon Testnet</span>
          <a href="https://docs.dreamdex.io/developers/event-contracts" target="_blank" className="ml-2 px-3 py-1.5 rounded-full bg-violet-600 text-white text-xs font-bold hover:bg-violet-500">Docs ↗</a>
        </div>
      </header>

      <section className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="glass rounded-2xl p-4">
          <div className="text-xs tracking-widest text-slate-400">3-MODEL VITALS ENSEMBLE</div>
          <div className="mt-2 text-sm leading-relaxed text-slate-200">Baseline Φ (tanh approx) + drift tilt (diffusive √h) + divergence detector. Risk band + clinical range override.</div>
        </div>
        <div className="glass rounded-2xl p-4">
          <div className="text-xs tracking-widest text-slate-400">COPY-TRADING</div>
          <div className="mt-2 text-sm text-slate-200">Follow top predictors 1-click. On-chain fill proof · slippage guard · size multiplier.</div>
          <a href="/copy-trading" className="mt-2 inline-block text-xs font-bold text-violet-300 hover:text-violet-200">Leaderboard →</a>
        </div>
        <div className="glass rounded-2xl p-4">
          <div className="text-xs tracking-widest text-slate-400">EXPLAINABLE AUDIT</div>
          <div className="mt-2 text-sm text-slate-200">Every alert shows its inputs: vital source, baseline, z-score, clinical band, timestamps.</div>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Live Patient Streams · Risk Signals</h2>
          <span className="text-xs font-mono text-slate-400">{signals.length} vitals windows · risk ≥ 0.60 · alert dispatch</span>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {signals.map(s => <MarketCard key={s.marketId} s={s} />)}
        </div>
      </section>

      <section className="mt-8 glass rounded-2xl p-5">
        <h3 className="font-bold">How it wins</h3>
        <ul className="mt-2 list-disc pl-5 text-sm text-slate-300 space-y-1">
          <li><b>Gotcha-proof:</b> on-chain status gate (Trading only), bigint tick-grid (InvalidPrice fix), Finalized redeem scan, marketId keying.</li>
          <li><b>Staleness edge:</b> profit when spot jumps 30bps but book hasn&apos;t — latency edge vs slow makers, not forecasting.</li>
          <li><b>Social loop:</b> copy-trading = viral distribution + builder fees (DreamDEX builderFeeBpsTimes1k).</li>
        </ul>
        <div className="mt-3 flex gap-2 text-xs font-mono">
          <code className="px-2 py-1 rounded bg-white/5">DRY_RUN=true tsx bot/index.ts</code>
          <code className="px-2 py-1 rounded bg-white/5">npm run dev</code>
        </div>
      </section>

      <footer className="mt-10 text-center text-xs text-slate-500">Built for Somnia × DreamDEX Event Contracts Hackathon · $5k · Aug 25–Sep 8 · Testnet first, mainnet ready.</footer>
    </main>
  );
}
