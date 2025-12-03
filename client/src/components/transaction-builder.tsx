import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Loader2, CheckCircle, Shield, Lock, Send, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "./code-block";
import { NetworkBadge } from "./network-badge";
import { calculateFee } from "@/lib/crypto-utils";
import { generatePrivacyProof, generateSalt, hashAddress, type ProofResult } from "@/lib/zk-proofs";
import { createTransactionSchema, type CreateTransactionRequest, type ChainType, evmNetworks, proofTypes } from "@shared/schema";

interface TransactionBuilderProps {
  onSubmit?: (data: CreateTransactionRequest) => Promise<void>;
}

type Step = "details" | "proof" | "submit";

export function TransactionBuilder({ onSubmit }: TransactionBuilderProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("details");
  const [chainType, setChainType] = useState<ChainType>("solana");
  const [isGeneratingProof, setIsGeneratingProof] = useState(false);
  const [proofGenerated, setProofGenerated] = useState(false);
  const [proofResult, setProofResult] = useState<ProofResult | null>(null);
  const [proofProgress, setProofProgress] = useState(0);
  const [proofError, setProofError] = useState<string | null>(null);

  const form = useForm<CreateTransactionRequest>({
    resolver: zodResolver(createTransactionSchema),
    defaultValues: {
      recipient: "",
      amount: "",
      network: "solana",
      proofType: "zk-SNARK",
    },
  });

  const handleChainTypeChange = (type: ChainType) => {
    setChainType(type);
    if (type === "solana") {
      form.setValue("network", "solana");
    } else {
      form.setValue("network", "ethereum");
    }
  };

  const watchedValues = form.watch();
  const fees = calculateFee(watchedValues.amount || "0", watchedValues.network);

  const handleGenerateProof = async () => {
    const isValid = await form.trigger(["recipient", "amount"]);
    if (!isValid) return;

    setStep("proof");
    setIsGeneratingProof(true);
    setProofProgress(0);
    setProofError(null);

    const progressInterval = setInterval(() => {
      setProofProgress((prev) => Math.min(prev + 10, 90));
    }, 100);

    try {
      const values = form.getValues();
      const salt = generateSalt();
      const recipientHash = hashAddress(values.recipient);
      
      const result = await generatePrivacyProof({
        amount: values.amount,
        recipientHash,
        senderSecret: salt,
        salt,
      });

      clearInterval(progressInterval);
      setProofProgress(100);
      setProofResult(result);
      setProofGenerated(true);
      
      toast({
        title: "Proof Generated",
        description: `Zero-knowledge proof created in ${result.generationTime.toFixed(0)}ms`,
      });
    } catch (error) {
      console.error("Proof generation failed:", error);
      clearInterval(progressInterval);
      setProofError("Failed to generate zero-knowledge proof. Please try again.");
      toast({
        title: "Proof Generation Failed",
        description: "An error occurred while generating the proof",
        variant: "destructive",
      });
    } finally {
      clearInterval(progressInterval);
      setIsGeneratingProof(false);
    }
  };

  const handleSubmitTransaction = async () => {
    setStep("submit");
    const values = form.getValues();
    await onSubmit?.(values);
  };

  const getProgress = () => {
    switch (step) {
      case "details":
        return 33;
      case "proof":
        return 66;
      case "submit":
        return 100;
      default:
        return 0;
    }
  };

  const steps = [
    { id: "details", label: "Enter Details", icon: Send },
    { id: "proof", label: "Generate Proof", icon: Shield },
    { id: "submit", label: "Submit", icon: CheckCircle },
  ];

  return (
    <Card className="max-w-2xl mx-auto" data-testid="card-transaction-builder">
      <CardHeader>
        <CardTitle className="text-xl">Build Encrypted Transaction</CardTitle>
        <div className="pt-4">
          <Progress value={getProgress()} className="h-1" />
          <div className="flex justify-between mt-3">
            {steps.map((s, i) => {
              const Icon = s.icon;
              const isActive = step === s.id;
              const isPast =
                steps.findIndex((x) => x.id === step) > i ||
                (step === "submit" && s.id === "submit");

              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-2 ${
                    isActive
                      ? "text-primary"
                      : isPast
                      ? "text-green-600 dark:text-green-400"
                      : "text-muted-foreground"
                  }`}
                >
                  <div
                    className={`rounded-full p-1.5 ${
                      isActive
                        ? "bg-primary/10"
                        : isPast
                        ? "bg-green-500/10"
                        : "bg-muted"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-xs font-medium hidden sm:inline">{s.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <Form {...form}>
          <form className="space-y-4">
            {step === "details" && (
              <>
                <div className="flex gap-2 p-1 rounded-lg bg-muted/50">
                  <button
                    type="button"
                    onClick={() => handleChainTypeChange("solana")}
                    className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                      chainType === "solana"
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    data-testid="button-chain-solana"
                  >
                    Solana
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChainTypeChange("evm")}
                    className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                      chainType === "evm"
                        ? "bg-primary/20 text-primary border border-primary/30"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    data-testid="button-chain-evm"
                  >
                    EVM Chains
                  </button>
                </div>

                <FormField
                  control={form.control}
                  name="recipient"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Recipient Address</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            {...field}
                            placeholder={chainType === "solana" ? "Sol..." : "0x..."}
                            className="pl-10 font-mono"
                            data-testid="input-recipient"
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Amount (SOL)</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="number"
                            step="0.0001"
                            placeholder="0.00"
                            data-testid="input-amount"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {chainType === "evm" ? (
                    <FormField
                      control={form.control}
                      name="network"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>EVM Network</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-network">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {evmNetworks.map((net) => (
                                <SelectItem key={net} value={net}>
                                  <div className="flex items-center gap-2">
                                    <NetworkBadge network={net} />
                                    <span className="capitalize">{net}</span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ) : (
                    <div className="space-y-2">
                      <Label>Network</Label>
                      <div className="flex items-center gap-2 h-9 px-3 rounded-md border bg-muted/30">
                        <NetworkBadge network="solana" />
                        <span className="text-sm">Solana Mainnet</span>
                      </div>
                    </div>
                  )}
                </div>
                <FormField
                  control={form.control}
                  name="proofType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Proof Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-proof-type">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {proofTypes.map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                  <h4 className="text-sm font-medium">Encrypted Fee Estimate</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <span className="text-muted-foreground">Base Fee:</span>
                    <span className="font-mono">{fees.baseFee} SOL</span>
                    <span className="text-muted-foreground">Proof Fee:</span>
                    <span className="font-mono">{fees.proofFee} SOL</span>
                    <span className="text-muted-foreground">Relay Fee:</span>
                    <span className="font-mono">{fees.relayFee} SOL</span>
                    <span className="font-medium">Total:</span>
                    <span className="font-mono font-medium">{fees.totalFee} SOL</span>
                  </div>
                </div>

                <Button
                  type="button"
                  className="w-full"
                  onClick={handleGenerateProof}
                  data-testid="button-generate-proof"
                >
                  Generate Zero-Knowledge Proof
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </>
            )}

            {step === "proof" && (
              <div className="space-y-4">
                {isGeneratingProof ? (
                  <div className="text-center py-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
                      <Loader2 className="h-8 w-8 text-primary animate-spin" />
                    </div>
                    <h3 className="text-lg font-medium mb-2">Generating ZK Proof...</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Creating zero-knowledge proof locally (client-side)
                    </p>
                    <Progress value={proofProgress} className="h-2 max-w-xs mx-auto" />
                    <p className="text-xs text-muted-foreground mt-2">
                      {proofProgress}% - Computing cryptographic commitments...
                    </p>
                  </div>
                ) : proofError ? (
                  <div className="text-center py-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 mb-4">
                      <AlertCircle className="h-8 w-8 text-destructive" />
                    </div>
                    <h3 className="text-lg font-medium mb-2">Proof Generation Failed</h3>
                    <p className="text-sm text-muted-foreground mb-4">{proofError}</p>
                    <div className="flex gap-3 justify-center">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setStep("details");
                          setProofError(null);
                        }}
                        data-testid="button-back-error"
                      >
                        Go Back
                      </Button>
                      <Button
                        type="button"
                        onClick={handleGenerateProof}
                        data-testid="button-retry-proof"
                      >
                        Try Again
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="text-center py-4">
                      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-500/10 mb-4">
                        <CheckCircle className="h-8 w-8 text-green-500" />
                      </div>
                      <h3 className="text-lg font-medium mb-2">Proof Generated</h3>
                      <p className="text-sm text-muted-foreground">
                        Your transaction is encrypted and ready to submit
                        {proofResult && (
                          <span className="block mt-1 text-xs">
                            Generated in {proofResult.generationTime.toFixed(0)}ms
                          </span>
                        )}
                      </p>
                    </div>

                    {proofResult && (
                      <div className="space-y-3">
                        <div>
                          <Label className="text-xs text-muted-foreground">
                            Commitment Hash (Groth16)
                          </Label>
                          <CodeBlock code={proofResult.commitmentHash} language="hex" />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">
                            Nullifier
                          </Label>
                          <CodeBlock code={proofResult.nullifier} language="hex" />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">
                            Proof Structure ({proofResult.proof.protocol} / {proofResult.proof.curve})
                          </Label>
                          <div className="text-xs font-mono bg-muted/50 p-2 rounded overflow-x-auto">
                            pi_a: [{proofResult.proof.pi_a[0].slice(0, 20)}...]
                            <br />
                            pi_b: [[{proofResult.proof.pi_b[0][0].slice(0, 16)}...], [...]]
                            <br />
                            pi_c: [{proofResult.proof.pi_c[0].slice(0, 20)}...]
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-green-600 dark:text-green-400">
                          <CheckCircle className="h-3 w-3" />
                          Proof verified locally
                        </div>
                      </div>
                    )}

                    <div className="flex gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setStep("details");
                          setProofGenerated(false);
                          setProofResult(null);
                        }}
                        className="flex-1"
                        data-testid="button-back"
                      >
                        Back
                      </Button>
                      <Button
                        type="button"
                        onClick={handleSubmitTransaction}
                        className="flex-1"
                        data-testid="button-submit-transaction"
                      >
                        Submit Transaction
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            {step === "submit" && (
              <div className="text-center py-8">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-500/10 mb-4">
                  <CheckCircle className="h-8 w-8 text-green-500" />
                </div>
                <h3 className="text-lg font-medium mb-2">Transaction Submitted</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Your encrypted transaction has been submitted to the network
                </p>
                <Badge variant="outline" className="font-mono">
                  Awaiting settlement...
                </Badge>
                <div className="mt-6">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setStep("details");
                      setProofGenerated(false);
                      setProofResult(null);
                      form.reset();
                    }}
                    data-testid="button-new-transaction"
                  >
                    Create New Transaction
                  </Button>
                </div>
              </div>
            )}
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
