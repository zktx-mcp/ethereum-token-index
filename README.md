# Ethereum Token Index

This collector records finalized Uniswap V4 Swap events on Ethereum Mainnet.
The configured markets are native ETH, WBTC, cbBTC, UNI, AAVE, USDG, EURC and
NVDAon, each quoted in USDC. It records exact price candles, collection
coverage and the source identifiers needed to verify them.

## Local development

Use Node.js 22 or later and install the pinned dependencies.

```sh
npm ci --ignore-scripts
npm test
```

Tests include a retained Mainnet Swap sample and a synthetic local publication.
The former checks event admission and exact per-trade prices. The latter
exercises collection, publishing, reading and independent candle verification.
Neither test establishes coverage of a live historical range.

## Collection and verification

`registry/market-data.json` declares the Ethereum markets: for each base
token, its address, decimals, one USDC PoolKey and PoolId, and a start anchor.
Native ETH uses the base address `0x0000000000000000000000000000000000000000`.
The quote is Ethereum USDC at `0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48`.
Each start anchor is an observed active block of its pool. Its UTC minute
sets the earliest eligible coverage for that pool. The first scan of an empty
archive takes up to 15 minutes ending at the latest complete finalized minute,
within one UTC day and subject to the anchor and retention limits. For a base
added to an existing archive, the first scan takes up to 15 minutes ending
where the next shared current slice ends, or at the latest complete finalized
minute when the archive is already current, under the same limits. Later
history collection works backward as far as those limits allow. Coverage
records the ranges actually queried.

The `primaryRpcUrl` setting in [`collector/index-settings.mjs`](collector/index-settings.mjs)
is the default Ethereum Mainnet RPC. To use another approved HTTPS endpoint
for a run, set `INDEX_RPC_URL` to that URL. Optional fallbacks use `INDEX_RPC_FALLBACK_URL_0` and
`INDEX_RPC_FALLBACK_URL_1`, in that order. Chain identity and finalized-block
reads are verified by the collector. Use direct HTTPS URLs: RPC requests
refuse redirects. The endpoint configuration is external to the archive.

The collector first requests all PoolIds applicable to the shared range. After a
verified log count or response byte limit, it divides the request into smaller
queries and reuses confirmed block headers within the same endpoint attempt.
When collection switches endpoints, it verifies the fixed finalized input and
restarts the whole unpublished phase.

```sh
npm run collect -- --store directory --root .local-index
npm run verify -- --store directory --root .local-index
npm run read -- --store directory --root .local-index \
  --base 0x0000000000000000000000000000000000000000 \
  --month 2026-11 --resolution 15m
```

Read and verify operate on the selected stored root. Choose an owner month from
the selected base-state index for deterministic reads. The CLI also accepts
`--store github --repository OWNER/REPO` for an Ethereum-only publication.
Writing there requires authorized publisher credentials and one serialized
writer. The local directory path is the initial verification surface.

The [market-data workflow](.github/workflows/ethereum-market-data.yml) uses
the default endpoint when the repository secret `INDEX_RPC_URL` is unset.
Set that secret to use an approved endpoint that contains a credential. The
workflow runs scheduled collection and accepts manual collection or repair,
publishing to this Ethereum repository's Releases.
The workflow uses its own `GITHUB_TOKEN` for internal catalog reads and writes.
Public root and candle downloads remain unauthenticated. If the unauthenticated
catalog reaches its primary rate limit, a verified publication can complete
while cleanup waits. Action logs record the authenticated catalog's rate limit
and the published `currentUntil`. To check public freshness, read
`currentUntil` from the publicly selected root.

## Add another chain

The CLI, collector and storage code are copied from the Robinhood token
index. Use that index as the starting point for a separate chain repository.
Its README section **Configure a copy for another chain** covers the chain,
PoolManager, quote token, archive format and default RPC in
`collector/index-settings.mjs`. Set the copy's markets in
`registry/market-data.json`. Point its workflow at its own Releases and use a
separate local index directory.

## Archive contract

The catalog selects the latest complete immutable root by publication
sequence. Ethereum root format 1 records the chain ID, PoolManager, quote
address and decimals, the actual finalized block number, hash and UTC
timestamp, and the exclusive collection boundary. Base-state members identify
the configured PoolKeys and PoolIds. The root and members bind the exact
compressed length, range and hashes consumed by readers. A publisher uploads
the selected assets and writes the root last.

To resume a pending manual repair before root selection, use the recorded
asset, PoolId, exact block and UTC bounds, and the same market configuration.
An incompatible request preserves the pending publication. On GitHub
Actions, use Re-run on the same workflow run to resume it. Once that repair's
root is selected, its retained record lets the re-run resume cleanup without
another RPC read or publication. Dispatch a new run to repair the same range
again.

Canonical 1-minute candles contain exact rational OHLC in USDC per whole base
token, raw volumes on both sides, trade count and first and last Swap
positions.
The archived resolutions are `1m`, `15m`, `30m`, `1h`, `2h`, `4h`, `6h`,
`12h`, `1d` and `2d`. Each derived candle uses canonical minutes within
one continuous PoolId-owned interval. Coverage is a fully queried, half-open
UTC and block range. An interval with no contributing trades is confirmed
only where the complete interval is covered. A partial or missing range
carries different evidence.

The collector writes content-addressed files and bounds retained data.
Consumers derive chart ranges and presentation from the admitted coverage and
candles. An Ethereum archive belongs to its own catalog and storage location.
