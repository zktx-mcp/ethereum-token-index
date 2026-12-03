# AGENTS.md

Read this file before working in this repository. README.md defines the consumer
contract.

## Scope and ownership

- This index records finalized Ethereum Mainnet Uniswap V4 Swap events for
  configured markets quoted by Ethereum USDC. The registry defines the exact
  chain, PoolManager, currency units, PoolKey and PoolId.
- The registry's start anchor is an observed active block. Its UTC minute is
  the earliest eligible coverage boundary. Initial collection starts with
  the most recent complete finalized window subject to the anchor and
  retention limits. An anchor does not establish a pool's creation time or
  earlier coverage.
- The collector owns request admission, event position and identity, exact
  candle arithmetic, logical files, selected-root publication and verification.
  Storage owns physical asset handling. Consumers own chart projections.
- Query only the applicable PoolIds at a fixed finalized head. Validate the
  whole response, including event positions, before admitting coverage.
  Divide only on a verified log result count rejection or actual decoded
  response byte overflow. Verify the fixed finalized input and restart the
  entire unpublished attempt when switching endpoints.
  Separate a failed read from a fully observed range with no trades.
- Keep 1-minute candles and derive each stored resolution from them. A derived
  interval must be complete and belong to a continuous range of one PoolId.
- Keep each published root bound to the exact Ethereum source, finalized header
  and content hashes. A writer publishes components before selecting a root.
  Retain exact replay and recovery authority across interrupted writes. Run
  one writer per destination. Retain existing byte and retry bounds.
- Collect and repair use the configured default Ethereum Mainnet HTTPS RPC or
  an explicit override. Read and verify only consume stored data. Real RPC use
  and GitHub publishing use the approved
  providers, credentials and scope for those operations. Tests use local
  fixtures and may not make external requests.
- Keep Ethereum and other chains in separate catalogs and storage locations.
  Record source hashes and canonical coverage through the consumer handoff.
- Use the declared commands in package.json. Preserve the complete independent
  verification of the selected publication when changing collection, recording
  or publication. Keep source, schema, tests, and README aligned.
