import { 
  Connection, 
  Keypair, 
  PublicKey, 
  Transaction, 
  SystemProgram,
  LAMPORTS_PER_SOL,
  sendAndConfirmTransaction,
  clusterApiUrl
} from "@solana/web3.js";
import bs58 from "bs58";

const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || clusterApiUrl("mainnet-beta");

export interface PoolWalletInfo {
  address: string;
  balance: number;
}

export interface TransferResult {
  success: boolean;
  signature?: string;
  error?: string;
}

class PoolWalletService {
  private connection: Connection;
  private poolKeypair: Keypair | null = null;

  constructor() {
    this.connection = new Connection(SOLANA_RPC_URL, "confirmed");
    this.initializePoolWallet();
  }

  private initializePoolWallet() {
    const poolPrivateKey = process.env.POOL_WALLET_PRIVATE_KEY;
    
    if (poolPrivateKey) {
      try {
        const secretKey = bs58.decode(poolPrivateKey);
        this.poolKeypair = Keypair.fromSecretKey(secretKey);
        console.log(`Pool wallet initialized: ${this.poolKeypair.publicKey.toBase58()}`);
      } catch (error) {
        console.error("Failed to initialize pool wallet from private key:", error);
        this.generateNewPoolWallet();
      }
    } else {
      this.generateNewPoolWallet();
    }
  }

  private generateNewPoolWallet() {
    this.poolKeypair = Keypair.generate();
    const privateKeyBase58 = bs58.encode(this.poolKeypair.secretKey);
    console.log("==============================================");
    console.log("NEW POOL WALLET GENERATED");
    console.log(`Address: ${this.poolKeypair.publicKey.toBase58()}`);
    console.log(`Private Key (save as POOL_WALLET_PRIVATE_KEY secret):`);
    console.log(privateKeyBase58);
    console.log("==============================================");
    console.log("WARNING: This wallet has no funds. For real transactions,");
    console.log("save the private key above as a secret and fund the wallet.");
  }

  getPoolAddress(): string {
    if (!this.poolKeypair) {
      throw new Error("Pool wallet not initialized");
    }
    return this.poolKeypair.publicKey.toBase58();
  }

  async getPoolBalance(): Promise<number> {
    if (!this.poolKeypair) {
      return 0;
    }
    try {
      const balance = await this.connection.getBalance(this.poolKeypair.publicKey);
      return balance / LAMPORTS_PER_SOL;
    } catch (error) {
      console.error("Failed to get pool balance:", error);
      return 0;
    }
  }

  async getPoolInfo(): Promise<PoolWalletInfo> {
    return {
      address: this.getPoolAddress(),
      balance: await this.getPoolBalance(),
    };
  }

  async verifyDeposit(signature: string, expectedAmount: number): Promise<{
    verified: boolean;
    actualAmount?: number;
    sender?: string;
    error?: string;
  }> {
    if (!this.poolKeypair) {
      return { verified: false, error: "Pool wallet not initialized" };
    }

    try {
      const tx = await this.connection.getTransaction(signature, {
        maxSupportedTransactionVersion: 0,
      });

      if (!tx) {
        return { verified: false, error: "Transaction not found" };
      }

      if (tx.meta?.err) {
        return { verified: false, error: "Transaction failed" };
      }

      const preBalances = tx.meta?.preBalances || [];
      const postBalances = tx.meta?.postBalances || [];
      const accountKeys = tx.transaction.message.getAccountKeys();

      let depositAmount = 0;
      let senderAddress = "";

      for (let i = 0; i < accountKeys.length; i++) {
        const pubkey = accountKeys.get(i);
        if (pubkey && pubkey.equals(this.poolKeypair.publicKey)) {
          depositAmount = (postBalances[i] - preBalances[i]) / LAMPORTS_PER_SOL;
        }
        if (i === 0) {
          senderAddress = pubkey?.toBase58() || "";
        }
      }

      if (depositAmount <= 0) {
        return { verified: false, error: "No deposit to pool found in transaction" };
      }

      const tolerance = 0.001;
      if (Math.abs(depositAmount - expectedAmount) > tolerance) {
        return { 
          verified: false, 
          error: `Amount mismatch: expected ${expectedAmount}, got ${depositAmount}`,
          actualAmount: depositAmount,
          sender: senderAddress,
        };
      }

      return {
        verified: true,
        actualAmount: depositAmount,
        sender: senderAddress,
      };
    } catch (error) {
      console.error("Failed to verify deposit:", error);
      return { verified: false, error: String(error) };
    }
  }

  async sendWithdrawal(recipientAddress: string, amount: number): Promise<TransferResult> {
    if (!this.poolKeypair) {
      return { success: false, error: "Pool wallet not initialized" };
    }

    try {
      const recipientPubkey = new PublicKey(recipientAddress);
      const TX_FEE = 5000;
      const requestedLamports = Math.floor(amount * LAMPORTS_PER_SOL);
      const lamportsToSend = requestedLamports - TX_FEE;

      if (lamportsToSend <= 0) {
        return {
          success: false,
          error: `Withdrawal amount too small. Minimum is ${(TX_FEE + 1) / LAMPORTS_PER_SOL} SOL to cover fees`
        };
      }

      const poolBalance = await this.connection.getBalance(this.poolKeypair.publicKey);
      if (poolBalance < requestedLamports) {
        return { 
          success: false, 
          error: `Insufficient pool balance. Pool has ${poolBalance / LAMPORTS_PER_SOL} SOL, need ${amount} SOL` 
        };
      }

      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: this.poolKeypair.publicKey,
          toPubkey: recipientPubkey,
          lamports: lamportsToSend,
        })
      );

      const { blockhash } = await this.connection.getLatestBlockhash("confirmed");
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = this.poolKeypair.publicKey;

      const signature = await sendAndConfirmTransaction(
        this.connection,
        transaction,
        [this.poolKeypair],
        { commitment: "confirmed" }
      );

      const actualAmountSent = lamportsToSend / LAMPORTS_PER_SOL;
      console.log(`Withdrawal sent: ${signature} (${actualAmountSent} SOL after ${TX_FEE / LAMPORTS_PER_SOL} SOL fee)`);
      return { success: true, signature };
    } catch (error) {
      console.error("Failed to send withdrawal:", error);
      return { success: false, error: String(error) };
    }
  }

  async getRecentBlockhash(): Promise<string> {
    const { blockhash } = await this.connection.getLatestBlockhash("confirmed");
    return blockhash;
  }

  async getRecentBlockhashWithHeight(): Promise<{
    blockhash: string;
    lastValidBlockHeight: number;
  }> {
    const { blockhash, lastValidBlockHeight } = await this.connection.getLatestBlockhash("confirmed");
    return { blockhash, lastValidBlockHeight };
  }

  async confirmTransaction(signature: string): Promise<boolean> {
    try {
      const status = await this.connection.getSignatureStatus(signature, {
        searchTransactionHistory: true,
      });
      
      if (status?.value?.confirmationStatus === "confirmed" || 
          status?.value?.confirmationStatus === "finalized") {
        return true;
      }
      
      if (status?.value?.err) {
        console.error("Transaction failed:", status.value.err);
        return false;
      }
      
      const latestBlockhash = await this.connection.getLatestBlockhash("confirmed");
      const confirmation = await this.connection.confirmTransaction({
        signature,
        blockhash: latestBlockhash.blockhash,
        lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
      }, "confirmed");
      
      return !confirmation.value.err;
    } catch (error) {
      console.error("Failed to confirm transaction:", error);
      return false;
    }
  }

  isInitialized(): boolean {
    return this.poolKeypair !== null;
  }
}

let poolWalletService: PoolWalletService;

try {
  poolWalletService = new PoolWalletService();
} catch (error) {
  console.error("Failed to initialize pool wallet service:", error);
  poolWalletService = {
    getPoolAddress: () => "",
    getPoolBalance: async () => 0,
    getPoolInfo: async () => ({ address: "", balance: 0 }),
    verifyDeposit: async () => ({ verified: false, error: "Service not initialized" }),
    sendWithdrawal: async () => ({ success: false, error: "Service not initialized" }),
    getRecentBlockhash: async () => "",
    getRecentBlockhashWithHeight: async () => ({ blockhash: "", lastValidBlockHeight: 0 }),
    confirmTransaction: async () => false,
    isInitialized: () => false,
  } as unknown as PoolWalletService;
}

export { poolWalletService };
