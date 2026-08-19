export function SignalBadge({ action, confidence }: { action: string; confidence: number }) {
  const c = confidence > 0.7 ? "emerald" : confidence > 0.5 ? "amber" : "slate";
  return <span className={`px-2 py-1 rounded-full text-xs font-bold bg-${c}-500/20 text-${c}-300`}>{action} · {(confidence*100).toFixed(0)}%</span>;
}
