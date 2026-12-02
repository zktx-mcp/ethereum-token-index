import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { main } from "../cli.mjs";
import { decodeMarketDataConfiguration, loadMarketDataConfiguration, nativeEthAddress } from "../collector/market-data-configuration.mjs";
import { maximumMarketDataAssetBytes } from "../collector/market-data-assets.mjs";
import { runMarketDataCollectOperation } from "../collector/market-data-operation.mjs";
import { createMarketDataReader } from "../collector/market-data-reader.mjs";
import { decodeSwapLog } from "../collector/swap.mjs";
import { DirectoryStore } from "../storage/directory-store.mjs";
import { marketDataBlockHash, marketDataConfigurationBytes, marketDataSwapLog } from "./market-data-fixtures.mjs";

// Independent rational reductions of the two signed amount words, using ETH 18 and USDC 6 decimals.
const EXPECTED_PRICES = [
  {numerator:"351293500000000000",denominator:"207051350657743"},
  {numerator:"657536000000000000",denominator:"387550611049021"},
  {numerator:"324935712000000000000",denominator:"191259795454994131"},
];

test("the selected Ethereum pool decodes the retained Mainnet Swap sample", async () => {
  const { configuration } = await loadMarketDataConfiguration();
  const [base] = configuration.bases;
  const { request, response } = JSON.parse(await readFile(
    new URL("./fixtures/ethereum-mainnet-swaps.json", import.meta.url), "utf8",
  ));
  assert.equal(request.params[0].address, configuration.poolManager);
  assert.equal(request.params[0].topics[1], base.poolId);
  const trades = response.result.map(log => decodeSwapLog(log, {
    baseDecimals: base.decimals,
    baseIsCurrency0: base.baseIsCurrency0,
    poolId: base.poolId,
    poolManager: configuration.poolManager,
    quoteDecimals: configuration.quoteDecimals,
    swapTopic: configuration.swapTopic,
  }).trade);
  assert.equal(trades.length, 3);
  assert.equal(trades.reduce((sum, trade) => sum + BigInt(trade.baseAmountRaw), 0n), 195788373079198012n);
  assert.equal(trades.reduce((sum, trade) => sum + BigInt(trade.quoteAmountRaw), 0n), 332619118n);
  assert.deepEqual(trades.map(({price}) => price), EXPECTED_PRICES);
});

test("the Ethereum collector publishes and rereads a locally verified recorded minute", async () => {
  // The fixture chain and RPC answer one market: the configured native ETH/USDC pool.
  const { value } = await loadMarketDataConfiguration();
  const admittedConfiguration = decodeMarketDataConfiguration(marketDataConfigurationBytes({
    ...value,
    baseCurrencies: { [nativeEthAddress]: value.baseCurrencies[nativeEthAddress] },
  }));
  const { configuration } = admittedConfiguration;
  const [base] = configuration.bases;
  const anchor = BigInt(base.startAnchor.blockNumber);
  const anchorSeconds = Date.parse(base.startAnchor.timestamp) / 1000;
  const finalized = anchor + 7n;
  const block = number => ({
    number, hash:marketDataBlockHash(number), timestampSeconds:anchorSeconds + Number(number-anchor)*12,
  });
  const logs = [
    marketDataSwapLog({configuration,base,blockNumber:anchor,baseAmountRaw:10n**18n,quoteAmountRaw:2_000_000_000n}),
    marketDataSwapLog({configuration,base,blockNumber:anchor+1n,baseAmountRaw:2n*10n**18n,quoteAmountRaw:4_200_000_000n}),
  ];
  const rpc = {
    async verifyChain(chainId) { assert.equal(chainId, 1); },
    async getBlock(selector) { return block(selector === "finalized" ? finalized : BigInt(selector)); },
    async findFirstBlockAtOrAfterTimestamp(seconds, minimum, maximum) {
      const candidate = anchor + BigInt(Math.ceil((seconds-anchorSeconds)/12));
      return candidate < minimum ? minimum : candidate > maximum ? maximum+1n : candidate;
    },
    async getLogs({address,poolIds,swapTopic,fromBlock,toBlock}) {
      assert.equal(address, configuration.poolManager);
      assert.deepEqual(poolIds, [base.poolId]);
      assert.equal(swapTopic, configuration.swapTopic);
      return logs.filter(log => BigInt(log.blockNumber)>=fromBlock && BigInt(log.blockNumber)<=toBlock);
    },
    async getBlockHeaders(expectations) {
      return new Map(expectations.map(({number,hash}) => {
        const header = block(number);
        assert.equal(header.hash, hash);
        return [number.toString(),header];
      }));
    },
  };
  const root = await mkdtemp(join(tmpdir(),"ethereum-token-index-"));
  try {
    const store = new DirectoryStore({maximumArtifactBytes:maximumMarketDataAssetBytes, root});
    const collected = await runMarketDataCollectOperation({admittedConfiguration,rpcClients:[rpc],store});
    assert.equal(collected.phases[0].status,"published");
    const reader = createMarketDataReader({configuration,maximumBytes:maximumMarketDataAssetBytes,store});
    const selected = await reader.selectedRoot();
    assert.equal(selected.root.chainId,"eip155:1");
    assert.equal(selected.root.quoteAddress,configuration.quoteAddress);
    assert.deepEqual(selected.root.finalizedBlock,{
      blockHash:block(finalized).hash,blockNumber:finalized.toString(),
      timestamp:new Date(block(finalized).timestampSeconds*1000).toISOString(),
    });
    const location = ["--store","directory","--root",root];
    const output = {environment:{},writeOutput:()=>{}};
    const verified = await main(["verify",...location],output);
    assert.equal(verified.result.status,"verified");
    const read = await main(["read","--base",base.baseCurrencyAddress,"--month","2026-11","--resolution","1m",...location],output);
    assert.equal(read.result.status,"read");
    assert.equal(read.result.root.sha256,selected.identity.sha256);
    const [day] = read.result.files;
    const [candle] = day.value.candles;
    assert.equal(day.value.candles.length,1);
    assert.equal(candle.intervalStart,"2026-11-29T13:17:00.000Z");
    assert.equal(candle.intervalEnd,"2026-11-29T13:18:00.000Z");
    assert.deepEqual(candle.open,{numerator:"2000",denominator:"1"});
    assert.deepEqual(candle.low,candle.open);
    assert.deepEqual(candle.close,{numerator:"2100",denominator:"1"});
    assert.deepEqual(candle.high,candle.close);
    assert.equal(candle.baseVolumeRaw,"3000000000000000000");
    assert.equal(candle.quoteVolumeRaw,"6200000000");
    assert.equal(candle.tradeCount,2);
  } finally {
    await rm(root,{recursive:true,force:true});
  }
});
