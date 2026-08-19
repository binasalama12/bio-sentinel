"use client";
import { useEffect, useState } from "react";
import { MarketCard } from "../../components/MarketCard";
import type { MarketSignal } from "../../lib/types";
const MOCK: MarketSignal[] = [
  { marketId: "0x01", symbol: "BTC-0-26AUG26-1600", asset: "BTC", yesSymbol: "BTC-0-26AUG26-1600/USDso#YES", noSymbol: "BTC-0-26AUG26-1600/USDso#NO", spot: 63820, reference: 63475.6, fairPrice: 0.805, pUp: 0.805, mid: 0.765, bestBid: 0.74, bestAsk: 0.775, edge: 0.04, tilt: 0.04, model: "strike", action: "BUY_YES", confidence: 0.78, reason: "strike z=0.88 σ=0.97% + momentum blend | BUY_YES edge +4.0% ask=0.775", expiry: Date.now()/1000+1800, secondsLeft: 1800, oracleQuestionId: "12345" },
  { marketId: "0x02", symbol: "ETH-0-26AUG26-1600", asset: "ETH", yesSymbol: "ETH-0-26AUG26-1600/USDso#YES", noSymbol: "ETH-0-26AUG26-1600/USDso#NO", spot: 3120, reference: 3102, fairPrice: 0.62, pUp: 0.62, mid: 0.485, bestBid: 0.46, bestAsk: 0.51, edge: 0.135, tilt: 0.02, model: "strike", action: "BUY_YES", confidence: 0.65, reason: "strike z=0.56 σ=1.11% | BUY_YES edge +13.5%", expiry: Date.now()/1000+1750, secondsLeft: 1750, oracleQuestionId: "12346" },
  { marketId: "0x03", symbol: "BTC-6389760-26AUG26-1540", asset: "BTC", yesSymbol: "BTC-6389760-26AUG26-1540/USDso#YES", noSymbol: "BTC-6389760-26AUG26-1540/USDso#NO", spot: 63820, reference: 63897.6, fairPrice: 0.42, pUp: 0.42, mid: 0.58, bestBid: 0.55, bestAsk: 0.61, edge: -0.16, tilt: 0, model: "strike", action: "BUY_NO", confidence: 0.61, reason: "strike z=-0.31 σ=0.97% | BUY_NO edge 16.0% (NO fair 0.580 ask 0.450)", expiry: Date.now()/1000+900, secondsLeft: 900, oracleQuestionId: "12347" },
];
export default function Markets() {
  const [signals, setSignals] = useState<MarketSignal[]>(MOCK);
  useEffect(() => {
    const id = setInterval(async () => {
      try { const r = await fetch("/api/signals", {cache:"no-store"}); if(r.ok){const j=await r.json(); if(Array.isArray(j) && j.length) setSignals(j);} } catch{}
    }, 5000);
    return () => clearInterval(id);
  }, []);
  return <main className="mx-auto max-w-6xl px-5 py-8"><h1 className="text-2xl font-black">Markets</h1><p className="text-sm text-slate-400">Live Event Contract windows · edge ≥ 3% · IOC cross · {signals.length} markets</p><div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{signals.map(s=><MarketCard key={s.marketId} s={s}/>)}</div></main>;
}
