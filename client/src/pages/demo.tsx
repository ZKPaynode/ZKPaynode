import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Zap, ArrowRight, Shield, CheckCircle, Activity, Wallet } from "lucide-react";
import { TransactionBuilder } from "@/components/transaction-builder";
import { RealTransactionBuilder } from "@/components/real-transaction-builder";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { CreateTransactionRequest } from "@shared/schema";

export default function Demo() {
  const { toast } = useToast();
  const [submittedTx, setSubmittedTx] = useState<string | null>(null);

  const createTransaction = useMutation({
    mutationFn: async (data: CreateTransactionRequest) => {
      return apiRequest("POST", "/api/transactions", data);
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/metrics"] });
      setSubmittedTx(data?.id || "tx_demo");
      toast({
        title: "Transaction Submitted",
        description: "Your encrypted transaction is being processed",
      });
    },
    onError: () => {
      toast({
        title: "Transaction Failed",
        description: "Could not submit the encrypted transaction",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (data: CreateTransactionRequest) => {
    await createTransaction.mutateAsync(data);
  };

  return (
    <div className="space-y-8" data-testid="page-demo">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Badge variant="outline" className="text-primary border-primary/20 bg-primary/5">
            <Zap className="h-3 w-3 mr-1" />
            Interactive Demo
          </Badge>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">Demo Playground</h1>
        <p className="text-muted-foreground mt-1">
          Experience zkPay's privacy features with simulated transactions
        </p>
      </div>

      <Tabs defaultValue="real" className="space-y-6">
        <TabsList>
          <TabsTrigger value="real" data-testid="tab-real">
            <Wallet className="h-4 w-4 mr-2" />
            Real Transaction
          </TabsTrigger>
          <TabsTrigger value="demo" data-testid="tab-demo">
            <Shield className="h-4 w-4 mr-2" />
            Demo Mode
          </TabsTrigger>
          <TabsTrigger value="flow" data-testid="tab-flow">
            <Activity className="h-4 w-4 mr-2" />
            Privacy Flow
          </TabsTrigger>
        </TabsList>

        <TabsContent value="real" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <RealTransactionBuilder />
            </div>
            <div className="space-y-6">
              <Card className="border-emerald-500/20 bg-emerald-500/5">
                <CardContent className="pt-4">
                  <div className="flex gap-3">
                    <Wallet className="h-5 w-5 text-emerald-500 flex-shrink-0" />
                    <div>
                      <h3 className="font-medium text-sm">Real Mainnet Transaction</h3>
                      <p className="text-sm text-muted-foreground">
                        This sends actual SOL from your connected Phantom wallet on Solana mainnet. 
                        Make sure you have sufficient balance.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">How It Works</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Step
                    number={1}
                    title="Connect Wallet"
                    description="Link your Phantom wallet to the app"
                    isComplete={false}
                  />
                  <Step
                    number={2}
                    title="Enter Details"
                    description="Specify recipient and amount"
                    isComplete={false}
                  />
                  <Step
                    number={3}
                    title="Sign & Send"
                    description="Confirm transaction in your wallet"
                    isComplete={false}
                  />
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="demo" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <TransactionBuilder onSubmit={handleSubmit} />
            </div>
            <div className="space-y-6">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">What Happens?</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Step
                    number={1}
                    title="Enter Details"
                    description="Recipient and amount are encrypted locally"
                    isComplete={false}
                  />
                  <Step
                    number={2}
                    title="Generate Proof"
                    description="zk-SNARK/STARK proof created on your device"
                    isComplete={false}
                  />
                  <Step
                    number={3}
                    title="Submit"
                    description="Only the proof reaches the blockchain"
                    isComplete={false}
                  />
                </CardContent>
              </Card>

              <Card className="border-primary/20 bg-primary/5">
                <CardContent className="pt-4">
                  <div className="flex gap-3">
                    <Shield className="h-5 w-5 text-primary flex-shrink-0" />
                    <div>
                      <h3 className="font-medium text-sm">Privacy Guarantee</h3>
                      <p className="text-sm text-muted-foreground">
                        In this demo, your data stays in your browser. In production,
                        only cryptographic proofs are transmitted.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="flow" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Encrypted Transaction Flow</CardTitle>
              <p className="text-sm text-muted-foreground">
                How zkPay protects your transaction from end to end
              </p>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 py-8">
                  <FlowStep
                    icon={Shield}
                    title="Client"
                    description="Transaction encrypted locally"
                    items={["Recipient hidden", "Amount hidden", "Proof generated"]}
                  />
                  <Arrow />
                  <FlowStep
                    icon={Activity}
                    title="zkPay Node"
                    description="Blind routing layer"
                    items={["No data visible", "Only proofs processed", "Multi-chain relay"]}
                  />
                  <Arrow />
                  <FlowStep
                    icon={CheckCircle}
                    title="Blockchain"
                    description="Proof settlement"
                    items={["Commitment only", "No addresses", "Verified math"]}
                  />
                </div>
              </div>

              <div className="border-t pt-6 mt-6">
                <h4 className="font-medium mb-4">Data Visibility Comparison</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 font-medium">Layer</th>
                        <th className="text-center py-2 font-medium">Sender</th>
                        <th className="text-center py-2 font-medium">Recipient</th>
                        <th className="text-center py-2 font-medium">Amount</th>
                        <th className="text-center py-2 font-medium">Route</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b">
                        <td className="py-2 font-medium">Your Device</td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                            Visible
                          </Badge>
                        </td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                            Visible
                          </Badge>
                        </td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                            Visible
                          </Badge>
                        </td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                            Visible
                          </Badge>
                        </td>
                      </tr>
                      <tr className="border-b">
                        <td className="py-2 font-medium">zkPay Node</td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">
                            Hidden
                          </Badge>
                        </td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">
                            Hidden
                          </Badge>
                        </td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">
                            Hidden
                          </Badge>
                        </td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                            Partial
                          </Badge>
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 font-medium">Blockchain</td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">
                            Hidden
                          </Badge>
                        </td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">
                            Hidden
                          </Badge>
                        </td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">
                            Hidden
                          </Badge>
                        </td>
                        <td className="py-2 text-center">
                          <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">
                            Hidden
                          </Badge>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Step({
  number,
  title,
  description,
  isComplete,
}: {
  number: number;
  title: string;
  description: string;
  isComplete: boolean;
}) {
  return (
    <div className="flex gap-3">
      <div
        className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium ${
          isComplete
            ? "bg-green-500/10 text-green-600 dark:text-green-400"
            : "bg-muted text-muted-foreground"
        }`}
      >
        {isComplete ? <CheckCircle className="h-4 w-4" /> : number}
      </div>
      <div>
        <h4 className="font-medium text-sm">{title}</h4>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function FlowStep({
  icon: Icon,
  title,
  description,
  items,
}: {
  icon: typeof Shield;
  title: string;
  description: string;
  items: string[];
}) {
  return (
    <div className="flex-1 text-center md:text-left">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 mb-3">
        <Icon className="h-6 w-6 text-primary" />
      </div>
      <h3 className="font-medium">{title}</h3>
      <p className="text-sm text-muted-foreground mb-2">{description}</p>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="text-xs text-muted-foreground flex items-center justify-center md:justify-start gap-1">
            <CheckCircle className="h-3 w-3 text-green-500" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Arrow() {
  return (
    <div className="hidden md:flex items-center justify-center flex-shrink-0">
      <ArrowRight className="h-6 w-6 text-muted-foreground" />
    </div>
  );
}
