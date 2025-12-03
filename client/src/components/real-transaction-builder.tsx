import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Loader2, CheckCircle, Shield, Send, AlertCircle, ExternalLink, Wallet } from "lucide-react";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { NetworkBadge } from "./network-badge";
import { useSolanaWallet, useConnection } from "@/lib/solana-wallet";
import { 
  createTransferTransaction,
  sendAndConfirmTransaction,
  validateSolanaAddress, 
  getSolanaExplorerUrl,
  type TransactionResult 
} from "@/lib/solana-transaction";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";

const realTransactionSchema = z.object({
  recipient: z.string().min(32, "Enter a valid Solana address").max(44),
  amount: z.string().min(1, "Enter an amount").refine(
    (val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0,
    "Amount must be greater than 0"
  ),
});

type RealTransactionFormData = z.infer<typeof realTransactionSchema>;

type Step = "connect" | "details" | "confirm" | "sending" | "complete";

export function RealTransactionBuilder() {
  const { toast } = useToast();
  const { connection } = useConnection();
  const { 
    publicKey, 
    connected, 
    connecting, 
    balance, 
    balanceLoading,
    connect,
    walletName,
    signTransaction,
    refreshBalance,
  } = useSolanaWallet();

  const [step, setStep] = useState<Step>(connected ? "details" : "connect");
  const [isSending, setIsSending] = useState(false);
  const [txResult, setTxResult] = useState<TransactionResult | null>(null);
  const [addressError, setAddressError] = useState<string | null>(null);

  useEffect(() => {
    if (connected && step === "connect") {
      setStep("details");
    } else if (!connected && step !== "connect") {
      setStep("connect");
    }
  }, [connected, step]);

  const form = useForm<RealTransactionFormData>({
    resolver: zodResolver(realTransactionSchema),
    defaultValues: {
      recipient: "",
      amount: "",
    },
  });

  const watchedAmount = form.watch("amount");
  const amountNumber = parseFloat(watchedAmount) || 0;
  const estimatedFee = 0.000005;
  const totalCost = amountNumber + estimatedFee;
  const hasEnoughBalance = balance === null || balance >= totalCost;
  const showInsufficientWarning = balance !== null && balance < totalCost;

  const handleConnect = async () => {
    try {
      await connect();
      setStep("details");
    } catch (error) {
      toast({
        title: "Connection Failed",
        description: "Could not connect to Phantom wallet",
        variant: "destructive",
      });
    }
  };

  const handleValidateAndContinue = async () => {
    const isValid = await form.trigger();
    if (!isValid) return;

    const recipient = form.getValues("recipient");
    if (!validateSolanaAddress(recipient)) {
      setAddressError("Invalid Solana address");
      return;
    }
    setAddressError(null);
    setStep("confirm");
  };

  const handleSendTransaction = async () => {
    if (!publicKey || !connection) {
      toast({
        title: "Wallet Not Connected",
        description: "Please connect your wallet first",
        variant: "destructive",
      });
      return;
    }

    if (!signTransaction) {
      toast({
        title: "Signing Not Available",
        description: "Your wallet does not support transaction signing",
        variant: "destructive",
      });
      return;
    }

    const values = form.getValues();
    const amount = parseFloat(values.amount);

    try {
      const currentBalance = await connection.getBalance(publicKey);
      const currentBalanceSol = currentBalance / LAMPORTS_PER_SOL;
      
      if (currentBalanceSol < amount + estimatedFee) {
        toast({
          title: "Insufficient Balance",
          description: `You need at least ${(amount + estimatedFee).toFixed(6)} SOL but have ${currentBalanceSol.toFixed(6)} SOL`,
          variant: "destructive",
        });
        return;
      }
    } catch (error) {
      console.warn("Balance check failed, proceeding with transaction:", error);
    }

    setStep("sending");
    setIsSending(true);

    try {
      const transaction = await createTransferTransaction(
        connection,
        publicKey,
        values.recipient,
        amount
      );

      let signedTransaction;
      try {
        signedTransaction = await signTransaction(transaction);
      } catch (signError) {
        toast({
          title: "Signing Cancelled",
          description: "Transaction was not signed",
          variant: "destructive",
        });
        setStep("confirm");
        setIsSending(false);
        return;
      }

      const result = await sendAndConfirmTransaction(connection, signedTransaction);

      setTxResult(result);

      if (result.status === "confirmed" || result.status === "finalized") {
        await apiRequest("POST", "/api/transactions", {
          recipient: values.recipient,
          amount: values.amount,
          network: "solana",
          proofType: "zk-SNARK",
          settlementTx: result.signature,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
        queryClient.invalidateQueries({ queryKey: ["/api/metrics"] });

        await refreshBalance();

        setStep("complete");
        toast({
          title: "Transaction Confirmed",
          description: `Sent ${values.amount} SOL successfully`,
        });
      } else {
        toast({
          title: "Transaction Failed",
          description: result.error || "Unknown error occurred",
          variant: "destructive",
        });
        setStep("confirm");
      }
    } catch (error) {
      console.error("Transaction error:", error);
      toast({
        title: "Transaction Failed",
        description: error instanceof Error ? error.message : "Failed to send transaction",
        variant: "destructive",
      });
      setStep("confirm");
    } finally {
      setIsSending(false);
    }
  };

  const resetForm = () => {
    form.reset();
    setTxResult(null);
    setStep("details");
    setAddressError(null);
  };

  const getProgress = () => {
    switch (step) {
      case "connect": return 0;
      case "details": return 25;
      case "confirm": return 50;
      case "sending": return 75;
      case "complete": return 100;
      default: return 0;
    }
  };

  return (
    <Card className="max-w-2xl mx-auto" data-testid="card-real-transaction-builder">
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-xl">Send Real SOL</CardTitle>
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
            Mainnet
          </Badge>
        </div>
        <div className="pt-4">
          <Progress value={getProgress()} className="h-1" />
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {step === "connect" && (
          <div className="text-center py-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
              <Wallet className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-medium mb-2">Connect Your Wallet</h3>
            <p className="text-sm text-muted-foreground mb-6">
              Connect your Phantom wallet to send real SOL transactions on Solana mainnet
            </p>
            <Button 
              onClick={handleConnect} 
              disabled={connecting}
              size="lg"
              data-testid="button-connect-wallet"
            >
              {connecting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Wallet className="mr-2 h-4 w-4" />
                  Connect Phantom
                </>
              )}
            </Button>
          </div>
        )}

        {step === "details" && (
          <Form {...form}>
            <form className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-sm font-medium">{walletName || "Phantom"}</span>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Balance</p>
                  <p className="font-mono font-medium" data-testid="text-wallet-balance">
                    {balanceLoading ? "..." : `${balance?.toFixed(4) || "0"} SOL`}
                  </p>
                </div>
              </div>

              <FormField
                control={form.control}
                name="recipient"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Recipient Address</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Send className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          {...field}
                          placeholder="Enter Solana address..."
                          className="pl-10 font-mono text-sm"
                          data-testid="input-real-recipient"
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                    {addressError && (
                      <p className="text-sm text-destructive">{addressError}</p>
                    )}
                  </FormItem>
                )}
              />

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
                        min="0.000001"
                        placeholder="0.00"
                        data-testid="input-real-amount"
                      />
                    </FormControl>
                    <FormDescription>
                      Network fee: ~{estimatedFee} SOL
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {amountNumber > 0 && (
                <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Amount</span>
                    <span className="font-mono">{amountNumber.toFixed(6)} SOL</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Network Fee</span>
                    <span className="font-mono">~{estimatedFee} SOL</span>
                  </div>
                  <div className="border-t pt-2 flex justify-between font-medium">
                    <span>Total</span>
                    <span className="font-mono">{totalCost.toFixed(6)} SOL</span>
                  </div>
                  {showInsufficientWarning && (
                    <p className="text-sm text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      Insufficient balance
                    </p>
                  )}
                </div>
              )}

              <Button
                type="button"
                className="w-full"
                onClick={handleValidateAndContinue}
                disabled={!hasEnoughBalance || amountNumber <= 0}
                data-testid="button-continue-to-confirm"
              >
                Continue
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>
          </Form>
        )}

        {step === "confirm" && (
          <div className="space-y-6">
            <div className="text-center py-4">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/10 mb-3">
                <Shield className="h-6 w-6 text-amber-500" />
              </div>
              <h3 className="text-lg font-medium">Confirm Transaction</h3>
              <p className="text-sm text-muted-foreground">
                Review and confirm your transaction details
              </p>
            </div>

            <div className="p-4 rounded-lg border space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">To</span>
                <span className="font-mono text-sm truncate max-w-[200px]" data-testid="text-confirm-recipient">
                  {form.getValues("recipient")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-mono font-medium" data-testid="text-confirm-amount">
                  {form.getValues("amount")} SOL
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Network</span>
                <NetworkBadge network="solana" />
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fee</span>
                <span className="font-mono text-sm">~{estimatedFee} SOL</span>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep("details")}
                className="flex-1"
                data-testid="button-back-to-details"
              >
                Back
              </Button>
              <Button
                type="button"
                onClick={handleSendTransaction}
                className="flex-1"
                data-testid="button-confirm-send"
              >
                <Send className="mr-2 h-4 w-4" />
                Send SOL
              </Button>
            </div>
          </div>
        )}

        {step === "sending" && (
          <div className="text-center py-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
            </div>
            <h3 className="text-lg font-medium mb-2">Sending Transaction...</h3>
            <p className="text-sm text-muted-foreground">
              Please confirm the transaction in your wallet
            </p>
          </div>
        )}

        {step === "complete" && txResult && (
          <div className="text-center py-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-500/10 mb-4">
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
            <h3 className="text-lg font-medium mb-2">Transaction Confirmed!</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Your SOL has been sent successfully
            </p>

            <div className="p-4 rounded-lg bg-muted/50 text-left space-y-2 mb-6">
              <div>
                <Label className="text-xs text-muted-foreground">Transaction Signature</Label>
                <p className="font-mono text-xs break-all" data-testid="text-tx-signature">
                  {txResult.signature}
                </p>
              </div>
              {txResult.slot && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Slot</span>
                  <span className="font-mono">{txResult.slot.toLocaleString()}</span>
                </div>
              )}
              {txResult.fee && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Fee Paid</span>
                  <span className="font-mono">{(txResult.fee / LAMPORTS_PER_SOL).toFixed(6)} SOL</span>
                </div>
              )}
            </div>

            <div className="flex gap-3 justify-center">
              <Button
                variant="outline"
                onClick={resetForm}
                data-testid="button-send-another"
              >
                Send Another
              </Button>
              <Button
                variant="outline"
                onClick={() => window.open(getSolanaExplorerUrl(txResult.signature), "_blank")}
                data-testid="button-view-explorer"
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                View on Explorer
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
