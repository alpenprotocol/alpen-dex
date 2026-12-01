# Alpen DEX

Tiered fee-rebate and buyback-burn DEX router for Elysium L2.

## Structure

- `src/alpen/` — React frontend (swap desk, tiers, rebates, live prices)
- `contracts/` — Solidity sources
  - `DexFeeRouterWrapper.sol` — deploy this
  - `MontraInterfaces.sol` — interfaces only, compile together

## Deploy order

1. Deploy the ALPEN utility token (Montra factory).
2. Deploy `DexFeeRouterWrapper` with the ALPEN contract address.
3. Set `TOKEN_ADDRESS` and `ROUTER_WRAPPER_ADDRESS` in `src/alpen/config/protocolConfig.ts`.

## Dev

```bash
npm install
npm run dev
```
