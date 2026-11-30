import assert from "node:assert/strict";
import test from "node:test";

import { rpcEndpointSourceName, selectRpcUrls } from "../cli.mjs";

test("RPC endpoints default to PublicNode and accept a primary override and ordered fallbacks", () => {
  assert.deepEqual(selectRpcUrls({}), ["https://ethereum-rpc.publicnode.com/"]);
  assert.deepEqual(selectRpcUrls({
    INDEX_RPC_URL: "",
    INDEX_RPC_FALLBACK_URL_0: "https://fallback.example/key",
  }), ["https://ethereum-rpc.publicnode.com/", "https://fallback.example/key"]);
  assert.deepEqual(selectRpcUrls({INDEX_RPC_URL:"https://primary.example"}), ["https://primary.example/"]);
  assert.deepEqual(selectRpcUrls({
    INDEX_RPC_URL: "https://primary.example",
    INDEX_RPC_FALLBACK_URL_0: "https://second.example/key",
    INDEX_RPC_FALLBACK_URL_1: "https://third.example/key",
  }), ["https://primary.example/", "https://second.example/key", "https://third.example/key"]);
  assert.equal(rpcEndpointSourceName(0), "primary");
  assert.equal(rpcEndpointSourceName(1), "INDEX_RPC_FALLBACK_URL_0");
  assert.throws(() => selectRpcUrls({
    INDEX_RPC_URL: "https://primary.example",
    INDEX_RPC_FALLBACK_URL_1: "https://third.example",
  }), /contiguous/);
  assert.throws(() => selectRpcUrls({
    INDEX_RPC_URL: "https://primary.example",
    INDEX_RPC_EXTRA: "https://extra.example",
  }), /unsupported/);
  assert.throws(() => selectRpcUrls({ INDEX_RPC_URL: "http://primary.example" }), /HTTPS/);
});
