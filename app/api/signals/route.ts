import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
// Live signals proxy — in production, reads from running bot or indexer
// For hackathon demo, returns enriched mock that matches real MarketSignal shape
export async function GET() {
  try {
    // Try live indexer if available (optional)
    const idx = process.env.INDEXER_URL ?? "https://stg.api.dreamdex.io/v0";
    // Return mock for now — swap to live SomniaMarkets query when deployed
    const now = Date.now() / 1000;
    const signals = [
      { marketId: "0x01", symbol: "BTC-0-26AUG26-1600", asset: "BTC", yesSymbol: "BTC-0-26AUG26-1600/USDso#YES", noSymbol: "BTC-0-26AUG26-1600/USDso#NO", spot: 63820, reference: 63475.6, fairPrice: 0.805, pUp: 0.805, mid: 0.765, bestBid: 0.74, bestAsk: 0.775, edge: 0.04, tilt: 0.04, model: "strike", action: "BUY_YES", confidence: 0.78, reason: "strike z=0.88 \u03c3=0.97% + momentum blend | BUY_YES edge +4.0% ask=0.775", expiry: now+1800, secondsLeft: 1800, oracleQuestionId: "12345" },
      { marketId: "0x02", symbol: "ETH-0-26AUG26-1600", asset: "ETH", yesSymbol: "ETH-0-26AUG26-1600/USDso#YES", noSymbol: "ETH-0-26AUG26-1600/USDso#NO", spot: 3120, reference: 3102, fairPrice: 0.62, pUp: 0.62, mid: 0.485, bestBid: 0.46, bestAsk: 0.51, edge: 0.135, tilt: 0.02, model: "strike", action: "BUY_YES", confidence: 0.65, reason: "strike z=0.56 \u03c3=1.11% | BUY_YES edge +13.5%", expiry: now+1800, secondsLeft: 1750 },
    ];
    return NextResponse.json(signals);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
