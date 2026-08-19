"use client";
import type { MarketSignal } from "../lib/types";

export function MarketCard({ s }: { s: MarketSignal }) {
  const pct = (s.fairPrice * 100).toFixed(1);
  const edgeBps = (s.edge * 10000).toFixed(0);
  const isYes = s.action === "BUY_YES";
  const isNo = s.action === "BUY_NO";
  return (
    <div className="glass rounded-2xl p-5 hover:border-violet-500/30 transition">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs tracking-widest text-violet-300 font-mono">{s.asset} · {s.symbol}</div>
          <div className="text-sm text-slate-400">{s.secondsLeft > 0 ? `${Math.floor(s.secondsLeft / 60)}m left` : "expired"} · {s.model}</div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${isYes ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : isNo ? "bg-rose-500/20 text-rose-300 border border-rose-500/30" : "bg-slate-700/50 text-slate-300"}`}>
          {s.action === "HOLD" ? "HOLD" : s.action.replace("_", " ")}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <div className="glass rounded-xl p-3 text-center">
          <div className="text-[10px] tracking-widest text-slate-400">FAIR (AI)</div>
          <div className="text-xl font-black text-white">{pct}%</div>
          <div className="text-[10px] text-slate-400">pUp {s.pUp.toFixed(3)}</div>
        </div>
        <div className="glass rounded-xl p-3 text-center">
          <div className="text-[10px] tracking-widest text-slate-400">MID / ASK</div>
          <div className="text-xl font-bold text-white">{s.mid !== null ? (s.mid * 100).toFixed(1) + "%" : "—"}</div>
          <div className="text-[10px] text-slate-400">ask {s.bestAsk?.toFixed(3) ?? "—"}</div>
        </div>
        <div className={`rounded-xl p-3 text-center border ${Number(edgeBps) > 0 ? "bg-emerald-500/10 border-emerald-500/20" : Number(edgeBps) < 0 ? "bg-rose-500/10 border-rose-500/20" : "glass"}`}>
          <div className="text-[10px] tracking-widest text-slate-400">EDGE</div>
          <div className={`text-xl font-black ${Number(edgeBps) > 0 ? "text-emerald-300" : Number(edgeBps) < 0 ? "text-rose-300" : "text-slate-300"}`}>{edgeBps} bps</div>
          <div className="text-[10px] text-slate-400">conf {(s.confidence * 100).toFixed(0)}%</div>
        </div>
      </div>
      <div className="mt-3 text-xs text-slate-400 font-mono truncate" title={s.reason}>{s.reason}</div>
      {s.oracleQuestionId && (
        <a href={`https://prd.oracle.somnia.host/questions/${s.oracleQuestionId}?view=graph`} target="_blank" className="mt-2 inline-flex text-xs text-violet-300 hover:text-violet-200">🔍 Audit oracle →</a>
      )}
      <div className="mt-3 flex gap-2">
        <button className={`flex-1 py-2 rounded-xl text-sm font-bold transition ${isYes ? "bg-emerald-500 text-white hover:bg-emerald-400" : "bg-white/5 text-slate-400"}`}>Buy YES {s.bestAsk ? `@ ${(s.bestAsk * 100).toFixed(1)}%` : ""}</button>
        <button className={`flex-1 py-2 rounded-xl text-sm font-bold transition ${isNo ? "bg-rose-500 text-white hover:bg-rose-400" : "bg-white/5 text-slate-400"}`}>Buy NO</button>
      </div>
    </div>
  );
}
