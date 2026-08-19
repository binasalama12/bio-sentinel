// PredicTrader AI — DreamDEX SDK wrapper with ALL gotchas handled
import { SomniaMarkets, isBinaryMarket } from "@somnia-chain/markets-sdk";

export const ADDRESSES = {
  testnet: {
    chainId: 50312,
    rpcUrl: "https://dream-rpc.somnia.network",
    indexerUrl: "https://stg.api.dreamdex.io/v0",
    wsUrl: "wss://stg.api.dreamdex.io/v0/ws/public",
  },
  mainnet: {
    chainId: 5031,
    rpcUrl: "https://api.infra.mainnet.somnia.network",
    indexerUrl: "https://api.dreamdex.io/v0",
    wsUrl: "wss://api.dreamdex.io/v0/ws/public",
  },
};

// --- Tick-grid helpers (Gotcha #3) ---
export const ONE = 10n ** 18n;
export const TICK = 1_000_000_000_000_000n; // 1e15 = 0.001 on 18-dec
export const LOT = TICK;

export function ticks(p: number): bigint {
  return BigInt(Math.round(p * Number(ONE / TICK))) * TICK;
}
export function lots(q: number): bigint {
  return BigInt(Math.floor(q * Number(ONE / LOT) + 1e-9)) * LOT;
}
export function quantize(human: number, decimals = 18): number {
  const raw = BigInt(Math.floor(human * 10 ** decimals));
  const snapped = (raw / LOT) * LOT;
  return Number(snapped) / 10 ** decimals;
}

// --- Probability math (tanh Φ approx, k=sqrt(2/pi)) ---
const K = Math.sqrt(2 / Math.PI); // 0.797884...
export function phiApprox(z: number): number {
  // Φ(z) ≈ 0.5 * (1 + tanh(k*z)), within 0.018 of true Φ
  return 0.5 * (1 + Math.tanh(K * z));
}
export function clampProb(p: number): number {
  return Math.max(0.001, Math.min(0.999, p));
}

// --- Exchange factory ---
export function createExchange(opts: { privateKey?: string; network?: string }) {
  const net = opts.network === "mainnet" ? ADDRESSES.mainnet : ADDRESSES.testnet;
  const cfg: any = {
    indexerUrl: net.indexerUrl,
    chain: { id: net.chainId },
    wsRpcUrl: net.wsUrl,
    addresses: undefined as any,
  };
  if (opts.privateKey) cfg.privateKey = opts.privateKey as `0x${string}`;
  return new SomniaMarkets(cfg);
}

export type FairResult = {
  pUp: number;
  fairPrice: number;
  z: number;
  sigma: number;
  spot: number;
  reference: number;
  tilt: number;
  model: "strike" | "momentum" | "staleness";
};
