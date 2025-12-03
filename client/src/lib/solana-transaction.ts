import { 
  Connection, 
  PublicKey, 
  Transaction, 
  SystemProgram, 
  LAMPORTS_PER_SOL,
  SendTransactionError,
  type TransactionSignature,
} from "@solana/web3.js";

export interface TransactionResult {
  signature: string;
  status: "confirmed" | "finalized" | "failed";
  blockTime?: number;
  slot?: number;
  fee?: number;
  error?: string;
}

export interface TransferParams {
  fromPubkey: PublicKey;
  toPubkey: string;
  amount: number;
  connection: Connection;
  signTransaction: (transaction: Transaction) => Promise<Transaction>;
}

async function getBlockhashFromBackend(): Promise<{ blockhash: string; lastValidBlockHeight: number }> {
  const response = await fetch("/api/solana/blockhash");
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to fetch blockhash");
  }
  const data = await response.json();
  return {
    blockhash: data.value.blockhash,
    lastValidBlockHeight: data.value.lastValidBlockHeight,
  };
}

async function sendTransactionViaBackend(signedTransaction: string): Promise<string> {
  const response = await fetch("/api/solana/send-transaction", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      signedTransaction,
      options: {
        skipPreflight: false,
        preflightCommitment: "confirmed",
      },
    }),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to send transaction");
  }
  
  const data = await response.json();
  return data.signature;
}

export async function createTransferTransaction(
  connection: Connection,
  fromPubkey: PublicKey,
  toPubkey: string,
  amountSol: number
): Promise<Transaction> {
  const toPublicKey = new PublicKey(toPubkey);
  const lamports = Math.floor(amountSol * LAMPORTS_PER_SOL);

  const transaction = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey,
      toPubkey: toPublicKey,
      lamports,
    })
  );

  const { blockhash, lastValidBlockHeight } = await getBlockhashFromBackend();
  transaction.recentBlockhash = blockhash;
  transaction.lastValidBlockHeight = lastValidBlockHeight;
  transaction.feePayer = fromPubkey;

  return transaction;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function sendAndConfirmTransaction(
  connection: Connection,
  signedTransaction: Transaction,
  waitForFinalized: boolean = false
): Promise<TransactionResult> {
  try {
    const serialized = signedTransaction.serialize();
    const base64Transaction = uint8ArrayToBase64(serialized);
    
    const signature = await sendTransactionViaBackend(base64Transaction);

    return {
      signature,
      status: "confirmed",
    };
  } catch (error) {
    if (error instanceof SendTransactionError) {
      return {
        signature: "",
        status: "failed",
        error: error.message,
      };
    }
    if (error instanceof Error) {
      return {
        signature: "",
        status: "failed",
        error: error.message,
      };
    }
    throw error;
  }
}

export async function executeTransfer(params: TransferParams): Promise<TransactionResult> {
  const { fromPubkey, toPubkey, amount, connection, signTransaction } = params;

  const transaction = await createTransferTransaction(
    connection,
    fromPubkey,
    toPubkey,
    amount
  );

  const signedTransaction = await signTransaction(transaction);

  return sendAndConfirmTransaction(connection, signedTransaction);
}

export async function getTransactionStatus(
  connection: Connection,
  signature: string
): Promise<TransactionResult> {
  try {
    const status = await connection.getSignatureStatus(signature);
    
    if (!status.value) {
      return {
        signature,
        status: "failed",
        error: "Transaction not found",
      };
    }

    if (status.value.err) {
      return {
        signature,
        status: "failed",
        error: JSON.stringify(status.value.err),
      };
    }

    const txDetails = await connection.getTransaction(signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });

    return {
      signature,
      status: status.value.confirmationStatus === "finalized" ? "finalized" : "confirmed",
      blockTime: txDetails?.blockTime ?? undefined,
      slot: txDetails?.slot ?? status.value.slot ?? undefined,
      fee: txDetails?.meta?.fee,
    };
  } catch (error) {
    return {
      signature,
      status: "failed",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export function validateSolanaAddress(address: string): boolean {
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}

export function formatSignature(signature: string, length: number = 8): string {
  if (signature.length <= length * 2) return signature;
  return `${signature.slice(0, length)}...${signature.slice(-length)}`;
}

export function getSolanaExplorerUrl(signature: string, cluster: "mainnet-beta" | "devnet" | "testnet" = "mainnet-beta"): string {
  const baseUrl = "https://explorer.solana.com/tx";
  const clusterParam = cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `${baseUrl}/${signature}${clusterParam}`;
}
