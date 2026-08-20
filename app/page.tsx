"use client";
import { useEffect, useMemo, useState } from "react";
import { HealthCard } from "../components/HealthCard";
import type { HealthRisk, VitalKind } from "../lib/health-oracle";
import { VITAL_SPEC } from "../lib/health-oracle";

const KINDS: VitalKind[] = ["HR", "SPO2", "GLUCOSE", "RESP", "TEMP"];
const MOCK_RISKS: HealthRisk[] = [
  { patientId: "P-001", kind: "HR", label: "Heart Rate", unit: "bpm", value: 98, baseline: 68, riskScore: 0.88, band: "ELEVATED", action: "ALERT", drifting: true, instabilityPerMin: 0.018, reason: "Heart Rate 98bpm vs baseline 68bpm (+44.1%) · z=1.42 σ=1.80%/min · drift=+18% (DRIFTING) · OUT OF BAND [50-110] is false — trending high", strike: { pUp: 0.78, fairPrice: 0.78, z: 1.42, sigma: 0.018, sigmaAbs: 0.018, model: "strike" } as never, momentum: { pUp: 0.62, fairPrice: 0.62, z: 0, sigma: 0, sigmaAbs: 0, model: "momentum" } as never },
  { patientId: "P-001", kind: "SPO2", label: "Oxygen Sat", unit: "%", value: 94.2, baseline: 97, riskScore: 0.72, band: "WATCH", action: "MONITOR", drifting: false, instabilityPerMin: 0.004, reason: "Oxygen Sat 94.2% vs baseline 97% (-2.9%) · z=-0.72 σ=0.40%/min · drift=-1.2%", strike: { pUp: 0.28, fairPrice: 0.28, z: -0.72, sigma: 0.004, sigmaAbs: 0.004, model: "strike" } as never, momentum: { pUp: 0.31, fairPrice: 0.31, z: 0, sigma: 0, sigmaAbs: 0, model: "momentum" } as never },
  { patientId: "P-002", kind: "GLUCOSE", label: "Glucose", unit: "mg/dL", value: 168, baseline: 95, riskScore: 0.94, band: "CRITICAL", action: "ESCALATE", drifting: true, instabilityPerMin: 0.022, reason: "Glucose 168mg/dL vs baseline 95mg/dL (+76.8%) · OUT OF CLINICAL BAND [70-180] approaching high · z=2.1 (DRIFTING)", strike: { pUp: 0.91, fairPrice: 0.91, z: 2.1, sigma: 0.022, sigmaAbs: 0.022, model: "strike" } as never, momentum: { pUp: 0.88, fairPrice: 0.88, z: 0, sigma: 0, sigmaAbs: 0, model: "momentum" } as never },
];

export default function Home() {
  const [risks, setRisks] = useState<HealthRisk[]>(MOCK_RISKS);
  const [live, setLive] = useState(false);
  const [selected, setSelected] = useState<VitalKind | "ALL">("ALL");

  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const r = await fetch("/api/signals", { cache: "no-store" });
        if (!r.ok) return;
        const j = await r.json();
        const arr: HealthRisk[] = Array.isArray(j) ? j : (j.risks ?? j.signals ?? []);
        if (arr.length) { setRisks(arr); setLive(true); }
      } catch {}
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const filtered = useMemo(() => selected === "ALL" ? risks : risks.filter(r => r.kind === selected), [risks, selected]);
  const critical = risks.filter(r => r.band === "CRITICAL").length;
  const elevated = risks.filter(r => r.band === "ELEVATED").length;

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">BioSentinel AI</h1>
          <p className="text-sm text-slate-400">3-model vitals ensemble · {live ? "live" : "mock"} feed · {risks.length} signals · <span className="text-red-400">{critical} CRITICAL</span> · <span className="text-amber-400">{elevated} ELEVATED</span></p>
          <p className="mt-1 text-xs text-slate-500">UnivaBio — AI for Human Health · dataSource: {live ? "live" : "synthetic"} · seed ranges per VITAL_SPEC</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", ...KINDS] as const).map(k => (
            <button key={k} onClick={() => setSelected(k)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${selected === k ? "border-white bg-white text-black" : "border-white/15 bg-white/5 text-slate-300"}`}>{k === "ALL" ? "All" : `${k} ${VITAL_SPEC[k as VitalKind].label}`}</button>
          ))}
        </div>
      </header>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map(r => <HealthCard key={`${r.patientId}-${r.kind}`} r={r} />)}
      </div>
      {filtered.length === 0 && <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.02] p-8 text-center text-sm text-slate-500">No signals for {selected}</div>}
      <footer className="mt-8 text-center text-xs text-slate-600">BioSentinel · ensemble: strike Φ + momentum tilt + drift detector · <a className="underline" href="https://github.com/binasalama12/bio-sentinel">GitHub</a> · <a className="underline" href="https://bio-sentinel-ten.vercel.app">Live</a></footer>
    </main>
  );
}
