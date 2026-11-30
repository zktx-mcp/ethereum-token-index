import { defineIndexProfile } from "./index-profile.mjs";

export const indexProfile = defineIndexProfile({
  allowPrimaryRpcOverride: true,
  archiveFormat: "chain-v1",
  chainId: "eip155:1",
  poolManager: "0x000000000004444c5dc75cb358380d2e3de08a90",
  primaryRpcUrl: "https://ethereum-rpc.publicnode.com",
  quoteAddress: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
  quoteDecimals: 6,
  userAgent: "ethereum-token-index",
});
