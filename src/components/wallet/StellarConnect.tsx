"use client";

import { useState, useCallback } from "react";
import {
  getAddress,
  getNetwork,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/varial-sdk";
import { Horizon, Networks, StrKey } from "@stellar/stellar-sdk";

const TESTNET_RPC = "https://soroban-testnet.stellar.org";
const FRIENDBOT = "https://friendbot.stellar.org";

/**
 * Get a usable public key from Varial. `requestAccess()` approves this site in
 * the wallet (unlocks the extension for the domain) and returns the key; plain
 * `getAddress()` can return an empty key when the site isn't approved yet.
 */
async function getUsableAddress(): Promise<string | null> {
  const access = await requestAccess();
  if (!access.error && StrKey.isValidEd25519PublicKey(access.address)) {
    return access.address;
  }
  const address = await getAddress();
  if (address.error || !StrKey.isValidEd25519PublicKey(address.address)) {
    return null;
  }
  return address.address;
}

export function StellarConnect() {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const connect = useCallback(async () => {
    setLoading(true);
    setStatus("");
    try {
      const connected = await isConnected();
      if (!connected.isConnected) {
        setStatus("Varial not found. Install the Varial extension.");
        return;
      }
      const pk = await getUsableAddress();
      if (!pk) {
        setStatus("Could not get a usable address from Varial. Unlock Varial, select an account, and approve this site on Testnet.");
        return;
      }
      setPublicKey(pk);
      const network = await getNetwork();
      if (network.error) {
        setStatus(`Connected to Stellar (network unknown)`);
        return;
      }
      const isTestnet = network.networkPassphrase === Networks.TESTNET;
      setStatus(`Connected to Stellar ${isTestnet ? "Testnet" : "Mainnet"}`);
    } catch (e) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  const fundWithFriendbot = useCallback(async () => {
    if (!publicKey) return;
    setLoading(true);
    setStatus("");
    try {
      const res = await fetch(`${FRIENDBOT}?addr=${publicKey}`);
      const data = await res.json();
      if (data.successful) {
        setStatus("Funded with Friendbot! Check Stellar Expert for tx hash.");
      } else {
        setStatus(`Friendbot error: ${JSON.stringify(data)}`);
      }
    } catch (e) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }, [publicKey]);

  return (
    <div className="bg-card border-2 border-ink rounded-card p-4 shadow-card">
      <h2 className="text-lg font-bold mb-2">Stellar Wallet (Testnet)</h2>
      <p className="text-sm text-dim mb-3">
        Connect Varial to interact with Stellar. Email sign-in also available via Supabase.
      </p>

      {!publicKey ? (
        <button
          onClick={connect}
          disabled={loading}
          className="bg-pop text-white font-bold px-4 py-2 rounded-full border-2 border-ink disabled:opacity-50 text-sm"
        >
          {loading ? "Connecting..." : "Connect Varial"}
        </button>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono bg-bg border border-ink rounded px-2 py-1 break-all">
              {publicKey}
            </span>
            <span className="text-xs bg-lime border border-ink rounded px-2 py-1 font-bold">Testnet</span>
          </div>
          <button
            onClick={fundWithFriendbot}
            disabled={loading}
            className="bg-lime text-ink font-bold px-4 py-2 rounded-full border-2 border-ink disabled:opacity-50 text-sm"
          >
            {loading ? "Funding..." : "Fund with Friendbot"}
          </button>
          <p className="text-xs text-dim">
            Funded on testnet.{" "}
            <a
              href={`https://stellar.expert/explorer/testnet/account/${publicKey}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-pop hover:underline"
            >
              View on Stellar Expert
            </a>
          </p>
        </div>
      )}

      {status && <p className="mt-2 text-sm text-dim">{status}</p>}
    </div>
  );
}
