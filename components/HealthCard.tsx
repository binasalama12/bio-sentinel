"use client";
import type { HealthRisk } from "../lib/health-oracle";

const BAND_COLOR: Record<HealthRisk["band"], string> = {
  NORMAL: "#10b981",
  WATCH: "#eab308",
  ELEVATED: "#f97316",
  CRITICAL: "#ef4444",
};
const ACTION_LABEL: Record<HealthRisk["action"], string> = {
  NONE: "None",
  MONITOR: "Monitor",
  ALERT: "Alert",
  ESCALATE: "Escalate",
};

export function HealthCard({ r }: { r: HealthRisk }) {
  const pct = ((r.value / r.baseline - 1) * 100).toFixed(1);
  const bandColor = BAND_COLOR[r.band];
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-white">{r.label}</div>
          <div className="font-mono text-[11px] text-slate-400">{r.kind} · {r.patientId} · {r.unit}</div>
        </div>
        <span
          className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
          style={{ borderColor: bandColor, color: bandColor, background: bandColor + "18" }}
        >
          {r.band}
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-white">{r.value.toFixed(r.kind === "TEMP" ? 1 : 0)}</span>
        <span className="text-xs text-slate-400">{r.unit}</span>
        <span className={`text-xs font-mono ${Number(pct) > 0 ? "text-amber-300" : Number(pct) < 0 ? "text-sky-300" : "text-slate-400"}`}>{pct}% vs baseline</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.round(r.riskScore * 100)}%`, background: bandColor }} />
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px]">
        <span className="text-slate-400">risk {(r.riskScore * 100).toFixed(0)}% · {ACTION_LABEL[r.action]}</span>
        <span className={`font-mono ${r.drifting ? "text-amber-300" : "text-slate-500"}`}>{r.drifting ? "DRIFTING" : "stable"}</span>
      </div>
      <div className="mt-2 line-clamp-2 text-[11px] leading-snug text-slate-400">{r.reason}</div>
    </div>
  );
}
