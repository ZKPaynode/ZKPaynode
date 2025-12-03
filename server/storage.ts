import { randomUUID } from "crypto";
import { eq, desc } from "drizzle-orm";
import { db, isDatabaseAvailable } from "./db";
import { 
  transactionsTable, 
  stealthAddressesTable, 
  proofsTable,
  poolDepositsTable,
  nullifiersTable,
  merkleRootsTable,
  poolInfoTable,
  type DbTransaction,
  type DbStealthAddress,
  type DbProof,
  type PoolDeposit,
  type Nullifier,
  type MerkleRoot,
  type PoolInfo,
  type Metrics, 
  type FeeEstimate, 
  type Network, 
  type TransactionStatus,
  type MixerDenomination
} from "@shared/schema";
import { solanaService } from "./blockchain";

export interface IStorage {
  getMetrics(): Promise<Metrics>;
  getTransactions(): Promise<DbTransaction[]>;
  getTransaction(id: string): Promise<DbTransaction | undefined>;
  createTransaction(data: Omit<DbTransaction, "id">): Promise<DbTransaction>;
  updateTransactionStatus(id: string, status: TransactionStatus): Promise<DbTransaction | undefined>;
  getStealthAddresses(): Promise<DbStealthAddress[]>;
  createStealthAddresses(addresses: Omit<DbStealthAddress, "id">[]): Promise<DbStealthAddress[]>;
  getProof(transactionId: string): Promise<DbProof | undefined>;
  createProof(data: Omit<DbProof, "id">): Promise<DbProof>;
  verifyProof(transactionId: string): Promise<DbProof | undefined>;
  getFeeEstimate(amount: string, network: Network): Promise<FeeEstimate>;
  getSolanaStats(): Promise<{ slot: number; blockHeight: number; tps: number }>;
  
  createDeposit(commitment: string, amount: MixerDenomination, depositTx?: string): Promise<PoolDeposit>;
  getDeposit(id: string): Promise<PoolDeposit | undefined>;
  getDepositByCommitment(commitment: string): Promise<PoolDeposit | undefined>;
  confirmDeposit(id: string): Promise<PoolDeposit | undefined>;
  markDepositWithdrawn(id: string): Promise<PoolDeposit | undefined>;
  getAllDeposits(): Promise<PoolDeposit[]>;
  getConfirmedDeposits(): Promise<PoolDeposit[]>;
  
  createNullifier(nullifier: string, depositId: string, recipient: string, withdrawalTx?: string): Promise<Nullifier>;
  isNullifierSpent(nullifier: string): Promise<boolean>;
  
  saveMerkleRoot(root: string, leafCount: number): Promise<MerkleRoot>;
  isValidMerkleRoot(root: string): Promise<boolean>;
  getLatestMerkleRoot(): Promise<MerkleRoot | undefined>;
  
  getPoolInfo(denomination: MixerDenomination): Promise<PoolInfo | undefined>;
  updatePoolInfo(denomination: MixerDenomination, depositsChange: number, withdrawalsChange: number, balanceChange: number): Promise<PoolInfo>;
  getPoolStats(): Promise<{ totalDeposits: number; totalWithdrawals: number; activeBalance: string }>;
}

function generateRandomHex(length: number): string {
  const chars = "0123456789abcdef";
  let result = "0x";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export class DatabaseStorage implements IStorage {
  async initialize() {
    if (!isDatabaseAvailable()) {
      console.error("Database not available - skipping initialization");
      return;
    }
    try {
      await db.select().from(transactionsTable).limit(1);
      console.log("Database connection established");
    } catch (error) {
      console.error("Database connection check failed:", error);
    }
  }

  async getMetrics(): Promise<Metrics> {
    const allTransactions = await db.select().from(transactionsTable);
    const allAddresses = await db.select().from(stealthAddressesTable);
    
    let solanaStats = { tps: 0 };
    try {
      solanaStats = await solanaService.getBlockchainStats();
    } catch (e) {
      console.error("Failed to fetch Solana stats for metrics");
    }

    const totalVolume = allTransactions.reduce((sum: number, tx: DbTransaction) => sum + parseFloat(tx.amount), 0);
    const networks = new Set(allTransactions.map((tx: DbTransaction) => tx.network));

    return {
      totalTransactions: allTransactions.length,
      activeStealthAddresses: allAddresses.filter((a: DbStealthAddress) => !a.isUsed).length,
      proofsGenerated: allTransactions.filter((tx: DbTransaction) =>
        ["verified", "settled"].includes(tx.status)
      ).length,
      networksConnected: networks.size,
      totalVolume: totalVolume.toFixed(4),
      avgProofTime: `${(Math.random() * 2 + 1.5).toFixed(1)}s`,
    };
  }

  async getSolanaStats(): Promise<{ slot: number; blockHeight: number; tps: number }> {
    try {
      return await solanaService.getBlockchainStats();
    } catch (error) {
      console.error("Failed to fetch Solana stats:", error);
      return { slot: 0, blockHeight: 0, tps: 0 };
    }
  }

  async getTransactions(): Promise<DbTransaction[]> {
    return await db.select().from(transactionsTable).orderBy(desc(transactionsTable.timestamp));
  }

  async getTransaction(id: string): Promise<DbTransaction | undefined> {
    const result = await db.select().from(transactionsTable).where(eq(transactionsTable.id, id));
    return result[0];
  }

  async createTransaction(data: Omit<DbTransaction, "id">): Promise<DbTransaction> {
    const id = `tx_${randomUUID().slice(0, 8)}`;
    const transaction = { ...data, id };
    
    await db.insert(transactionsTable).values(transaction);

    setTimeout(async () => {
      await db.update(transactionsTable)
        .set({ status: "proving" })
        .where(eq(transactionsTable.id, id));
    }, 2000);

    setTimeout(async () => {
      await db.update(transactionsTable)
        .set({ status: "verified" })
        .where(eq(transactionsTable.id, id));
    }, 5000);

    setTimeout(async () => {
      await db.update(transactionsTable)
        .set({ 
          status: "settled",
          settlementTx: generateRandomHex(64)
        })
        .where(eq(transactionsTable.id, id));
    }, 8000);

    return transaction;
  }

  async updateTransactionStatus(id: string, status: TransactionStatus): Promise<DbTransaction | undefined> {
    await db.update(transactionsTable)
      .set({ status })
      .where(eq(transactionsTable.id, id));
    
    return this.getTransaction(id);
  }

  async getStealthAddresses(): Promise<DbStealthAddress[]> {
    return await db.select().from(stealthAddressesTable).orderBy(desc(stealthAddressesTable.createdAt));
  }

  async createStealthAddresses(addresses: Omit<DbStealthAddress, "id">[]): Promise<DbStealthAddress[]> {
    const created: DbStealthAddress[] = [];

    for (const addr of addresses) {
      const id = `stealth_${randomUUID().slice(0, 8)}`;
      const stealthAddress = { ...addr, id };
      await db.insert(stealthAddressesTable).values(stealthAddress);
      created.push(stealthAddress);
    }

    return created;
  }

  async getProof(transactionId: string): Promise<DbProof | undefined> {
    const result = await db.select().from(proofsTable).where(eq(proofsTable.transactionId, transactionId));
    return result[0];
  }

  async createProof(data: Omit<DbProof, "id">): Promise<DbProof> {
    const id = `proof_${randomUUID().slice(0, 8)}`;
    const proof = { ...data, id };
    
    await db.insert(proofsTable).values(proof);
    return proof;
  }

  async verifyProof(transactionId: string): Promise<DbProof | undefined> {
    const existingProof = await this.getProof(transactionId);
    
    if (!existingProof) {
      const tx = await this.getTransaction(transactionId);
      if (!tx) return undefined;

      const newProof = {
        id: `proof_${randomUUID().slice(0, 8)}`,
        transactionId,
        proofType: tx.proofType,
        commitmentHash: tx.commitmentProof,
        nullifier: generateRandomHex(32),
        publicInputs: JSON.stringify([generateRandomHex(64), generateRandomHex(64)]),
        verified: true,
        verifiedAt: Date.now(),
      };
      
      await db.insert(proofsTable).values(newProof);
      return newProof;
    }

    await db.update(proofsTable)
      .set({ verified: true, verifiedAt: Date.now() })
      .where(eq(proofsTable.transactionId, transactionId));

    return { ...existingProof, verified: true, verifiedAt: Date.now() };
  }

  async getFeeEstimate(amount: string, network: Network): Promise<FeeEstimate> {
    const amountNum = parseFloat(amount) || 0;
    const networkMultipliers: Record<Network, number> = {
      solana: 0.001,
      ethereum: 1.0,
      polygon: 0.1,
      arbitrum: 0.3,
      optimism: 0.25,
      base: 0.2,
    };
    const multiplier = networkMultipliers[network] || 1.0;

    const baseFee = 0.001 * multiplier;
    const proofFee = 0.0005 * multiplier;
    const relayFee = amountNum * 0.001;
    const totalFee = baseFee + proofFee + relayFee;

    return {
      baseFee: baseFee.toFixed(6),
      proofFee: proofFee.toFixed(6),
      relayFee: relayFee.toFixed(6),
      totalFee: totalFee.toFixed(6),
      estimatedGas: Math.floor(21000 * multiplier).toString(),
    };
  }

  private depositCounter = 0;

  async createDeposit(commitment: string, amount: MixerDenomination, depositTx?: string): Promise<PoolDeposit> {
    const id = `dep_${randomUUID().slice(0, 8)}`;
    
    const existingDeposits = await db.select().from(poolDepositsTable);
    const leafIndex = existingDeposits.length;
    
    const deposit: PoolDeposit = {
      id,
      commitment,
      amount,
      depositTx: depositTx || null,
      leafIndex,
      status: "pending",
      createdAt: Date.now(),
      confirmedAt: null,
    };
    
    await db.insert(poolDepositsTable).values(deposit);
    
    await this.updatePoolInfo(amount, 1, 0, parseFloat(amount));
    
    return deposit;
  }

  async getDeposit(id: string): Promise<PoolDeposit | undefined> {
    const result = await db.select().from(poolDepositsTable).where(eq(poolDepositsTable.id, id));
    return result[0];
  }

  async getDepositByCommitment(commitment: string): Promise<PoolDeposit | undefined> {
    const result = await db.select().from(poolDepositsTable).where(eq(poolDepositsTable.commitment, commitment));
    return result[0];
  }

  async confirmDeposit(id: string): Promise<PoolDeposit | undefined> {
    await db.update(poolDepositsTable)
      .set({ status: "confirmed", confirmedAt: Date.now() })
      .where(eq(poolDepositsTable.id, id));
    
    return this.getDeposit(id);
  }

  async markDepositWithdrawn(id: string): Promise<PoolDeposit | undefined> {
    await db.update(poolDepositsTable)
      .set({ status: "withdrawn" })
      .where(eq(poolDepositsTable.id, id));
    
    return this.getDeposit(id);
  }

  async getAllDeposits(): Promise<PoolDeposit[]> {
    return await db.select().from(poolDepositsTable).orderBy(desc(poolDepositsTable.createdAt));
  }

  async getConfirmedDeposits(): Promise<PoolDeposit[]> {
    return await db.select().from(poolDepositsTable).where(eq(poolDepositsTable.status, "confirmed"));
  }

  async createNullifier(nullifier: string, depositId: string, recipient: string, withdrawalTx?: string): Promise<Nullifier> {
    const id = `null_${randomUUID().slice(0, 8)}`;
    
    const nullifierRecord: Nullifier = {
      id,
      nullifier,
      depositId,
      withdrawalTx: withdrawalTx || null,
      recipient,
      spentAt: Date.now(),
    };
    
    await db.insert(nullifiersTable).values(nullifierRecord);
    
    await db.update(poolDepositsTable)
      .set({ status: "withdrawn" })
      .where(eq(poolDepositsTable.id, depositId));
    
    const deposit = await this.getDeposit(depositId);
    if (deposit) {
      await this.updatePoolInfo(deposit.amount as MixerDenomination, 0, 1, -parseFloat(deposit.amount));
    }
    
    return nullifierRecord;
  }

  async isNullifierSpent(nullifier: string): Promise<boolean> {
    const result = await db.select().from(nullifiersTable).where(eq(nullifiersTable.nullifier, nullifier));
    return result.length > 0;
  }

  async saveMerkleRoot(root: string, leafCount: number): Promise<MerkleRoot> {
    const id = `root_${randomUUID().slice(0, 8)}`;
    
    const merkleRoot: MerkleRoot = {
      id,
      root,
      leafCount,
      createdAt: Date.now(),
    };
    
    await db.insert(merkleRootsTable).values(merkleRoot);
    return merkleRoot;
  }

  async isValidMerkleRoot(root: string): Promise<boolean> {
    const result = await db.select().from(merkleRootsTable).where(eq(merkleRootsTable.root, root));
    return result.length > 0;
  }

  async getLatestMerkleRoot(): Promise<MerkleRoot | undefined> {
    const result = await db.select().from(merkleRootsTable).orderBy(desc(merkleRootsTable.createdAt)).limit(1);
    return result[0];
  }

  async getPoolInfo(denomination: MixerDenomination): Promise<PoolInfo | undefined> {
    const result = await db.select().from(poolInfoTable).where(eq(poolInfoTable.denomination, denomination));
    return result[0];
  }

  async updatePoolInfo(denomination: MixerDenomination, depositsChange: number, withdrawalsChange: number, balanceChange: number): Promise<PoolInfo> {
    let existing = await this.getPoolInfo(denomination);
    
    if (!existing) {
      const id = `pool_${denomination}`;
      const newPoolInfo: PoolInfo = {
        id,
        denomination,
        totalDeposits: depositsChange,
        totalWithdrawals: withdrawalsChange,
        currentBalance: balanceChange.toFixed(4),
        lastUpdated: Date.now(),
      };
      await db.insert(poolInfoTable).values(newPoolInfo);
      return newPoolInfo;
    }
    
    const newDeposits = existing.totalDeposits + depositsChange;
    const newWithdrawals = existing.totalWithdrawals + withdrawalsChange;
    const newBalance = parseFloat(existing.currentBalance) + balanceChange;
    
    await db.update(poolInfoTable)
      .set({
        totalDeposits: newDeposits,
        totalWithdrawals: newWithdrawals,
        currentBalance: newBalance.toFixed(4),
        lastUpdated: Date.now(),
      })
      .where(eq(poolInfoTable.denomination, denomination));
    
    return (await this.getPoolInfo(denomination))!;
  }

  async getPoolStats(): Promise<{ totalDeposits: number; totalWithdrawals: number; activeBalance: string }> {
    const allPools = await db.select().from(poolInfoTable);
    
    let totalDeposits = 0;
    let totalWithdrawals = 0;
    let activeBalance = 0;
    
    for (const pool of allPools) {
      totalDeposits += pool.totalDeposits;
      totalWithdrawals += pool.totalWithdrawals;
      activeBalance += parseFloat(pool.currentBalance);
    }
    
    return {
      totalDeposits,
      totalWithdrawals,
      activeBalance: activeBalance.toFixed(4),
    };
  }
}

export const storage = new DatabaseStorage();
