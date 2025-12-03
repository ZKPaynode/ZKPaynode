import { z } from "zod";
import { pgTable, text, boolean, bigint, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

// Chain types - Solana and EVM
export const chainTypes = ["solana", "evm"] as const;
export type ChainType = typeof chainTypes[number];

// EVM networks
export const evmNetworks = ["ethereum", "polygon", "arbitrum", "optimism", "base"] as const;
export type EvmNetwork = typeof evmNetworks[number];

// All networks (for backward compatibility)
export const networks = ["solana", ...evmNetworks] as const;
export type Network = typeof networks[number];

// Transaction status types
export const transactionStatuses = ["pending", "proving", "verified", "settled", "failed"] as const;
export type TransactionStatus = typeof transactionStatuses[number];

// Proof types
export const proofTypes = ["zk-SNARK", "zk-STARK"] as const;
export type ProofType = typeof proofTypes[number];

// Transaction schema
export const transactionSchema = z.object({
  id: z.string(),
  encryptedHash: z.string(),
  commitmentProof: z.string(),
  recipient: z.string(),
  amount: z.string(),
  amountHidden: z.boolean().default(true),
  network: z.enum(networks),
  status: z.enum(transactionStatuses),
  proofType: z.enum(proofTypes),
  timestamp: z.number(),
  gasEstimate: z.string().optional(),
  settlementTx: z.string().optional(),
});

export type Transaction = z.infer<typeof transactionSchema>;
export type InsertTransaction = Omit<Transaction, "id" | "timestamp">;

// Stealth address schema
export const stealthAddressSchema = z.object({
  id: z.string(),
  address: z.string(),
  derivationPath: z.string(),
  network: z.enum(networks),
  isUsed: z.boolean().default(false),
  createdAt: z.number(),
});

export type StealthAddress = z.infer<typeof stealthAddressSchema>;

// Proof verification schema
export const proofSchema = z.object({
  id: z.string(),
  transactionId: z.string(),
  proofType: z.enum(proofTypes),
  commitmentHash: z.string(),
  nullifier: z.string(),
  publicInputs: z.array(z.string()),
  verified: z.boolean(),
  verifiedAt: z.number().optional(),
});

export type Proof = z.infer<typeof proofSchema>;

// Wallet connection schema
export const walletSchema = z.object({
  address: z.string(),
  network: z.enum(networks),
  balance: z.string(),
  isConnected: z.boolean(),
});

export type Wallet = z.infer<typeof walletSchema>;

// API request/response schemas
export const createTransactionSchema = z.object({
  recipient: z.string().min(1, "Recipient address required"),
  amount: z.string().min(1, "Amount required"),
  network: z.enum(networks),
  proofType: z.enum(proofTypes).default("zk-SNARK"),
});

export type CreateTransactionRequest = z.infer<typeof createTransactionSchema>;

export const generateStealthAddressSchema = z.object({
  seed: z.string().min(12, "Seed phrase must be at least 12 characters"),
  network: z.enum(networks),
  count: z.number().min(1).max(10).default(1),
});

export type GenerateStealthAddressRequest = z.infer<typeof generateStealthAddressSchema>;

export const verifyProofSchema = z.object({
  transactionId: z.string(),
  proof: z.string(),
});

export type VerifyProofRequest = z.infer<typeof verifyProofSchema>;

// Dashboard metrics
export const metricsSchema = z.object({
  totalTransactions: z.number(),
  activeStealthAddresses: z.number(),
  proofsGenerated: z.number(),
  networksConnected: z.number(),
  totalVolume: z.string(),
  avgProofTime: z.string(),
});

export type Metrics = z.infer<typeof metricsSchema>;

// Fee estimation
export const feeEstimateSchema = z.object({
  baseFee: z.string(),
  proofFee: z.string(),
  relayFee: z.string(),
  totalFee: z.string(),
  estimatedGas: z.string(),
});

export type FeeEstimate = z.infer<typeof feeEstimateSchema>;

// SDK documentation types
export interface DocSection {
  id: string;
  title: string;
  content: string;
  code?: string;
  language?: string;
}

export interface ApiEndpoint {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  description: string;
  parameters?: Array<{
    name: string;
    type: string;
    required: boolean;
    description: string;
  }>;
  response?: string;
}

// Legacy user schema (keeping for compatibility)
export const insertUserSchema = z.object({
  username: z.string(),
  password: z.string(),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = InsertUser & { id: string };

// Drizzle database tables
export const transactionsTable = pgTable("transactions", {
  id: varchar("id", { length: 50 }).primaryKey(),
  encryptedHash: text("encrypted_hash").notNull(),
  commitmentProof: text("commitment_proof").notNull(),
  recipient: text("recipient").notNull(),
  amount: text("amount").notNull(),
  amountHidden: boolean("amount_hidden").default(true).notNull(),
  network: varchar("network", { length: 20 }).notNull(),
  status: varchar("status", { length: 20 }).notNull(),
  proofType: varchar("proof_type", { length: 20 }).notNull(),
  timestamp: bigint("timestamp", { mode: "number" }).notNull(),
  gasEstimate: text("gas_estimate"),
  settlementTx: text("settlement_tx"),
});

export const stealthAddressesTable = pgTable("stealth_addresses", {
  id: varchar("id", { length: 50 }).primaryKey(),
  address: text("address").notNull(),
  derivationPath: text("derivation_path").notNull(),
  network: varchar("network", { length: 20 }).notNull(),
  isUsed: boolean("is_used").default(false).notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const proofsTable = pgTable("proofs", {
  id: varchar("id", { length: 50 }).primaryKey(),
  transactionId: varchar("transaction_id", { length: 50 }).notNull(),
  proofType: varchar("proof_type", { length: 20 }).notNull(),
  commitmentHash: text("commitment_hash").notNull(),
  nullifier: text("nullifier").notNull(),
  publicInputs: text("public_inputs").notNull(),
  verified: boolean("verified").default(false).notNull(),
  verifiedAt: bigint("verified_at", { mode: "number" }),
});

export const blockchainMetricsTable = pgTable("blockchain_metrics", {
  id: varchar("id", { length: 50 }).primaryKey(),
  network: varchar("network", { length: 20 }).notNull(),
  totalTransactions: bigint("total_transactions", { mode: "number" }).default(0).notNull(),
  totalVolume: text("total_volume").default("0").notNull(),
  lastBlockHeight: bigint("last_block_height", { mode: "number" }),
  lastUpdated: bigint("last_updated", { mode: "number" }).notNull(),
});

// Database insert schemas
export const insertDbTransactionSchema = createInsertSchema(transactionsTable).omit({ id: true });
export const insertDbStealthAddressSchema = createInsertSchema(stealthAddressesTable).omit({ id: true });
export const insertDbProofSchema = createInsertSchema(proofsTable).omit({ id: true });

// Database types
export type DbTransaction = typeof transactionsTable.$inferSelect;
export type InsertDbTransaction = z.infer<typeof insertDbTransactionSchema>;
export type DbStealthAddress = typeof stealthAddressesTable.$inferSelect;
export type InsertDbStealthAddress = z.infer<typeof insertDbStealthAddressSchema>;
export type DbProof = typeof proofsTable.$inferSelect;
export type InsertDbProof = z.infer<typeof insertDbProofSchema>;
export type BlockchainMetrics = typeof blockchainMetricsTable.$inferSelect;

// ============================================
// Privacy Mixer Schema
// ============================================

// Suggested denomination amounts for the mixer (in SOL)
export const mixerDenominations = ["0.1", "0.5", "1", "5", "10"] as const;
export type MixerDenomination = string; // Allow any custom amount

// Deposit status
export const depositStatuses = ["pending", "confirmed", "withdrawn", "expired"] as const;
export type DepositStatus = typeof depositStatuses[number];

// Pool deposits table - stores all deposits with their commitments
export const poolDepositsTable = pgTable("pool_deposits", {
  id: varchar("id", { length: 50 }).primaryKey(),
  commitment: text("commitment").notNull().unique(),
  amount: text("amount").notNull(),
  depositTx: text("deposit_tx"),
  leafIndex: bigint("leaf_index", { mode: "number" }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  confirmedAt: bigint("confirmed_at", { mode: "number" }),
});

// Nullifiers table - tracks spent nullifiers to prevent double-spending
export const nullifiersTable = pgTable("nullifiers", {
  id: varchar("id", { length: 50 }).primaryKey(),
  nullifier: text("nullifier").notNull().unique(),
  depositId: varchar("deposit_id", { length: 50 }).notNull(),
  withdrawalTx: text("withdrawal_tx"),
  recipient: text("recipient").notNull(),
  spentAt: bigint("spent_at", { mode: "number" }).notNull(),
});

// Merkle tree roots - stores historical roots for verification
export const merkleRootsTable = pgTable("merkle_roots", {
  id: varchar("id", { length: 50 }).primaryKey(),
  root: text("root").notNull().unique(),
  leafCount: bigint("leaf_count", { mode: "number" }).notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

// Pool info - tracks pool state
export const poolInfoTable = pgTable("pool_info", {
  id: varchar("id", { length: 50 }).primaryKey(),
  denomination: text("denomination").notNull(),
  totalDeposits: bigint("total_deposits", { mode: "number" }).default(0).notNull(),
  totalWithdrawals: bigint("total_withdrawals", { mode: "number" }).default(0).notNull(),
  currentBalance: text("current_balance").default("0").notNull(),
  lastUpdated: bigint("last_updated", { mode: "number" }).notNull(),
});

// Zod schemas for privacy mixer
export const depositNoteSchema = z.object({
  secret: z.string().length(64),
  nullifier: z.string().length(64),
  commitment: z.string().length(64),
  amount: z.string().refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
    message: "Amount must be a positive number",
  }),
  leafIndex: z.number(),
  timestamp: z.number(),
});

export type DepositNote = z.infer<typeof depositNoteSchema>;

export const createDepositSchema = z.object({
  commitment: z.string().min(1, "Commitment required"),
  amount: z.string().refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
    message: "Amount must be a positive number",
  }),
  depositTx: z.string().optional(),
});

export type CreateDepositRequest = z.infer<typeof createDepositSchema>;

export const withdrawalProofSchema = z.object({
  nullifier: z.string().min(1, "Nullifier required"),
  root: z.string().min(1, "Merkle root required"),
  recipient: z.string().min(1, "Recipient address required"),
  proof: z.object({
    pi_a: z.array(z.string()),
    pi_b: z.array(z.array(z.string())),
    pi_c: z.array(z.string()),
  }),
  publicSignals: z.array(z.string()),
});

export type WithdrawalProofRequest = z.infer<typeof withdrawalProofSchema>;

// Insert schemas
export const insertPoolDepositSchema = createInsertSchema(poolDepositsTable).omit({ id: true });
export const insertNullifierSchema = createInsertSchema(nullifiersTable).omit({ id: true });
export const insertMerkleRootSchema = createInsertSchema(merkleRootsTable).omit({ id: true });
export const insertPoolInfoSchema = createInsertSchema(poolInfoTable).omit({ id: true });

// Database types for mixer
export type PoolDeposit = typeof poolDepositsTable.$inferSelect;
export type InsertPoolDeposit = z.infer<typeof insertPoolDepositSchema>;
export type Nullifier = typeof nullifiersTable.$inferSelect;
export type InsertNullifier = z.infer<typeof insertNullifierSchema>;
export type MerkleRoot = typeof merkleRootsTable.$inferSelect;
export type InsertMerkleRoot = z.infer<typeof insertMerkleRootSchema>;
export type PoolInfo = typeof poolInfoTable.$inferSelect;
