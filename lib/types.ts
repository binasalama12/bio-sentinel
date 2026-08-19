export type MarketSignal = {
  marketId: string;
  symbol: string;
  asset: string;
  yesSymbol: string;
  noSymbol: string;
  spot: number | null;
  reference: number | null;
  fairPrice: number;
  pUp: number;
  mid: number | null;
  bestBid: number | null;
  bestAsk: number | null;
  edge: number; // fair - ask (for YES) or (1-fair) - noAsk etc
  tilt: number;
  model: string;
  action: "BUY_YES" | "BUY_NO" | "HOLD";
  confidence: number; // 0..1
  reason: string;
  expiry: number;
  secondsLeft: number;
  oracleQuestionId?: string;
};

export type CopyLeader = {
  address: string;
  name: string;
  pnl: number;
  winRate: number;
  trades: number;
  followers: number;
  avatar: string;
};
