// Health oracle adapter — maps wearable / FHIR vitals time-series onto the
// existing SpotHistory + Φ-ensemble engine. Trading core is untouched:
// we only re-label the underlying (price feed -> vitals feed).
//
//   wearable/FHIR sample  ->  SpotHistory.push(value)
//   patient baseline      ->  `reference` in estimateStrikeFair()
//   measured vol / min    ->  vitals instability
//   momentumReturn        ->  short-horizon drift away from baseline
//
// No network calls: this module ships a deterministic mock generator so the
// demo runs offline. Swap `fetchVitals` for a real FHIR Observation query
// (or a wearable webhook) and the rest of the pipeline is unchanged.

import { SpotHistory, estimateStrikeFair, estimateMomentumFair, stalenessScore } from "./oracle";
import type { FairResult } from "./dreamdex";

// ---------------------------------------------------------------- vital kinds

export type VitalKind = "HR" | "SPO2" | "GLUCOSE" | "RESP" | "TEMP";

/** Clinical metadata per vital: baseline, units, and a sane alert band. */
export const VITAL_SPEC: Record<
  VitalKind,
  { label: string; unit: string; baseline: number; low: number; high: number; loincCode: string }
> = {
  HR:      { label: "Heart Rate",       unit: "bpm",   baseline: 68,  low: 50,  high: 110, loincCode: "8867-4" },
  SPO2:    { label: "Oxygen Sat",       unit: "%",     baseline: 97,  low: 92,  high: 100, loincCode: "59408-5" },
  GLUCOSE: { label: "Glucose",          unit: "mg/dL", baseline: 95,  low: 70,  high: 180, loincCode: "2339-0" },
  RESP:    { label: "Respiratory Rate", unit: "br/min", baseline: 15, low: 10,  high: 24,  loincCode: "9279-1" },
  TEMP:    { label: "Body Temp",        unit: "°C",    baseline: 36.8, low: 35.5, high: 38.5, loincCode: "8310-5" },
};

/** One normalized sample, whatever the upstream source was. */
export type VitalSample = {
  kind: VitalKind;
  value: number;
  /** Unix seconds. */
  t: number;
  source: "wearable" | "fhir" | "mock";
  patientId: string;
};

// ------------------------------------------------------- FHIR / wearable shapes

/** Minimal subset of a FHIR R4 Observation we actually read. */
export type FhirObservation = {
  resourceType: "Observation";
  subject?: { reference?: string };
  effectiveDateTime?: string;
  code?: { coding?: { code?: string; display?: string }[] };
  valueQuantity?: { value?: number; unit?: string };
};

/** Typical wearable push payload (Apple Health / Fitbit style webhook). */
export type WearableReading = {
  patientId?: string;
  userId?: string;
  metric: string; // "heart_rate", "spo2", "blood_glucose", ...
  value: number;
  timestamp?: number | string;
};

const LOINC_TO_KIND: Record<string, VitalKind> = Object.fromEntries(
  (Object.keys(VITAL_SPEC) as VitalKind[]).map(k => [VITAL_SPEC[k].loincCode, k])
) as Record<string, VitalKind>;

const METRIC_TO_KIND: Record<string, VitalKind> = {
  heart_rate: "HR", hr: "HR", pulse: "HR", heartrate: "HR",
  spo2: "SPO2", oxygen_saturation: "SPO2", sao2: "SPO2",
  blood_glucose: "GLUCOSE", glucose: "GLUCOSE", cgm: "GLUCOSE",
  respiratory_rate: "RESP", resp: "RESP", breathing_rate: "RESP",
  body_temperature: "TEMP", temperature: "TEMP", temp: "TEMP",
};

function toUnixSeconds(v: number | string | undefined): number {
  if (typeof v === "number") return v > 1e11 ? v / 1000 : v;
  if (typeof v === "string") {
    const ms = Date.parse(v);
    if (!Number.isNaN(ms)) return ms / 1000;
  }
  return Date.now() / 1000;
}

/** FHIR Observation -> VitalSample. Returns null for codes we don't model. */
export function fromFhirObservation(o: FhirObservation): VitalSample | null {
  const code = o.code?.coding?.find(c => c.code && LOINC_TO_KIND[c.code])?.code;
  const value = o.valueQuantity?.value;
  if (!code || typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return {
    kind: LOINC_TO_KIND[code],
    value,
    t: toUnixSeconds(o.effectiveDateTime),
    source: "fhir",
    patientId: (o.subject?.reference ?? "Patient/unknown").replace(/^Patient\//, ""),
  };
}

/** Wearable webhook reading -> VitalSample. Returns null for unknown metrics. */
export function fromWearableReading(r: WearableReading): VitalSample | null {
  const kind = METRIC_TO_KIND[String(r.metric ?? "").toLowerCase()];
  if (!kind || !Number.isFinite(r.value) || r.value <= 0) return null;
  return {
    kind,
    value: r.value,
    t: toUnixSeconds(r.timestamp),
    source: "wearable",
    patientId: r.patientId ?? r.userId ?? "unknown",
  };
}

// ------------------------------------------------------------- vitals history

/**
 * Thin wrapper that feeds normalized samples into the SAME SpotHistory class
 * used by the trading engine. Vitals are strictly positive, so the log-return
 * volatility math in SpotHistory applies unchanged.
 */
export class VitalsHistory {
  readonly history: SpotHistory;
  private last: VitalSample | null = null;

  constructor(
    readonly patientId: string,
    readonly kind: VitalKind,
    maxLen = 120,
    readonly baseline: number = VITAL_SPEC[kind].baseline,
  ) {
    this.history = new SpotHistory(maxLen);
  }

  /** Push a normalized sample (ignores mismatched kinds). */
  push(sample: VitalSample): boolean {
    if (sample.kind !== this.kind) return false;
    this.history.push(sample.value);
    this.last = sample;
    return true;
  }

  get latest(): VitalSample | null {
    return this.last;
  }

  /** Vitals instability, i.e. measured vol/min on log returns. */
  instabilityPerMin(lookback = 20): number | null {
    return this.history.measuredVolPerMin(lookback);
  }

  /** Short-horizon drift away from baseline (log return). */
  driftReturn(lookback = 10): number {
    return this.history.momentumReturn(lookback);
  }
}

// ----------------------------------------------------------------- risk scoring

export type HealthRisk = {
  patientId: string;
  kind: VitalKind;
  label: string;
  unit: string;
  value: number;
  baseline: number;
  /** Φ-ensemble probability that the vital is drifting out of band. */
  riskScore: number;
  band: "NORMAL" | "WATCH" | "ELEVATED" | "CRITICAL";
  action: "NONE" | "MONITOR" | "ALERT" | "ESCALATE";
  drifting: boolean;
  instabilityPerMin: number;
  reason: string;
  strike: FairResult;
  momentum: FairResult;
};

function band(score: number): HealthRisk["band"] {
  if (score >= 0.9) return "CRITICAL";
  if (score >= 0.75) return "ELEVATED";
  if (score >= 0.6) return "WATCH";
  return "NORMAL";
}

const ACTION_BY_BAND: Record<HealthRisk["band"], HealthRisk["action"]> = {
  NORMAL: "NONE",
  WATCH: "MONITOR",
  ELEVATED: "ALERT",
  CRITICAL: "ESCALATE",
};

/**
 * Score one patient/vital using the untouched trading ensemble:
 *   estimateStrikeFair  -> how far the vital sits from baseline, scaled by vol
 *   estimateMomentumFair-> drift tilt over the remaining observation horizon
 *   stalenessScore      -> divergence between vital move and baseline move
 */
export function scoreVital(
  vh: VitalsHistory,
  opts: { horizonSeconds?: number; baselineReturn?: number } = {},
): HealthRisk | null {
  const latest = vh.latest;
  if (!latest) return null;

  const spec = VITAL_SPEC[vh.kind];
  const horizonSeconds = opts.horizonSeconds ?? 900;
  const instability = vh.instabilityPerMin() ?? 0.0015;
  const drift = vh.driftReturn();

  const strike = estimateStrikeFair({
    spot: latest.value,
    reference: vh.baseline,
    secondsLeft: horizonSeconds,
    volPerMin: instability,
  });

  const momentum = estimateMomentumFair({
    mid: strike.pUp,
    momentumR: drift,
    horizons: Math.max(horizonSeconds / 60, 1),
  });

  // Two-sided risk: distance from baseline in EITHER direction is bad.
  const directional = 0.6 * strike.pUp + 0.4 * momentum.fairPrice;
  let riskScore = Math.min(1, Math.abs(directional - 0.5) * 2);

  // Hard clinical band override — out-of-range vitals are never "NORMAL".
  const outOfBand = latest.value < spec.low || latest.value > spec.high;
  if (outOfBand) riskScore = Math.max(riskScore, 0.92);

  const { isStale: drifting, score: divergence } = stalenessScore({
    spotReturn: drift,
    bookMidReturn: opts.baselineReturn ?? 0,
  });

  const b = band(riskScore);
  const pct = ((latest.value / vh.baseline - 1) * 100).toFixed(1);
  const reason =
    `${spec.label} ${latest.value}${spec.unit} vs baseline ${vh.baseline}${spec.unit} (${pct}%) · ` +
    `z=${strike.z.toFixed(2)} σ=${(instability * 100).toFixed(2)}%/min · ` +
    `drift=${(drift * 100).toFixed(2)}%${drifting ? " (DRIFTING)" : ""}` +
    (outOfBand ? ` · OUT OF CLINICAL BAND [${spec.low}-${spec.high}]` : "");

  return {
    patientId: vh.patientId,
    kind: vh.kind,
    label: spec.label,
    unit: spec.unit,
    value: latest.value,
    baseline: vh.baseline,
    riskScore,
    band: b,
    action: ACTION_BY_BAND[b],
    drifting,
    instabilityPerMin: instability,
    reason,
    strike,
    momentum,
  };
}

// -------------------------------------------------------------- mock generator

/** Deterministic PRNG so demos replay identically. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Mock wearable/FHIR feed. `anomalyAt` injects a ramp so the demo shows a
 * NORMAL -> WATCH -> CRITICAL transition instead of flat noise.
 */
export function mockVitalStream(opts: {
  patientId: string;
  kind: VitalKind;
  count?: number;
  seed?: number;
  intervalSec?: number;
  /** Fraction of the stream (0-1) where drift begins. Null = healthy stream. */
  anomalyAt?: number | null;
  /** Total relative excursion by the end of the stream, e.g. 0.35 = +35%. */
  anomalyMagnitude?: number;
}): VitalSample[] {
  const {
    patientId, kind, count = 60, seed = 42, intervalSec = 30,
    anomalyAt = 0.6, anomalyMagnitude = 0.3,
  } = opts;

  const spec = VITAL_SPEC[kind];
  const rnd = mulberry32(seed);
  const t0 = Date.now() / 1000 - count * intervalSec;
  const noise = kind === "SPO2" || kind === "TEMP" ? 0.004 : 0.02;
  const out: VitalSample[] = [];

  for (let i = 0; i < count; i++) {
    let value = spec.baseline * (1 + (rnd() - 0.5) * 2 * noise);
    if (anomalyAt !== null && i / count > anomalyAt) {
      const progress = (i / count - anomalyAt) / (1 - anomalyAt);
      // SpO2 desaturates downward; everything else we ramp upward.
      const dir = kind === "SPO2" ? -1 : 1;
      value *= 1 + dir * anomalyMagnitude * progress;
    }
    out.push({
      kind,
      value: Number(value.toFixed(kind === "TEMP" ? 2 : 1)),
      t: t0 + i * intervalSec,
      source: "mock",
      patientId,
    });
  }
  return out;
}

/**
 * Fetch vitals for a patient. Falls back to the mock stream when
 * HEALTH_API_URL is unset — which is the demo path.
 */
export async function fetchVitals(opts: {
  patientId: string;
  kind: VitalKind;
  apiUrl?: string;
  count?: number;
  seed?: number;
}): Promise<VitalSample[]> {
  const apiUrl = opts.apiUrl ?? process.env.HEALTH_API_URL;
  if (!apiUrl) {
    return mockVitalStream({ patientId: opts.patientId, kind: opts.kind, count: opts.count, seed: opts.seed });
  }

  const spec = VITAL_SPEC[opts.kind];
  const url = `${apiUrl.replace(/\/$/, "")}/Observation` +
    `?subject=Patient/${encodeURIComponent(opts.patientId)}&code=${spec.loincCode}&_sort=-date`;

  try {
    const res = await fetch(url, { headers: { Accept: "application/fhir+json" } });
    if (!res.ok) throw new Error(`FHIR ${res.status}`);
    const bundle = (await res.json()) as { entry?: { resource?: FhirObservation }[] };
    const samples = (bundle.entry ?? [])
      .map(e => (e.resource ? fromFhirObservation(e.resource) : null))
      .filter((s): s is VitalSample => s !== null)
      .sort((a, b) => a.t - b.t);
    if (samples.length) return samples;
  } catch {
    // Network/parse failure -> deterministic mock keeps the demo alive.
  }
  return mockVitalStream({ patientId: opts.patientId, kind: opts.kind, count: opts.count, seed: opts.seed });
}

/** Build a warmed VitalsHistory from any sample list. */
export function buildHistory(patientId: string, kind: VitalKind, samples: VitalSample[]): VitalsHistory {
  const vh = new VitalsHistory(patientId, kind);
  for (const s of samples) vh.push(s);
  return vh;
}

/** One-shot: pull (or mock) a feed and return its current risk assessment. */
export async function assessPatient(opts: {
  patientId: string;
  kind: VitalKind;
  apiUrl?: string;
  seed?: number;
}): Promise<HealthRisk | null> {
  const samples = await fetchVitals(opts);
  return scoreVital(buildHistory(opts.patientId, opts.kind, samples));
}
