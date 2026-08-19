// PredicTrader AI — 3-model ensemble signal
import { estimateStrikeFair, estimateMomentumFair, stalenessScore, SpotHistory } from "../lib/oracle";
import type { FairResult } from "../lib/dreamdex";

export type SignalInput = {
  spot: number;
  reference: number | null; // null when unresolvable
  mid: number | null; // order book mid (YES price)
  bestBid: number | null;
  bestAsk: number | null;
  secondsLeft: number;
  volPerMin: number | null;
  momentumR: number;
  horizons: number;
  spotReturn: number;
  bookMidReturn: number;
};

export type EnsembleSignal = FairResult & {
  ensembleFair: number;
  confidence: number;
  edge: number; // ensembleFair - mid
  action: "BUY_YES" | "BUY_NO" | "HOLD";
  reason: string;
};

const FALLBACK_VOL = 0.0005; // 5 bps/min warmup
const MIN_VOL = 0.0003;

export function ensembleSignal(input: SignalInput, opts?: {
  edgeFloor?: number; // OF_EDGE
  maxDisagreement?: number;
  sensitivity?: number;
}): EnsembleSignal {
  const edgeFloor = opts?.edgeFloor ?? 0.03;
  const maxDisagreement = opts?.maxDisagreement ?? 0.35;
  const sensitivity = opts?.sensitivity ?? 1.2;

  const vol = input.volPerMin ?? FALLBACK_VOL;
  let primary: FairResult;
  let reason = "";

  // Model 1: Strike pricing when reference resolves
  if (input.reference !== null && input.reference > 0) {
    primary = estimateStrikeFair({
      spot: input.spot,
      reference: input.reference,
      secondsLeft: input.secondsLeft,
      volPerMin: vol,
      minVol: MIN_VOL,
    });
    reason = `strike z=${primary.z.toFixed(2)} σ=${(primary.sigma * 100).toFixed(2)}%`;
  } else if (input.mid !== null) {
    // Model 2: Momentum tilt fallback
    primary = estimateMomentumFair({
      mid: input.mid,
      momentumR: input.momentumR,
      horizons: input.horizons,
      sensitivity,
    });
    reason = `momentum tilt=${primary.tilt > 0 ? "+" : ""}${(primary.tilt * 100).toFixed(1)}bps`;
  } else {
    // No model can price this
    return {
      pUp: 0.5, fairPrice: 0.5, z: 0, sigma: 0, spot: input.spot, reference: 0, tilt: 0,
      model: "staleness", ensembleFair: 0.5, confidence: 0, edge: 0, action: "HOLD",
      reason: "no reference & no mid — skip",
    };
  }

  // Model 3: Staleness boost — if spot moved but book didn't, increase confidence
  const stale = stalenessScore({ spotReturn: input.spotReturn, bookMidReturn: input.bookMidReturn });
  let confidence = 0.55;
  let ensembleFair = primary.fairPrice;

  if (primary.model === "strike") {
    // Blend in momentum tilt as secondary (15% weight) when both available
    if (input.mid !== null) {
      const secondary = estimateMomentumFair({
        mid: input.mid, momentumR: input.momentumR, horizons: input.horizons, sensitivity,
      });
      ensembleFair = 0.85 * primary.fairPrice + 0.15 * secondary.fairPrice;
      reason += ` + momentum blend`;
    }
    confidence = 0.7 + Math.min(0.2, Math.abs(primary.z) * 0.08);
  } else {
    confidence = 0.45 + Math.min(0.25, Math.abs(primary.tilt) * 8);
  }

  if (stale.isStale) {
    confidence = Math.min(0.92, confidence + 0.15);
    reason += ` | STALE score=${(stale.score * 100).toFixed(2)}%`;
  }

  const midForEdge = input.mid ?? 0.5;
  const edge = ensembleFair - midForEdge;

  // Edge band: floor + ceiling
  let action: EnsembleSignal["action"] = "HOLD";
  const absEdge = Math.abs(edge);
  const disagreement = Math.abs(ensembleFair - midForEdge);

  if (disagreement > maxDisagreement) {
    reason += ` | MUZZLED (disagreement ${(disagreement * 100).toFixed(1)}% > ${(maxDisagreement * 100).toFixed(0)}%)`;
  } else if (edge > edgeFloor && input.bestAsk !== undefined && input.bestAsk !== null) {
    // YES is cheap
    if (ensembleFair > (input.bestAsk ?? 1)) {
      action = "BUY_YES";
      reason += ` | BUY_YES edge +${(edge * 100).toFixed(1)}% ask=${input.bestAsk?.toFixed(3)}`;
    }
  } else if (edge < -edgeFloor && input.bestBid !== undefined && input.bestBid !== null) {
    // YES is rich => NO is cheap (BUY_NO)
    if (input.bestAsk !== null) {
      // Check NO leg: fair NO = 1 - ensembleFair, ask NO = 1 - bestBid
      const fairNo = 1 - ensembleFair;
      const askNo = 1 - (input.bestBid ?? 0);
      if (fairNo > askNo + edgeFloor * 0.5) {
        action = "BUY_NO";
        reason += ` | BUY_NO edge ${(Math.abs(edge) * 100).toFixed(1)}% (NO fair ${fairNo.toFixed(3)} ask ${askNo.toFixed(3)})`;
      }
    }
  }

  return { ...primary, ensembleFair, confidence, edge, action, reason };
}
