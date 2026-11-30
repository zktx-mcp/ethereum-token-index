# Ethereum Token Index

This collector records finalized Uniswap V4 Swap events on Ethereum Mainnet.
The initial market is native ETH quoted in USDC. It records exact price
candles, collection coverage and the source identifiers needed to verify them.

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

`registry/market-data.json` declares the Ethereum market. The base address is
`0x0000000000000000000000000000000000000000` for native ETH. The quote is
Ethereum USDC at `0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48`. The initial
collection anchor is an observed active block, 26,521,155 at 2026-11-29
13:17:11 UTC. The initial scan begins at the UTC minute containing that anchor
and derives coverage from the ranges actually queried.

Set `INDEX_RPC_URL` to an approved Ethereum Mainnet HTTPS endpoint before
collecting. Optional fallback URLs use `INDEX_RPC_FALLBACK_URL_0` and
`INDEX_RPC_FALLBACK_URL_1`, in that order. Chain identity and finalized-block
reads are verified by the collector. Use direct HTTPS URLs: RPC requests
refuse redirects. The endpoint configuration is external to the archive.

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

## Archive contract

The catalog selects the latest complete immutable root by publication
sequence. Ethereum root format 1 records the chain ID, PoolManager, quote
address and decimals, the actual finalized block number, hash and UTC
timestamp, and the exclusive collection boundary. Base-state members identify
the configured PoolKeys and PoolIds. The root and members bind the exact
compressed length, range and hashes consumed by readers. A publisher uploads
the selected assets and writes the root last.

Canonical 1-minute candles contain exact rational OHLC in USDC per ETH,
raw volumes on both sides, trade count and first and last Swap positions.
The archived resolutions are `1m`, `15m`, `30m`, `1h`, `2h`, `4h`, `6h`,
`12h`, `1d` and `2d`. Each derived candle uses canonical minutes within
one continuous PoolId-owned interval. Coverage is a fully queried, half-open
UTC and block range. An interval with no contributing trades is confirmed
only where the complete interval is covered. A partial or missing range
carries different evidence.

The collector writes content-addressed files and bounds retained data.
Consumers derive chart ranges and presentation from the admitted coverage and
candles. An Ethereum archive belongs to its own catalog and storage location.
