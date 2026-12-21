import { Buffer } from "buffer";
import {
  Account,
  Address,
  Asset,
  Contract,
  Horizon,
  Operation,
  StrKey,
  TransactionBuilder,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import type { NetworkType, WalletProviderId } from "./wallet";
import {
  getNetworkPassphrase,
  getHorizonUrl,
  getRpcUrl,
  getSelectedWalletId,
  signWalletTransaction,
} from "./wallet";
import type { TransactionResult } from "@/types/stellar";

export interface BuildPaymentTxParams {
  sourceAddress: string;
  destinationAddress: string;
  amount: string;
  network: NetworkType;
  asset?: { code: string; issuer: string };
  fee?: string;
  timeoutSeconds?: number;
}

export interface BuildContractInvokeTxParams {
  sourceAddress: string;
  contractAddress: string;
  method: string;
  args?: unknown[];
  network: NetworkType;
  timeoutSeconds?: number;
}

function toScVal(arg: unknown): xdr.ScVal {
  if (typeof arg === "string") {
    if (StrKey.isValidEd25519PublicKey(arg) || StrKey.isValidContract(arg)) {
      return xdr.ScVal.scvAddress(Address.fromString(arg).toScAddress());
    }
    return xdr.ScVal.scvString(arg);
  }
  if (typeof arg === "number") {
    if (!Number.isInteger(arg))
      throw new Error("Contract number arguments must be integers.");
    if (arg < 0) {
      return arg >= -2147483648
        ? xdr.ScVal.scvI32(arg)
        : xdr.ScVal.scvI64(xdr.Int64.fromString(String(arg)));
    }
    return arg <= 0xffffffff
      ? xdr.ScVal.scvU32(arg)
      : xdr.ScVal.scvU64(xdr.Uint64.fromString(String(arg)));
  }
  if (typeof arg === "bigint") {
    return arg < 0n
      ? xdr.ScVal.scvI64(xdr.Int64.fromString(arg.toString()))
      : xdr.ScVal.scvU64(xdr.Uint64.fromString(arg.toString()));
  }
  if (typeof arg === "boolean") return xdr.ScVal.scvBool(arg);
  if (arg instanceof Uint8Array) return xdr.ScVal.scvBytes(Buffer.from(arg));
  throw new Error(
    `Unsupported contract argument type: ${arg === null ? "null" : typeof arg}`
  );
}

export async function buildPaymentTx({
  sourceAddress,
  destinationAddress,
  amount,
  network,
  asset,
  fee = "100",
  timeoutSeconds = 180,
}: BuildPaymentTxParams): Promise<string> {
  if (!/^\d+(\.\d{1,7})?$/.test(amount) || Number(amount) <= 0) {
    throw new Error(
      "Payment amount must be positive and have at most 7 decimal places."
    );
  }

  const server = new Horizon.Server(getHorizonUrl(network));
  const sourceAccount = await server.loadAccount(sourceAddress);
  const paymentAsset = asset
    ? new Asset(asset.code, asset.issuer)
    : Asset.native();
  const transaction = new TransactionBuilder(sourceAccount, {
    fee,
    networkPassphrase: getNetworkPassphrase(network),
  })
    .addOperation(
      Operation.payment({
        destination: destinationAddress,
        asset: paymentAsset,
        amount,
      })
    )
    .setTimeout(timeoutSeconds)
    .build();

  return transaction.toXDR();
}

export async function buildContractInvokeTx({
  sourceAddress,
  contractAddress,
  method,
  args = [],
  network,
  timeoutSeconds = 300,
}: BuildContractInvokeTxParams): Promise<string> {
  if (!method.trim()) throw new Error("Contract method is required.");

  const server = new rpc.Server(getRpcUrl(network));
  const account = await server.getAccount(sourceAddress);
  const transaction = new TransactionBuilder(account, {
    fee: "100",
    networkPassphrase: getNetworkPassphrase(network),
  })
    .addOperation(
      new Contract(contractAddress).call(method, ...args.map(toScVal))
    )
    .setTimeout(timeoutSeconds)
    .build();

  const preparedTransaction = await server.prepareTransaction(transaction);
  return preparedTransaction.toXDR();
}

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 60_000;

/** Sign an XDR transaction with the selected wallet and submit it to Stellar RPC. */
export async function signAndSubmit(
  txXdr: string,
  network: NetworkType,
  providerId: WalletProviderId = getSelectedWalletId()
): Promise<TransactionResult> {
  const passphrase = getNetworkPassphrase(network);
  const server = new rpc.Server(getRpcUrl(network));

  try {
    const signedXdr = await signWalletTransaction(txXdr, network, providerId);
    const signedTransaction = TransactionBuilder.fromXDR(signedXdr, passphrase);
    const response = await server.sendTransaction(signedTransaction);

    if (response.status !== "PENDING" && response.status !== "DUPLICATE") {
      return {
        hash: "",
        success: false,
        error:
          response.status === "TRY_AGAIN_LATER"
            ? "Stellar RPC could not accept the transaction yet. Please try again."
            : (response.errorResult?.toXDR("base64") ??
              "Stellar RPC rejected the transaction."),
      };
    }
    if (!response.hash) {
      return {
        hash: "",
        success: false,
        error: "Invalid RPC response: missing transaction hash.",
      };
    }

    // Poll for transaction confirmation
    const startTime = Date.now();
    while (Date.now() - startTime < POLL_TIMEOUT_MS) {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));

      try {
        const tx = await server.getTransaction(response.hash);
        if (tx.status === "SUCCESS") {
          return {
            hash: response.hash,
            success: true,
          };
        }
        if (tx.status === "FAILED") {
          return {
            hash: response.hash,
            success: false,
            error:
              tx.resultXdr ||
              "Transaction failed during confirmation (check stellar.executableInstructions[0] for contract error)",
          };
        }
        // Transaction still pending, continue polling
      } catch {
        // getTransaction may throw on pending transactions, continue polling
      }
    }

    // Timeout reached
    return {
      hash: response.hash,
      success: false,
      error: "Transaction timed out while waiting for confirmation",
    };
  } catch (err) {
    return {
      hash: "",
      success: false,
      error: err instanceof Error ? err.message : "Transaction failed",
    };
  }
}

export const signAndSubmitTransaction = signAndSubmit;

/**
 * Simulate a Soroban contract call (read-only).
 */
export async function simulateContractCall(
  contractAddress: string,
  method: string,
  args: unknown[],
  network: NetworkType
): Promise<unknown> {
  const passphrase = getNetworkPassphrase(network);
  const contract = new Contract(contractAddress);

  const txBuilder = new TransactionBuilder(new Account(contractAddress, "0"), {
    fee: "100",
    networkPassphrase: passphrase,
  });

  const sorobanArgs = args.map(toScVal);

  const tx = txBuilder
    .addOperation(contract.call(method, ...sorobanArgs))
    .setTimeout(300)
    .build();

  const txXdr = tx.toEnvelope().toXDR("base64");

  const rpcUrl = getRpcUrl(network);
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "simulateTransaction",
      params: { transaction: txXdr },
    }),
  });
  const result = await response.json();
  if (result.error) {
    throw new Error(result.error.message);
  }
  return result.result;
}
