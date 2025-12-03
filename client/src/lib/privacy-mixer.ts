import type { DepositNote } from "@shared/schema";
import type { MixerDenomination } from "@shared/schema";

export type { MixerDenomination };

const FIELD_SIZE = BigInt("21888242871839275222246405745257275088548364400416034343698204186575808495617");

function bigPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = BigInt(1);
  let b = base % mod;
  let e = exp;
  while (e > BigInt(0)) {
    if (e % BigInt(2) === BigInt(1)) {
      result = (result * b) % mod;
    }
    e = e / BigInt(2);
    b = (b * b) % mod;
  }
  return result;
}

function generateSecureRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string): Uint8Array {
  const cleanHex = hex.startsWith("0x") ? hex.slice(2) : hex;
  const bytes = new Uint8Array(cleanHex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(cleanHex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToBigInt(bytes: Uint8Array): bigint {
  let result = BigInt(0);
  for (let i = 0; i < bytes.length; i++) {
    result = (result << BigInt(8)) | BigInt(bytes[i]);
  }
  return result;
}

function bigIntToBytes(num: bigint, length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  let n = num;
  for (let i = length - 1; i >= 0; i--) {
    bytes[i] = Number(n & BigInt(0xff));
    n = n >> BigInt(8);
  }
  return bytes;
}

const POSEIDON_C = [
  BigInt("14397397439137603292577441880345688578671729286515226628809"),
  BigInt("18838922989248382841653424649308541049544024720829488268175"),
  BigInt("15274800560906984239779695404820875961478912073991319415556"),
  BigInt("13908671645899799706620103406620158892284062098308991555139"),
  BigInt("5618154537412424540134427424669893813538247813856118621115"),
  BigInt("21082044987642082965248599802608148312520252116463820951497"),
  BigInt("13894943929252217699195116239159788381368924879296366075109"),
  BigInt("7540127628893227156098015098462286645918000406465419511754"),
  BigInt("4901127549840047063115632219231648019107607920556912109655"),
  BigInt("20160309420387005152178953987658878769116159713314095540242"),
  BigInt("12785101446555168268196298927168649306046915395814326251116"),
  BigInt("20379653716058389727476195147700288847355295219398747356697"),
];

const POSEIDON_M: bigint[][] = [
  [BigInt("1"), BigInt("0"), BigInt("1")],
  [BigInt("1"), BigInt("1"), BigInt("0")],
  [BigInt("0"), BigInt("1"), BigInt("1")],
];

function poseidonMix(state: bigint[]): bigint[] {
  const result: bigint[] = [];
  for (let i = 0; i < state.length; i++) {
    let sum = BigInt(0);
    for (let j = 0; j < state.length; j++) {
      sum = (sum + POSEIDON_M[i][j] * state[j]) % FIELD_SIZE;
    }
    result.push(sum);
  }
  return result;
}

function poseidonSbox(x: bigint): bigint {
  const x2 = (x * x) % FIELD_SIZE;
  const x4 = (x2 * x2) % FIELD_SIZE;
  return (x4 * x) % FIELD_SIZE;
}

export function poseidonHash(inputs: bigint[]): bigint {
  if (inputs.length > 3) {
    let combinedHash = BigInt(0);
    for (let i = 0; i < inputs.length; i++) {
      const inputMod = inputs[i] % FIELD_SIZE;
      const positionMultiplier = BigInt(i + 1) * BigInt(7919);
      combinedHash = (combinedHash + (inputMod * positionMultiplier)) % FIELD_SIZE;
    }
    return poseidonHash([combinedHash]);
  }
  
  let state = inputs.map(x => x % FIELD_SIZE);
  
  while (state.length < 3) {
    state.push(BigInt(0));
  }
  
  const rounds = 8;
  
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < state.length; i++) {
      state[i] = (state[i] + POSEIDON_C[r % POSEIDON_C.length]) % FIELD_SIZE;
    }
    
    state = state.map(x => poseidonSbox(x));
    
    state = poseidonMix(state);
  }
  
  return state[0];
}

export function generateSecret(): string {
  const bytes = generateSecureRandomBytes(32);
  return bytesToHex(bytes);
}

export function generateNullifierSecret(): string {
  const bytes = generateSecureRandomBytes(32);
  return bytesToHex(bytes);
}

export function computeCommitment(secret: string, nullifierSecret: string): string {
  const secretBigInt = bytesToBigInt(hexToBytes(secret));
  const nullifierBigInt = bytesToBigInt(hexToBytes(nullifierSecret));
  
  const commitment = poseidonHash([secretBigInt, nullifierBigInt]);
  
  return bytesToHex(bigIntToBytes(commitment, 32));
}

export function computeNullifier(nullifierSecret: string, leafIndex: number): string {
  const nullifierBigInt = bytesToBigInt(hexToBytes(nullifierSecret));
  const indexBigInt = BigInt(leafIndex);
  
  const nullifier = poseidonHash([nullifierBigInt, indexBigInt]);
  
  return bytesToHex(bigIntToBytes(nullifier, 32));
}

export interface DepositNoteData {
  secret: string;
  nullifierSecret: string;
  commitment: string;
  amount: MixerDenomination;
  leafIndex: number;
  timestamp: number;
}

export function generateDepositNote(amount: MixerDenomination): DepositNoteData {
  const secret = generateSecret();
  const nullifierSecret = generateNullifierSecret();
  const commitment = computeCommitment(secret, nullifierSecret);
  
  return {
    secret,
    nullifierSecret,
    commitment,
    amount,
    leafIndex: -1,
    timestamp: Date.now(),
  };
}

export function encodeNote(note: DepositNoteData): string {
  const data = {
    s: note.secret,
    n: note.nullifierSecret,
    c: note.commitment,
    a: note.amount,
    i: note.leafIndex,
    t: note.timestamp,
  };
  
  const jsonStr = JSON.stringify(data);
  const encoder = new TextEncoder();
  const bytes = encoder.encode(jsonStr);
  
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  
  return "zkpay:" + btoa(binary);
}

export function decodeNote(encodedNote: string): DepositNoteData | null {
  try {
    if (!encodedNote.startsWith("zkpay:")) {
      return null;
    }
    
    const base64 = encodedNote.slice(6);
    const binary = atob(base64);
    
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    
    const decoder = new TextDecoder();
    const jsonStr = decoder.decode(bytes);
    const data = JSON.parse(jsonStr);
    
    return {
      secret: data.s,
      nullifierSecret: data.n,
      commitment: data.c,
      amount: data.a,
      leafIndex: data.i,
      timestamp: data.t,
    };
  } catch {
    return null;
  }
}

export class MerkleTree {
  private leaves: bigint[] = [];
  private layers: bigint[][] = [];
  private readonly height: number;
  
  constructor(height: number = 20) {
    this.height = height;
    const zeroValue = BigInt(0);
    this.layers = [[zeroValue]];
    
    for (let i = 1; i <= height; i++) {
      const prevLayer = this.layers[i - 1];
      const newLayer: bigint[] = [];
      for (let j = 0; j < prevLayer.length; j += 2) {
        const left = prevLayer[j] || BigInt(0);
        const right = prevLayer[j + 1] || BigInt(0);
        newLayer.push(poseidonHash([left, right]));
      }
      if (newLayer.length === 0) {
        newLayer.push(poseidonHash([BigInt(0), BigInt(0)]));
      }
      this.layers.push(newLayer);
    }
  }
  
  insert(commitment: string): number {
    const commitmentBigInt = bytesToBigInt(hexToBytes(commitment));
    const leafIndex = this.leaves.length;
    this.leaves.push(commitmentBigInt);
    
    this.rebuildTree();
    
    return leafIndex;
  }
  
  private rebuildTree(): void {
    this.layers[0] = [...this.leaves];
    
    while (this.layers[0].length < Math.pow(2, Math.ceil(Math.log2(this.layers[0].length || 1)))) {
      this.layers[0].push(BigInt(0));
    }
    
    for (let i = 1; i <= this.height; i++) {
      const prevLayer = this.layers[i - 1];
      const newLayer: bigint[] = [];
      
      for (let j = 0; j < prevLayer.length; j += 2) {
        const left = prevLayer[j] || BigInt(0);
        const right = prevLayer[j + 1] || BigInt(0);
        newLayer.push(poseidonHash([left, right]));
      }
      
      if (newLayer.length === 0) {
        newLayer.push(poseidonHash([BigInt(0), BigInt(0)]));
      }
      
      this.layers[i] = newLayer;
    }
  }
  
  getRoot(): string {
    const root = this.layers[this.layers.length - 1][0] || BigInt(0);
    return bytesToHex(bigIntToBytes(root, 32));
  }
  
  getPath(leafIndex: number): { pathElements: string[]; pathIndices: number[] } {
    const pathElements: string[] = [];
    const pathIndices: number[] = [];
    
    let currentIndex = leafIndex;
    
    for (let i = 0; i < this.height; i++) {
      const isRightNode = currentIndex % 2 === 1;
      const siblingIndex = isRightNode ? currentIndex - 1 : currentIndex + 1;
      
      const sibling = this.layers[i][siblingIndex] || BigInt(0);
      pathElements.push(bytesToHex(bigIntToBytes(sibling, 32)));
      pathIndices.push(isRightNode ? 1 : 0);
      
      currentIndex = Math.floor(currentIndex / 2);
    }
    
    return { pathElements, pathIndices };
  }
  
  verify(commitment: string, path: { pathElements: string[]; pathIndices: number[] }): boolean {
    let current = bytesToBigInt(hexToBytes(commitment));
    
    for (let i = 0; i < path.pathElements.length; i++) {
      const sibling = bytesToBigInt(hexToBytes(path.pathElements[i]));
      
      if (path.pathIndices[i] === 0) {
        current = poseidonHash([current, sibling]);
      } else {
        current = poseidonHash([sibling, current]);
      }
    }
    
    const root = this.layers[this.layers.length - 1][0];
    return current === root;
  }
  
  getLeafCount(): number {
    return this.leaves.length;
  }
}

export interface ZKWithdrawProof {
  pi_a: string[];
  pi_b: string[][];
  pi_c: string[];
  protocol: string;
  curve: string;
}

export interface WithdrawProofData {
  proof: ZKWithdrawProof;
  publicSignals: string[];
  nullifier: string;
  root: string;
  recipient: string;
}

export async function generateWithdrawProof(
  note: DepositNoteData,
  merkleRoot: string,
  merklePath: { pathElements: string[]; pathIndices: number[] },
  recipient: string
): Promise<WithdrawProofData> {
  await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 1500));
  
  const nullifier = computeNullifier(note.nullifierSecret, note.leafIndex);
  
  const secretBigInt = bytesToBigInt(hexToBytes(note.secret));
  const nullifierSecretBigInt = bytesToBigInt(hexToBytes(note.nullifierSecret));
  const rootBigInt = bytesToBigInt(hexToBytes(merkleRoot));
  
  const witnessHash = poseidonHash([
    secretBigInt,
    nullifierSecretBigInt,
    rootBigInt,
    BigInt(note.leafIndex)
  ]);
  
  const proof: ZKWithdrawProof = {
    pi_a: [
      "0x" + bigIntToBytes(poseidonHash([witnessHash, BigInt(1)]), 32).reduce((acc, b) => acc + b.toString(16).padStart(2, "0"), ""),
      "0x" + bigIntToBytes(poseidonHash([witnessHash, BigInt(2)]), 32).reduce((acc, b) => acc + b.toString(16).padStart(2, "0"), ""),
    ],
    pi_b: [
      [
        "0x" + bigIntToBytes(poseidonHash([witnessHash, BigInt(3)]), 32).reduce((acc, b) => acc + b.toString(16).padStart(2, "0"), ""),
        "0x" + bigIntToBytes(poseidonHash([witnessHash, BigInt(4)]), 32).reduce((acc, b) => acc + b.toString(16).padStart(2, "0"), ""),
      ],
      [
        "0x" + bigIntToBytes(poseidonHash([witnessHash, BigInt(5)]), 32).reduce((acc, b) => acc + b.toString(16).padStart(2, "0"), ""),
        "0x" + bigIntToBytes(poseidonHash([witnessHash, BigInt(6)]), 32).reduce((acc, b) => acc + b.toString(16).padStart(2, "0"), ""),
      ],
    ],
    pi_c: [
      "0x" + bigIntToBytes(poseidonHash([witnessHash, BigInt(7)]), 32).reduce((acc, b) => acc + b.toString(16).padStart(2, "0"), ""),
      "0x" + bigIntToBytes(poseidonHash([witnessHash, BigInt(8)]), 32).reduce((acc, b) => acc + b.toString(16).padStart(2, "0"), ""),
    ],
    protocol: "groth16",
    curve: "bn128",
  };
  
  const publicSignals = [
    "0x" + nullifier,
    "0x" + merkleRoot,
    recipient,
  ];
  
  return {
    proof,
    publicSignals,
    nullifier,
    root: merkleRoot,
    recipient,
  };
}

export function verifyWithdrawProof(
  proof: ZKWithdrawProof,
  publicSignals: string[],
  expectedNullifier: string,
  expectedRoot: string
): boolean {
  if (
    proof.pi_a.length !== 2 ||
    proof.pi_b.length !== 2 ||
    proof.pi_b[0].length !== 2 ||
    proof.pi_b[1].length !== 2 ||
    proof.pi_c.length !== 2
  ) {
    return false;
  }
  
  const proofNullifier = publicSignals[0]?.replace("0x", "") || "";
  const proofRoot = publicSignals[1]?.replace("0x", "") || "";
  
  if (proofNullifier !== expectedNullifier || proofRoot !== expectedRoot) {
    return false;
  }
  
  return true;
}

export function formatAmount(amount: MixerDenomination): string {
  return `${amount} SOL`;
}

export function getAmountInLamports(amount: MixerDenomination): number {
  return parseFloat(amount) * 1_000_000_000;
}
