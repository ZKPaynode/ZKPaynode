import { Connection, PublicKey, LAMPORTS_PER_SOL, clusterApiUrl } from "@solana/web3.js";

const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || clusterApiUrl("mainnet-beta");

if (!process.env.SOLANA_RPC_URL) {
  console.log("SOLANA_RPC_URL not set, using public mainnet endpoint (may be rate limited)");
}

export interface SolanaTransaction {
  signature: string;
  blockTime: number | null;
  slot: number;
  fee: number;
  status: "success" | "failed";
}

export interface SolanaBlockchainStats {
  slot: number;
  blockHeight: number;
  transactionCount: number;
  tps: number;
}

export interface RecentTransaction {
  signature: string;
  timestamp: number;
  amount: number;
  type: "transfer" | "unknown";
  status: "success" | "failed";
}

class SolanaBlockchainService {
  private connection: Connection;

  constructor() {
    this.connection = new Connection(SOLANA_RPC_URL, "confirmed");
  }

  async getBlockchainStats(): Promise<SolanaBlockchainStats> {
    try {
      const [slot, blockHeight, perfSamples] = await Promise.all([
        this.connection.getSlot(),
        this.connection.getBlockHeight(),
        this.connection.getRecentPerformanceSamples(1),
      ]);

      const tps = perfSamples[0] 
        ? Math.round(perfSamples[0].numTransactions / perfSamples[0].samplePeriodSecs)
        : 0;

      return {
        slot,
        blockHeight,
        transactionCount: perfSamples[0]?.numTransactions || 0,
        tps,
      };
    } catch (error) {
      console.error("Failed to fetch Solana stats:", error);
      return {
        slot: 0,
        blockHeight: 0,
        transactionCount: 0,
        tps: 0,
      };
    }
  }

  async getRecentTransactions(limit: number = 10): Promise<RecentTransaction[]> {
    try {
      const signatures = await this.connection.getSignaturesForAddress(
        new PublicKey("11111111111111111111111111111111"),
        { limit }
      );

      return signatures.map((sig) => ({
        signature: sig.signature,
        timestamp: sig.blockTime ? sig.blockTime * 1000 : Date.now(),
        amount: 0,
        type: "transfer" as const,
        status: sig.err ? "failed" as const : "success" as const,
      }));
    } catch (error) {
      console.error("Failed to fetch recent transactions:", error);
      return [];
    }
  }

  async getAccountBalance(address: string): Promise<number> {
    try {
      const publicKey = new PublicKey(address);
      const balance = await this.connection.getBalance(publicKey);
      return balance / LAMPORTS_PER_SOL;
    } catch (error) {
      console.error("Failed to fetch balance:", error);
      return 0;
    }
  }

  async getTransactionDetails(signature: string): Promise<SolanaTransaction | null> {
    try {
      const tx = await this.connection.getTransaction(signature, {
        maxSupportedTransactionVersion: 0,
      });

      if (!tx) return null;

      return {
        signature,
        blockTime: tx.blockTime ?? null,
        slot: tx.slot,
        fee: tx.meta?.fee || 0,
        status: tx.meta?.err ? "failed" : "success",
      };
    } catch (error) {
      console.error("Failed to fetch transaction:", error);
      return null;
    }
  }

  async getNetworkHealth(): Promise<{ healthy: boolean; version: string }> {
    try {
      const version = await this.connection.getVersion();
      return {
        healthy: true,
        version: version["solana-core"] || "unknown",
      };
    } catch (error) {
      return {
        healthy: false,
        version: "unknown",
      };
    }
  }
}

let solanaService: SolanaBlockchainService;

try {
  solanaService = new SolanaBlockchainService();
} catch (error) {
  console.error("Failed to initialize Solana service:", error);
  solanaService = {
    getBlockchainStats: async () => ({ slot: 0, blockHeight: 0, transactionCount: 0, tps: 0 }),
    getRecentTransactions: async () => [],
    getAccountBalance: async () => 0,
    getTransactionDetails: async () => null,
    getNetworkHealth: async () => ({ healthy: false, version: "unknown" }),
  } as unknown as SolanaBlockchainService;
}

export { solanaService };
