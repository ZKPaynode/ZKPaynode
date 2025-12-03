import { useState, useEffect } from "react";
import { useSolanaWallet, useConnection } from "@/lib/solana-wallet";
import { PublicKey, Transaction, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { 
  Shield, 
  Lock, 
  Unlock, 
  Copy, 
  Download, 
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Key,
  Hash,
  Wallet,
  ArrowRight,
  RefreshCw,
  ExternalLink
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  generateDepositNote, 
  encodeNote, 
  decodeNote, 
  computeNullifier,
  generateWithdrawProof,
  type DepositNoteData,
  type MixerDenomination
} from "@/lib/privacy-mixer";
import type { MixerDenomination as SchemaDenomination } from "@shared/schema";

interface PoolStats {
  totalDeposits: number;
  totalWithdrawals: number;
  activeBalance: string;
  depositsInPool: number;
  denominations: string[];
  poolAddress: string;
  poolBalance: number;
}

interface MerkleRootData {
  root: string;
  leafCount: number;
  depositsCount: number;
}

export function PrivacyMixer() {
  const { publicKey, connected, sendTransaction } = useSolanaWallet();
  const { connection } = useConnection();
  const { toast } = useToast();
  
  // Debug logging for production wallet issues
  useEffect(() => {
    console.log("[PrivacyMixer] Wallet state:", {
      connected,
      publicKey: publicKey?.toBase58() || null,
      hasSendTransaction: !!sendTransaction
    });
  }, [connected, publicKey, sendTransaction]);
  
  const [activeTab, setActiveTab] = useState<"deposit" | "withdraw">("deposit");
  const [selectedAmount, setSelectedAmount] = useState<SchemaDenomination>("0.1");
  const [depositNote, setDepositNote] = useState<DepositNoteData | null>(null);
  const [encodedNote, setEncodedNote] = useState<string>("");
  const [showNote, setShowNote] = useState(false);
  const [withdrawNote, setWithdrawNote] = useState<string>("");
  const [recipientAddress, setRecipientAddress] = useState<string>("");
  const [depositStep, setDepositStep] = useState<number>(0);
  const [withdrawStep, setWithdrawStep] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [depositTxSignature, setDepositTxSignature] = useState<string>("");
  const [withdrawTxSignature, setWithdrawTxSignature] = useState<string>("");

  const { data: poolStats, isLoading: statsLoading } = useQuery<PoolStats>({
    queryKey: ["/api/mixer/pool-stats"],
    refetchInterval: 10000,
  });

  const { data: merkleRoot, isLoading: rootLoading } = useQuery<MerkleRootData>({
    queryKey: ["/api/mixer/merkle-root"],
    refetchInterval: 10000,
  });

  const depositMutation = useMutation({
    mutationFn: async (data: { commitment: string; amount: SchemaDenomination; depositTx?: string }) => {
      const response = await apiRequest("POST", "/api/mixer/deposit", data);
      return response.json();
    },
    onSuccess: (data: { leafIndex: number; verified?: boolean }) => {
      if (depositNote) {
        const updatedNote = {
          ...depositNote,
          leafIndex: data.leafIndex,
        };
        setDepositNote(updatedNote);
        setEncodedNote(encodeNote(updatedNote));
      }
      setDepositStep(4);
      queryClient.invalidateQueries({ queryKey: ["/api/mixer/pool-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mixer/merkle-root"] });
      toast({
        title: "Deposit Successful",
        description: data.verified 
          ? "Your SOL has been deposited and verified on-chain. Save your secret note!" 
          : "Your commitment has been added to the mixing pool. Save your secret note!",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Deposit Failed",
        description: error.message,
        variant: "destructive",
      });
      setDepositStep(1);
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: async (data: { 
      nullifier: string; 
      root: string; 
      recipient: string;
      proof: {
        pi_a: string[];
        pi_b: string[][];
        pi_c: string[];
      };
      publicSignals: string[];
    }) => {
      const response = await apiRequest("POST", "/api/mixer/withdraw", data);
      return response.json();
    },
    onSuccess: (data: { amount: string; recipient: string; withdrawTx?: string }) => {
      setWithdrawStep(5);
      if (data.withdrawTx) {
        setWithdrawTxSignature(data.withdrawTx);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/mixer/pool-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mixer/merkle-root"] });
      toast({
        title: "Withdrawal Successful",
        description: data.withdrawTx 
          ? `${data.amount} SOL sent to ${data.recipient.slice(0, 8)}...` 
          : `${data.amount} SOL ready for release to ${data.recipient.slice(0, 8)}...`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Withdrawal Failed",
        description: error.message,
        variant: "destructive",
      });
      setWithdrawStep(0);
    },
  });

  const handleGenerateNote = () => {
    const note = generateDepositNote(selectedAmount);
    setDepositNote(note);
    setDepositStep(1);
  };

  const handleDeposit = async () => {
    if (!depositNote || !publicKey || !poolStats?.poolAddress) {
      toast({
        title: "Cannot Deposit",
        description: "Please connect your wallet and try again",
        variant: "destructive",
      });
      return;
    }
    
    setIsProcessing(true);
    setDepositStep(2);
    
    try {
      const poolPubkey = new PublicKey(poolStats.poolAddress);
      const lamports = Math.floor(parseFloat(depositNote.amount) * LAMPORTS_PER_SOL);
      
      const blockhashResponse = await fetch("/api/mixer/blockhash");
      const { blockhash, lastValidBlockHeight } = await blockhashResponse.json();
      
      if (!blockhash) {
        throw new Error("Failed to get blockhash from server");
      }
      
      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: poolPubkey,
          lamports,
        })
      );
      
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = publicKey;
      transaction.lastValidBlockHeight = lastValidBlockHeight;

      setDepositStep(3);
      
      const signature = await sendTransaction(transaction, connection, {
        skipPreflight: true,
        maxRetries: 0,
      });
      setDepositTxSignature(signature);
      
      let confirmed = false;
      for (let i = 0; i < 30; i++) {
        const confirmResponse = await fetch(`/api/mixer/confirm-tx/${signature}`);
        const { confirmed: isConfirmed } = await confirmResponse.json();
        if (isConfirmed) {
          confirmed = true;
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
      if (!confirmed) {
        throw new Error("Transaction confirmation timeout. Please check Solscan for status.");
      }
      
      await depositMutation.mutateAsync({
        commitment: depositNote.commitment,
        amount: depositNote.amount,
        depositTx: signature,
      });
    } catch (error) {
      console.error("Deposit failed:", error);
      toast({
        title: "Deposit Failed",
        description: error instanceof Error ? error.message : "Transaction failed",
        variant: "destructive",
      });
      setDepositStep(1);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleWithdraw = async () => {
    if (!withdrawNote || !recipientAddress) {
      toast({
        title: "Missing Information",
        description: "Please enter your secret note and recipient address",
        variant: "destructive",
      });
      return;
    }

    const decoded = decodeNote(withdrawNote);
    if (!decoded) {
      toast({
        title: "Invalid Note",
        description: "The secret note format is invalid",
        variant: "destructive",
      });
      return;
    }

    if (decoded.leafIndex < 0) {
      toast({
        title: "Note Not Deposited",
        description: "This note hasn't been deposited to the pool yet",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    setWithdrawStep(1);

    try {
      setWithdrawStep(2);
      
      const nullifier = computeNullifier(decoded.nullifierSecret, decoded.leafIndex);
      const currentRoot = merkleRoot?.root || "0".repeat(64);
      
      setWithdrawStep(3);
      
      const proofData = await generateWithdrawProof(
        decoded,
        currentRoot,
        { pathElements: [], pathIndices: [] },
        recipientAddress
      );

      await withdrawMutation.mutateAsync({
        nullifier: proofData.nullifier,
        root: proofData.root,
        recipient: recipientAddress,
        proof: proofData.proof,
        publicSignals: proofData.publicSignals,
      });
    } catch (error) {
      toast({
        title: "Withdrawal Failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
      setWithdrawStep(0);
    } finally {
      setIsProcessing(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Copied to clipboard",
    });
  };

  const downloadNote = () => {
    if (!encodedNote) return;
    
    const blob = new Blob([encodedNote], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zkpay-note-${selectedAmount}sol-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    
    toast({
      title: "Downloaded",
      description: "Your secret note has been downloaded. Keep it safe!",
    });
  };

  const resetDeposit = () => {
    setDepositNote(null);
    setEncodedNote("");
    setDepositStep(0);
    setShowNote(false);
    setDepositTxSignature("");
  };

  const resetWithdraw = () => {
    setWithdrawNote("");
    setRecipientAddress("");
    setWithdrawStep(0);
    setWithdrawTxSignature("");
  };

  return (
    <div className="space-y-6">
      <Card className="border-primary/20">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Privacy Mixer</CardTitle>
              <CardDescription>
                Deposit SOL → Generate ZK Proof → Withdraw Privately
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {poolStats?.poolAddress && (
            <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 mb-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-muted-foreground">Pool Address (Solana Mainnet)</div>
                  <code className="text-xs font-mono" data-testid="text-pool-address">
                    {poolStats.poolAddress}
                  </code>
                </div>
                <div className="text-right">
                  <div className="text-sm text-muted-foreground">Pool SOL Balance</div>
                  <div className="text-lg font-bold text-primary" data-testid="text-pool-sol-balance">
                    {poolStats.poolBalance?.toFixed(4) || "0"} SOL
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="text-sm text-muted-foreground">Pool Deposits</div>
              <div className="text-2xl font-bold" data-testid="text-pool-deposits">
                {statsLoading ? "..." : poolStats?.totalDeposits || 0}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="text-sm text-muted-foreground">Tracked Balance</div>
              <div className="text-2xl font-bold" data-testid="text-pool-balance">
                {statsLoading ? "..." : `${poolStats?.activeBalance || "0"} SOL`}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="text-sm text-muted-foreground">In Pool</div>
              <div className="text-2xl font-bold" data-testid="text-deposits-in-pool">
                {statsLoading ? "..." : poolStats?.depositsInPool || 0}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="text-sm text-muted-foreground">Merkle Leaves</div>
              <div className="text-2xl font-bold" data-testid="text-merkle-leaves">
                {rootLoading ? "..." : merkleRoot?.leafCount || 0}
              </div>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "deposit" | "withdraw")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="deposit" className="gap-2" data-testid="tab-deposit">
                <Lock className="h-4 w-4" />
                Deposit
              </TabsTrigger>
              <TabsTrigger value="withdraw" className="gap-2" data-testid="tab-withdraw">
                <Unlock className="h-4 w-4" />
                Withdraw
              </TabsTrigger>
            </TabsList>

            <TabsContent value="deposit" className="space-y-4 mt-4">
              {depositStep === 0 && (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-muted/30 border border-dashed">
                    <h4 className="font-medium mb-2 flex items-center gap-2">
                      <Key className="h-4 w-4" />
                      How Deposit Works
                    </h4>
                    <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                      <li>Choose an amount to deposit</li>
                      <li>Generate a secret commitment (ZK proof)</li>
                      <li>Send funds to the mixing pool</li>
                      <li>Save your secret note for withdrawal</li>
                    </ol>
                  </div>

                  <div className="space-y-3">
                    <Label>Deposit Amount (SOL)</Label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {["0.1", "0.5", "1", "5", "10"].map((amount) => (
                        <Button
                          key={amount}
                          type="button"
                          variant={selectedAmount === amount ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedAmount(amount)}
                          data-testid={`button-preset-${amount}`}
                        >
                          {amount} SOL
                        </Button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        step="0.01"
                        min="0.001"
                        placeholder="Custom amount"
                        value={selectedAmount}
                        onChange={(e) => setSelectedAmount(e.target.value)}
                        className="flex-1"
                        data-testid="input-custom-amount"
                      />
                      <span className="text-muted-foreground">SOL</span>
                    </div>
                  </div>

                  <Button 
                    className="w-full" 
                    onClick={handleGenerateNote}
                    data-testid="button-generate-commitment"
                  >
                    <Key className="h-4 w-4 mr-2" />
                    Generate Secret Commitment
                  </Button>
                </div>
              )}

              {depositStep >= 1 && depositNote && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium">Deposit Progress</h4>
                    <Button variant="ghost" size="sm" onClick={resetDeposit}>
                      <RefreshCw className="h-4 w-4 mr-1" />
                      Reset
                    </Button>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${depositStep >= 1 ? 'bg-green-500 text-white' : 'bg-muted'}`}>
                        {depositStep >= 1 ? <CheckCircle2 className="h-5 w-5" /> : "1"}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">Commitment Generated</div>
                        <div className="text-sm text-muted-foreground">Secret and nullifier created</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${depositStep >= 2 ? (depositStep >= 3 ? 'bg-green-500 text-white' : 'bg-primary text-white') : 'bg-muted'}`}>
                        {depositStep >= 3 ? <CheckCircle2 className="h-5 w-5" /> : depositStep === 2 ? <Loader2 className="h-5 w-5 animate-spin" /> : "2"}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">Creating Transaction</div>
                        <div className="text-sm text-muted-foreground">Building SOL transfer to pool</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${depositStep >= 3 ? (depositStep >= 4 ? 'bg-green-500 text-white' : 'bg-primary text-white') : 'bg-muted'}`}>
                        {depositStep >= 4 ? <CheckCircle2 className="h-5 w-5" /> : depositStep === 3 ? <Loader2 className="h-5 w-5 animate-spin" /> : "3"}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">Sending SOL to Pool</div>
                        <div className="text-sm text-muted-foreground">
                          {depositStep === 3 ? "Confirm in your wallet..." : `Transfer ${selectedAmount} SOL`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${depositStep >= 4 ? 'bg-green-500 text-white' : 'bg-muted'}`}>
                        {depositStep >= 4 ? <CheckCircle2 className="h-5 w-5" /> : "4"}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">Save Secret Note</div>
                        <div className="text-sm text-muted-foreground">Download and keep safe</div>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-muted/50">
                      <div className="flex items-center justify-between mb-2">
                        <Label className="text-sm">Commitment Hash</Label>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => copyToClipboard(depositNote.commitment)}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                      <code className="text-xs break-all font-mono" data-testid="text-commitment-hash">
                        {depositNote.commitment.slice(0, 32)}...
                      </code>
                    </div>

                    {depositStep < 4 && (
                      <Button 
                        className="w-full" 
                        onClick={handleDeposit}
                        disabled={isProcessing || depositMutation.isPending || !connected || !publicKey}
                        data-testid="button-confirm-deposit"
                      >
                        {isProcessing ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            {depositStep === 2 ? "Building transaction..." : 
                             depositStep === 3 ? "Confirm in wallet..." : "Processing..."}
                          </>
                        ) : !connected || !publicKey ? (
                          <>
                            <Wallet className="h-4 w-4 mr-2" />
                            Connect Wallet to Deposit
                          </>
                        ) : (
                          <>
                            <Lock className="h-4 w-4 mr-2" />
                            Send {selectedAmount} SOL to Pool
                          </>
                        )}
                      </Button>
                    )}

                    {depositTxSignature && depositStep >= 3 && (
                      <div className="p-3 rounded-lg bg-muted/50">
                        <div className="flex items-center justify-between mb-1">
                          <Label className="text-sm">Transaction Signature</Label>
                          <a 
                            href={`https://solscan.io/tx/${depositTxSignature}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline flex items-center gap-1 text-xs"
                          >
                            View on Solscan <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        <code className="text-xs break-all font-mono text-muted-foreground">
                          {depositTxSignature}
                        </code>
                      </div>
                    )}

                    {depositStep >= 4 && encodedNote && (
                      <div className="space-y-3">
                        <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                          <div className="flex items-center gap-2 text-green-500 mb-2">
                            <CheckCircle2 className="h-5 w-5" />
                            <span className="font-medium">Deposit Complete!</span>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Your funds are now in the mixing pool. Save your secret note below to withdraw later.
                          </p>
                        </div>

                        <div className="p-3 rounded-lg bg-muted/50">
                          <div className="flex items-center justify-between mb-2">
                            <Label className="text-sm flex items-center gap-2">
                              <Key className="h-4 w-4" />
                              Your Secret Note
                            </Label>
                            <div className="flex gap-1">
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => setShowNote(!showNote)}
                              >
                                {showNote ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => copyToClipboard(encodedNote)}
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          <div className="relative">
                            <Textarea 
                              readOnly
                              value={showNote ? encodedNote : "••••••••••••••••••••••••••••••••"}
                              className="font-mono text-xs min-h-[80px] resize-none"
                              data-testid="textarea-secret-note"
                            />
                          </div>
                        </div>

                        <Button 
                          className="w-full" 
                          variant="default"
                          onClick={downloadNote}
                          data-testid="button-download-note"
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Download Secret Note
                        </Button>

                        <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                          <div className="flex items-start gap-2">
                            <AlertCircle className="h-5 w-5 text-yellow-500 mt-0.5" />
                            <div className="text-sm">
                              <span className="font-medium text-yellow-500">Important:</span>
                              <span className="text-muted-foreground ml-1">
                                This note is your only way to withdraw. If you lose it, your funds are lost forever.
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="withdraw" className="space-y-4 mt-4">
              {withdrawStep === 0 && (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-muted/30 border border-dashed">
                    <h4 className="font-medium mb-2 flex items-center gap-2">
                      <Unlock className="h-4 w-4" />
                      How Withdrawal Works
                    </h4>
                    <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                      <li>Enter your secret note from deposit</li>
                      <li>Provide a new recipient address</li>
                      <li>Generate ZK proof (proves ownership without revealing identity)</li>
                      <li>Receive funds to new address privately</li>
                    </ol>
                  </div>

                  <div className="space-y-2">
                    <Label>Secret Note</Label>
                    <Textarea 
                      placeholder="Paste your zkpay:... secret note here"
                      value={withdrawNote}
                      onChange={(e) => setWithdrawNote(e.target.value)}
                      className="font-mono text-sm min-h-[80px]"
                      data-testid="textarea-withdraw-note"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Recipient Address (New Wallet)</Label>
                    <Input 
                      placeholder="Enter Solana address for private withdrawal"
                      value={recipientAddress}
                      onChange={(e) => setRecipientAddress(e.target.value)}
                      className="font-mono"
                      data-testid="input-recipient-address"
                    />
                    <p className="text-xs text-muted-foreground">
                      Use a fresh address for maximum privacy
                    </p>
                  </div>

                  <Button 
                    className="w-full" 
                    onClick={handleWithdraw}
                    disabled={!withdrawNote || !recipientAddress}
                    data-testid="button-generate-proof-withdraw"
                  >
                    <Key className="h-4 w-4 mr-2" />
                    Generate ZK Proof & Withdraw
                  </Button>
                </div>
              )}

              {withdrawStep > 0 && withdrawStep < 4 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium">Withdrawal Progress</h4>
                    <Button variant="ghost" size="sm" onClick={resetWithdraw} disabled={isProcessing}>
                      <RefreshCw className="h-4 w-4 mr-1" />
                      Reset
                    </Button>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${withdrawStep >= 1 ? 'bg-green-500 text-white' : 'bg-muted'}`}>
                        {withdrawStep > 1 ? <CheckCircle2 className="h-5 w-5" /> : withdrawStep === 1 ? <Loader2 className="h-5 w-5 animate-spin" /> : "1"}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">Decode Note</div>
                        <div className="text-sm text-muted-foreground">Extract secret and nullifier</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${withdrawStep >= 2 ? (withdrawStep > 2 ? 'bg-green-500 text-white' : 'bg-primary text-white') : 'bg-muted'}`}>
                        {withdrawStep > 2 ? <CheckCircle2 className="h-5 w-5" /> : withdrawStep === 2 ? <Loader2 className="h-5 w-5 animate-spin" /> : "2"}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">Compute Nullifier</div>
                        <div className="text-sm text-muted-foreground">Derive unique spending key</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${withdrawStep >= 3 ? (withdrawStep > 3 ? 'bg-green-500 text-white' : 'bg-primary text-white') : 'bg-muted'}`}>
                        {withdrawStep > 3 ? <CheckCircle2 className="h-5 w-5" /> : withdrawStep === 3 ? <Loader2 className="h-5 w-5 animate-spin" /> : "3"}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">Generate ZK Proof</div>
                        <div className="text-sm text-muted-foreground">Prove ownership without revealing identity</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${withdrawStep >= 4 ? 'bg-green-500 text-white' : 'bg-muted'}`}>
                        {withdrawStep >= 4 ? <CheckCircle2 className="h-5 w-5" /> : "4"}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">Verify & Release</div>
                        <div className="text-sm text-muted-foreground">Send to recipient address</div>
                      </div>
                    </div>
                  </div>

                  <div className="text-center text-sm text-muted-foreground">
                    {withdrawStep === 1 && "Decoding your secret note..."}
                    {withdrawStep === 2 && "Computing nullifier from secret..."}
                    {withdrawStep === 3 && "Generating zero-knowledge proof..."}
                  </div>
                </div>
              )}

              {withdrawStep >= 4 && (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                    <div className="flex items-center gap-2 text-green-500 mb-2">
                      <CheckCircle2 className="h-5 w-5" />
                      <span className="font-medium">Withdrawal Successful!</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Your funds have been privately withdrawn. The on-chain link between your deposit and withdrawal is broken.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-muted/50">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Recipient</span>
                      <code className="text-xs font-mono">{recipientAddress.slice(0, 8)}...{recipientAddress.slice(-8)}</code>
                    </div>
                  </div>

                  <Button 
                    className="w-full" 
                    variant="outline"
                    onClick={resetWithdraw}
                    data-testid="button-new-withdrawal"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    New Withdrawal
                  </Button>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Hash className="h-5 w-5" />
            Current Merkle Root
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <code className="text-xs font-mono flex-1 bg-muted p-2 rounded overflow-x-auto" data-testid="text-merkle-root">
              {merkleRoot?.root || "0".repeat(64)}
            </code>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => copyToClipboard(merkleRoot?.root || "")}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            The Merkle root represents all deposits in the pool. It's used to verify withdrawals without revealing which deposit you made.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
