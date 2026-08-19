# SDK & Docs Feedback — DreamDEX Event Contracts (PredicTrader AI)

Built entirely on `@somnia-chain/markets-sdk@0.25.0` + viem + tsx on Shannon Testnet (50312). PredicTrader AI is a working prototype with 3-model ensemble and copy-trading, live at https://predictrader-ai-phi.vercel.app.

## What works great
- `SomniaMarkets` lifecycle (`loadMarkets` → `fetchOrderBook` → `trader.placeOrder`) is clean and predictable. Bot-kit `ec-oracle-follow` is the best reference for fair-value pricing — saved us days.
- Docs `/developers/event-contracts` gotchas page is gold: tick-grid, on-chain gate, redeem via `listBinaryMarkets({status:"Finalized"})`, and `marketId` keying. Without it we'd have hit 18-decimal `InvalidPrice` on mainnet for sure.
- `isBinaryMarket` guard + `marketId` stable key made market filtering trivial.
- Shannon testnet RPC + stg indexer were stable for spot (`SOMI:USDso`, `WBTC:USDso`). Ticker + markets endpoints are fast.

## Suggestions (ranked)
1. **Pre-launch venue 404** — `loadMarkets(true)` throws `RegistryMarkets 404` before Aug 25 (stg has no binary markets yet, only 3 spot). We added graceful fallback to mock signals for demo. Suggestion: return empty list with `warnings` instead of throwing, so dashboards can render without try/catch.
2. **Tick helpers not exported** — every team reimplements `ticks(p)=BigInt(Math.round(p*1000))*1e15`. Export `ticks`/`lots`/`ONE`/`TICK` from SDK so teams don't get `createOrder(price:number)` InvalidPrice on mainnet.
3. **Redeem hidden** — `loadMarkets` never returns `Finalized` markets; redeem requires separate `listBinaryMarkets({status:"Finalized"})` → `getMarketOnchain` → `redeem(outcomeIdx)`. Add this as a 10-line snippet to SDK README — most teams will miss it.
4. **Strike=0 ambiguity** — `strike=0` means "up/down vs opening price" not "no strike". Market type docs should state this (currently only in gotchas).
5. **USDso faucet discovery** — `testnet.somnia.network` hub has no faucet API in chunks; USDso contract has no public `faucet()/mint()`. Discord faucet is the only path, but not documented from docs. Add a faucet link/section to event-contracts quickstart.
6. **Batch fetchPrice** — dashboard needs multi-asset spot (BTC+ETH) every 5s; a batch `fetchPrices([assets])` would cut RPCs.

## Bugs / observations
- `SOMI:USDso` base `0x28f34DeFd2b4CB48d9eE6d89f2Be4Bc601694c00` is `NATIVE_SENTINEL` (no ERC20 code) — documented correctly, but easy to mis-call `balanceOf` on it. An `isNativeSentinel` helper would help.
- `expireTimestampNs` bigint is correct but docs example uses float math; suggestion: show `BigInt(Math.floor(Date.now()/1000+120)*1e9)`.

## Overall
SDK + docs are submission-ready. With the 6 tweaks above, the next team can ship in half the time. Happy to elaborate — PredicTrader AI is open-source at https://github.com/binasalama12/predictrader-ai.
