import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { poolWalletService } from "./pool-wallet";
import {
  createTransactionSchema,
  generateStealthAddressSchema,
  verifyProofSchema,
  createDepositSchema,
  withdrawalProofSchema,
  mixerDenominations,
  networks,
} from "@shared/schema";
import { z } from "zod";

const stealthAddressInputSchema = z.object({
  address: z.string().min(1),
  derivationPath: z.string().min(1),
  network: z.enum(networks),
  isUsed: z.boolean().optional().default(false),
});

function generateRandomHex(length: number): string {
  const chars = "0123456789abcdef";
  let result = "0x";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.get("/api/metrics", async (req, res) => {
    try {
      const metrics = await storage.getMetrics();
      res.json(metrics);
    } catch (error) {
      console.error("Error fetching metrics:", error);
      res.status(500).json({ error: "Failed to fetch metrics" });
    }
  });

  app.get("/api/transactions", async (req, res) => {
    try {
      const { status, network } = req.query;
      let transactions = await storage.getTransactions();

      if (status && typeof status === "string") {
        transactions = transactions.filter((tx) => tx.status === status);
      }
      if (network && typeof network === "string") {
        transactions = transactions.filter((tx) => tx.network === network);
      }

      res.json(transactions);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      res.status(500).json({ error: "Failed to fetch transactions" });
    }
  });

  app.get("/api/transactions/:id", async (req, res) => {
    try {
      const transaction = await storage.getTransaction(req.params.id);
      if (!transaction) {
        return res.status(404).json({ error: "Transaction not found" });
      }
      res.json(transaction);
    } catch (error) {
      console.error("Error fetching transaction:", error);
      res.status(500).json({ error: "Failed to fetch transaction" });
    }
  });

  app.post("/api/transactions", async (req, res) => {
    try {
      const validationResult = createTransactionSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Validation failed",
          details: validationResult.error.errors,
        });
      }

      const { recipient, amount, network, proofType } = validationResult.data;

      const transaction = await storage.createTransaction({
        encryptedHash: generateRandomHex(64),
        commitmentProof: generateRandomHex(64),
        recipient,
        amount,
        amountHidden: true,
        network,
        status: "pending",
        proofType: proofType || "zk-SNARK",
        timestamp: Date.now(),
        gasEstimate: Math.floor(21000 + Math.random() * 5000).toString(),
        settlementTx: null,
      });

      res.status(201).json(transaction);
    } catch (error) {
      console.error("Error creating transaction:", error);
      res.status(500).json({ error: "Failed to create transaction" });
    }
  });

  app.get("/api/stealth-addresses", async (req, res) => {
    try {
      const addresses = await storage.getStealthAddresses();
      res.json(addresses);
    } catch (error) {
      console.error("Error fetching stealth addresses:", error);
      res.status(500).json({ error: "Failed to fetch stealth addresses" });
    }
  });

  app.post("/api/stealth-addresses", async (req, res) => {
    try {
      const addresses = Array.isArray(req.body) ? req.body : [req.body];
      
      const validatedAddresses = [];
      for (const addr of addresses) {
        const result = stealthAddressInputSchema.safeParse(addr);
        if (!result.success) {
          return res.status(400).json({
            error: "Validation failed",
            details: result.error.errors,
          });
        }
        validatedAddresses.push({
          address: result.data.address,
          derivationPath: result.data.derivationPath,
          network: result.data.network,
          isUsed: result.data.isUsed,
          createdAt: Date.now(),
        });
      }

      const created = await storage.createStealthAddresses(validatedAddresses);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating stealth addresses:", error);
      res.status(500).json({ error: "Failed to create stealth addresses" });
    }
  });

  app.post("/api/stealth-addresses/generate", async (req, res) => {
    try {
      const validationResult = generateStealthAddressSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Validation failed",
          details: validationResult.error.errors,
        });
      }

      const { seed, network, count } = validationResult.data;

      const addresses = [];
      for (let i = 0; i < count; i++) {
        const seedHash = Array.from(seed).reduce(
          (acc, char) => acc + char.charCodeAt(0),
          0
        );
        const addressBase = ((seedHash * (i + 1) * 7919) % 16777215)
          .toString(16)
          .padStart(6, "0");

        addresses.push({
          address: `0x${addressBase}${generateRandomHex(34).slice(2)}`,
          derivationPath: `m/44'/60'/0'/0/${i}`,
          network,
          isUsed: false,
          createdAt: Date.now(),
        });
      }

      const created = await storage.createStealthAddresses(addresses);
      res.status(201).json(created);
    } catch (error) {
      console.error("Error generating stealth addresses:", error);
      res.status(500).json({ error: "Failed to generate stealth addresses" });
    }
  });

  app.get("/api/proofs/:transactionId", async (req, res) => {
    try {
      const proof = await storage.getProof(req.params.transactionId);
      if (!proof) {
        return res.status(404).json({ error: "Proof not found" });
      }
      res.json(proof);
    } catch (error) {
      console.error("Error fetching proof:", error);
      res.status(500).json({ error: "Failed to fetch proof" });
    }
  });

  app.post("/api/proofs/verify", async (req, res) => {
    try {
      const validationResult = verifyProofSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Validation failed",
          details: validationResult.error.errors,
        });
      }

      const { transactionId } = validationResult.data;
      const proof = await storage.verifyProof(transactionId);

      if (!proof) {
        return res.status(404).json({ error: "Transaction not found" });
      }

      res.json({
        valid: proof.verified,
        verifiedAt: proof.verifiedAt,
        publicInputs: proof.publicInputs,
      });
    } catch (error) {
      console.error("Error verifying proof:", error);
      res.status(500).json({ error: "Failed to verify proof" });
    }
  });

  app.get("/api/fees/estimate", async (req, res) => {
    try {
      const { amount, network } = req.query;

      if (!amount || !network) {
        return res.status(400).json({
          error: "Missing required parameters: amount and network",
        });
      }

      const feeEstimate = await storage.getFeeEstimate(
        amount as string,
        network as any
      );
      res.json(feeEstimate);
    } catch (error) {
      console.error("Error estimating fees:", error);
      res.status(500).json({ error: "Failed to estimate fees" });
    }
  });

  app.get("/api/networks", (req, res) => {
    res.json({
      chainTypes: [
        { id: "solana", name: "Solana" },
        { id: "evm", name: "EVM Chains" },
      ],
      networks: {
        solana: [
          { id: "solana", name: "Solana", symbol: "SOL", isMainnet: true },
        ],
        evm: [
          { id: "ethereum", name: "Ethereum", chainId: 1, symbol: "ETH" },
          { id: "polygon", name: "Polygon", chainId: 137, symbol: "MATIC" },
          { id: "arbitrum", name: "Arbitrum", chainId: 42161, symbol: "ETH" },
          { id: "optimism", name: "Optimism", chainId: 10, symbol: "ETH" },
          { id: "base", name: "Base", chainId: 8453, symbol: "ETH" },
        ],
      },
    });
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: Date.now() });
  });

  app.get("/api/blockchain/solana/stats", async (req, res) => {
    try {
      const stats = await storage.getSolanaStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching Solana stats:", error);
      res.status(500).json({ error: "Failed to fetch Solana stats" });
    }
  });

  // Solana RPC Proxy endpoints (to bypass CORS restrictions)
  const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

  app.post("/api/solana/rpc", async (req, res) => {
    try {
      const response = await fetch(SOLANA_RPC_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(req.body),
      });
      
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Solana RPC proxy error:", error);
      res.status(500).json({ error: "Failed to proxy Solana RPC request" });
    }
  });

  app.get("/api/solana/blockhash", async (req, res) => {
    try {
      const response = await fetch(SOLANA_RPC_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getLatestBlockhash",
          params: [{ commitment: "confirmed" }],
        }),
      });
      
      const data = await response.json();
      if (data.error) {
        return res.status(400).json({ error: data.error.message });
      }
      res.json(data.result);
    } catch (error) {
      console.error("Error fetching blockhash:", error);
      res.status(500).json({ error: "Failed to fetch blockhash" });
    }
  });

  app.get("/api/solana/balance/:address", async (req, res) => {
    try {
      const response = await fetch(SOLANA_RPC_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getBalance",
          params: [req.params.address, { commitment: "confirmed" }],
        }),
      });
      
      const data = await response.json();
      if (data.error) {
        return res.status(400).json({ error: data.error.message });
      }
      res.json({ balance: data.result.value });
    } catch (error) {
      console.error("Error fetching balance:", error);
      res.status(500).json({ error: "Failed to fetch balance" });
    }
  });

  app.post("/api/solana/send-transaction", async (req, res) => {
    try {
      const { signedTransaction, options } = req.body;
      
      const response = await fetch(SOLANA_RPC_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "sendTransaction",
          params: [
            signedTransaction,
            {
              skipPreflight: options?.skipPreflight || false,
              preflightCommitment: options?.preflightCommitment || "confirmed",
              encoding: "base64",
            },
          ],
        }),
      });
      
      const data = await response.json();
      if (data.error) {
        return res.status(400).json({ error: data.error.message });
      }
      res.json({ signature: data.result });
    } catch (error) {
      console.error("Error sending transaction:", error);
      res.status(500).json({ error: "Failed to send transaction" });
    }
  });

  // ============================================
  // Privacy Mixer API Routes
  // ============================================

  app.get("/api/mixer/pool-info", async (req, res) => {
    try {
      const poolInfo = await poolWalletService.getPoolInfo();
      res.json(poolInfo);
    } catch (error) {
      console.error("Error fetching pool info:", error);
      res.status(500).json({ error: "Failed to fetch pool info" });
    }
  });

  app.get("/api/mixer/blockhash", async (req, res) => {
    try {
      const blockhashInfo = await poolWalletService.getRecentBlockhashWithHeight();
      res.json(blockhashInfo);
    } catch (error) {
      console.error("Error fetching blockhash:", error);
      res.status(500).json({ error: "Failed to fetch blockhash" });
    }
  });

  app.get("/api/mixer/confirm-tx/:signature", async (req, res) => {
    try {
      const { signature } = req.params;
      const confirmed = await poolWalletService.confirmTransaction(signature);
      res.json({ confirmed });
    } catch (error) {
      console.error("Error confirming transaction:", error);
      res.status(500).json({ error: "Failed to confirm transaction", confirmed: false });
    }
  });

  app.get("/api/mixer/pool-stats", async (req, res) => {
    try {
      const stats = await storage.getPoolStats();
      const confirmedDeposits = await storage.getConfirmedDeposits();
      const poolInfo = await poolWalletService.getPoolInfo();
      
      res.json({
        ...stats,
        depositsInPool: confirmedDeposits.length,
        denominations: mixerDenominations,
        poolAddress: poolInfo.address,
        poolBalance: poolInfo.balance,
      });
    } catch (error) {
      console.error("Error fetching pool stats:", error);
      res.status(500).json({ error: "Failed to fetch pool stats" });
    }
  });

  app.get("/api/mixer/merkle-root", async (req, res) => {
    try {
      const latestRoot = await storage.getLatestMerkleRoot();
      const deposits = await storage.getConfirmedDeposits();
      
      res.json({
        root: latestRoot?.root || "0".repeat(64),
        leafCount: latestRoot?.leafCount || 0,
        depositsCount: deposits.length,
      });
    } catch (error) {
      console.error("Error fetching merkle root:", error);
      res.status(500).json({ error: "Failed to fetch merkle root" });
    }
  });

  app.post("/api/mixer/deposit", async (req, res) => {
    try {
      const validationResult = createDepositSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Validation failed",
          details: validationResult.error.errors,
        });
      }

      const { commitment, amount, depositTx } = validationResult.data;

      const existingDeposit = await storage.getDepositByCommitment(commitment);
      if (existingDeposit) {
        return res.status(400).json({ error: "Commitment already exists" });
      }

      if (depositTx) {
        const verification = await poolWalletService.verifyDeposit(depositTx, parseFloat(amount));
        if (!verification.verified) {
          return res.status(400).json({ 
            error: `Deposit verification failed: ${verification.error}`,
            details: verification 
          });
        }
        console.log(`Verified deposit: ${verification.actualAmount} SOL from ${verification.sender}`);
      }

      const deposit = await storage.createDeposit(commitment, amount, depositTx);
      
      const confirmedDeposit = await storage.confirmDeposit(deposit.id);

      const deposits = await storage.getConfirmedDeposits();
      const commitments = deposits.map(d => d.commitment);
      
      let rootHash = BigInt(0);
      const FIELD_SIZE = BigInt("21888242871839275222246405745257275088548364400416034343698204186575808495617");
      for (const c of commitments) {
        let hash = BigInt(0);
        for (let i = 0; i < Math.min(c.length, 32); i++) {
          hash = (hash * BigInt(31) + BigInt(c.charCodeAt(i))) % FIELD_SIZE;
        }
        rootHash = (rootHash + hash) % FIELD_SIZE;
      }
      const mockRoot = commitments.length > 0 
        ? rootHash.toString(16).padStart(64, "0")
        : "0".repeat(64);

      await storage.saveMerkleRoot(mockRoot, deposits.length);

      res.json({
        success: true,
        deposit: confirmedDeposit,
        leafIndex: confirmedDeposit?.leafIndex,
        merkleRoot: mockRoot,
        verified: !!depositTx,
      });
    } catch (error) {
      console.error("Error creating deposit:", error);
      res.status(500).json({ error: "Failed to create deposit" });
    }
  });

  app.post("/api/mixer/withdraw", async (req, res) => {
    try {
      const validationResult = withdrawalProofSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Validation failed",
          details: validationResult.error.errors,
        });
      }

      const { nullifier, root, recipient, proof, publicSignals } = validationResult.data;

      if (!nullifier || nullifier.length < 32) {
        return res.status(400).json({ error: "Invalid nullifier format" });
      }

      if (!recipient || recipient.length < 32) {
        return res.status(400).json({ error: "Invalid recipient address" });
      }

      const isSpent = await storage.isNullifierSpent(nullifier);
      if (isSpent) {
        return res.status(400).json({ error: "Nullifier already spent - this note has been used" });
      }

      const isValidRoot = await storage.isValidMerkleRoot(root);
      const latestRoot = await storage.getLatestMerkleRoot();
      
      if (!isValidRoot && (!latestRoot || latestRoot.root !== root)) {
        return res.status(400).json({ 
          error: "Invalid Merkle root - pool state has changed", 
          currentRoot: latestRoot?.root 
        });
      }

      const isProofValid = 
        proof.pi_a.length === 2 &&
        proof.pi_b.length === 2 &&
        proof.pi_b[0].length === 2 &&
        proof.pi_b[1].length === 2 &&
        proof.pi_c.length === 2 &&
        proof.pi_a.every(p => p.startsWith("0x") && p.length >= 64) &&
        proof.pi_c.every(p => p.startsWith("0x") && p.length >= 64);

      if (!isProofValid) {
        return res.status(400).json({ error: "Invalid proof structure" });
      }

      if (publicSignals.length < 2) {
        return res.status(400).json({ error: "Invalid public signals" });
      }

      const proofNullifier = publicSignals[0]?.replace("0x", "");
      const proofRoot = publicSignals[1]?.replace("0x", "");
      
      if (proofNullifier !== nullifier || proofRoot !== root) {
        return res.status(400).json({ error: "Proof public signals do not match provided values" });
      }

      const deposits = await storage.getConfirmedDeposits();
      
      if (deposits.length === 0) {
        return res.status(400).json({ error: "No deposits available in pool" });
      }

      const depositToWithdraw = deposits[0];
      const withdrawAmount = parseFloat(depositToWithdraw.amount);

      const withdrawResult = await poolWalletService.sendWithdrawal(recipient, withdrawAmount);
      
      if (!withdrawResult.success) {
        return res.status(400).json({ 
          error: `Withdrawal transfer failed: ${withdrawResult.error}` 
        });
      }

      const nullifierRecord = await storage.createNullifier(
        nullifier,
        depositToWithdraw.id,
        recipient,
        withdrawResult.signature
      );

      await storage.markDepositWithdrawn(depositToWithdraw.id);

      res.json({
        success: true,
        nullifierRecord,
        recipient,
        amount: depositToWithdraw.amount,
        withdrawTx: withdrawResult.signature,
        message: "Withdrawal successful! SOL has been sent to recipient.",
      });
    } catch (error) {
      console.error("Error processing withdrawal:", error);
      res.status(500).json({ error: "Failed to process withdrawal" });
    }
  });

  app.get("/api/mixer/check-nullifier/:nullifier", async (req, res) => {
    try {
      const isSpent = await storage.isNullifierSpent(req.params.nullifier);
      res.json({ spent: isSpent });
    } catch (error) {
      console.error("Error checking nullifier:", error);
      res.status(500).json({ error: "Failed to check nullifier" });
    }
  });

  app.get("/api/mixer/deposits", async (req, res) => {
    try {
      const deposits = await storage.getAllDeposits();
      res.json(deposits);
    } catch (error) {
      console.error("Error fetching deposits:", error);
      res.status(500).json({ error: "Failed to fetch deposits" });
    }
  });

  return httpServer;
}
