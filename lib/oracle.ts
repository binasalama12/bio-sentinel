// Oracle helpers — resolve settlement reference + spot feed
import type { FairResult } from "./dreamdex";
import { phiApprox, clampProb } from "./dreamdex";

// Spot price history for volatility measurement
export class SpotHistory {
  private buf: { t: number; price: number }[] = [];
  constructor(private maxLen = 120) {}
  push(price: number) {
    this.buf.push({ t: Date.now() / 1000, price });
    if (this.buf.length > this.maxLen) this.buf.shift();
  }
  // Measured vol per minute (std of log returns)
  measuredVolPerMin(lookback = 20): number | null {
    if (this.buf.length < lookback + 1) return null;
    const slice = this.buf.slice(-lookback - 1);
    const rets: number[] = [];
    for (let i = 1; i < slice.length; i++) rets.push(Math.log(slice[i].price / slice[i - 1].price));
    const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
    const variance = rets.reduce((a, r) => a + (r - mean) ** 2, 0) / rets.length;
    const dtMin = (slice[slice.length - 1].t - slice[0].t) / 60 / (slice.length - 1);
    return Math.sqrt(variance / Math.max(dtMin, 0.1));
  }
  momentumReturn(lookback = 10): number {
    if (this.buf.length < lookback + 1) return 0;
    const a = this.buf[this.buf.length - lookback - 1].price;
    const b = this.buf[this.buf.length - 1].price;
    return Math.log(b / a);
  }
}

// Strike-model fair value: how far spot sits from reference, over time left, vs vol
export function estimateStrikeFair(opts: {
  spot: number;
  reference: number;
  secondsLeft: number;
  volPerMin: number; // measured or fallback
  minVol?: number;
}): FairResult {
  const { spot, reference, secondsLeft, minVol = 0.0003 } = opts;
  const vol = Math.max(opts.volPerMin, minVol);
  const hoursLeft = secondsLeft / 3600;
  // σ over remaining life ≈ volPerMin * sqrt(minutes left)
  const sigma = vol * Math.sqrt(Math.max(secondsLeft / 60, 1));
  const r = Math.log(spot / reference);
  const z = sigma > 1e-9 ? r / sigma : 0;
  const pUp = clampProb(phiApprox(z));
  return { pUp, fairPrice: pUp, z, sigma, spot, reference, tilt: 0, model: "strike" };
}

// Momentum tilt model: fair = mid + sensitivity * r (diffusive sqrt scaling)
export function estimateMomentumFair(opts: {
  mid: number;
  momentumR: number;
  horizons: number; // secondsLeft / windowSec
  maxHorizons?: number;
  sensitivity?: number;
}): FairResult {
  const { mid, momentumR, horizons, maxHorizons = 30, sensitivity = 1.2 } = opts;
  const h = Math.min(horizons, maxHorizons);
  // Diffusive: drift ~ sqrt(horizons), so scale momentum by sqrt(h)
  const scaledR = momentumR * Math.sqrt(h / Math.max(horizons, 1));
  const tilt = sensitivity * scaledR;
  const fair = clampProb(mid + tilt);
  return { pUp: fair, fairPrice: fair, z: 0, sigma: 0, spot: 0, reference: 0, tilt, model: "momentum" };
}

// Staleness detection: spot moved but book didn't
export function stalenessScore(opts: {
  spotReturn: number; // log return since last book snapshot
  bookMidReturn: number;
  threshold?: number;
}): { isStale: boolean; score: number } {
  const { spotReturn, bookMidReturn, threshold = 0.003 } = opts;
  const divergence = Math.abs(spotReturn - bookMidReturn);
  return { isStale: divergence > threshold, score: divergence };
}
