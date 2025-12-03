// Mock cryptographic utilities for demonstration

export function generateRandomHex(length: number): string {
  const chars = "0123456789abcdef";
  let result = "0x";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function truncateAddress(address: string, start = 6, end = 4): string {
  if (address.length <= start + end) return address;
  return `${address.slice(0, start)}...${address.slice(-end)}`;
}

export function generateCommitmentProof(): string {
  return generateRandomHex(64);
}

export function generateNullifier(): string {
  return generateRandomHex(32);
}

export function generateStealthAddress(seed: string, index: number): string {
  const seedHash = Array.from(seed).reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const addressBase = ((seedHash * (index + 1) * 7919) % 16777215).toString(16).padStart(6, "0");
  return `0x${addressBase}${generateRandomHex(34).slice(2)}`;
}

export function deriveDerivationPath(index: number): string {
  return `m/44'/60'/0'/0/${index}`;
}

export function formatBalance(balance: string): string {
  const num = parseFloat(balance);
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(2)}M`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(2)}K`;
  }
  return num.toFixed(4);
}

export function obfuscateAmount(amount: string): string {
  return "•".repeat(amount.length);
}

export function generateProofData() {
  return {
    pi_a: [generateRandomHex(64), generateRandomHex(64)],
    pi_b: [[generateRandomHex(64), generateRandomHex(64)], [generateRandomHex(64), generateRandomHex(64)]],
    pi_c: [generateRandomHex(64), generateRandomHex(64)],
    protocol: "groth16",
    curve: "bn128",
  };
}

export function simulateProofGeneration(): Promise<boolean> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(Math.random() > 0.05);
    }, 2000 + Math.random() * 1000);
  });
}

export function calculateFee(amount: string, network: string): {
  baseFee: string;
  proofFee: string;
  relayFee: string;
  totalFee: string;
} {
  const amountNum = parseFloat(amount) || 0;
  const networkMultipliers: Record<string, number> = {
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
  };
}
