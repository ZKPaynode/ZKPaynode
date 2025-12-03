import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Shield, Key, Network, Zap, Box } from "lucide-react";
import { MetricsCard } from "@/components/metrics-card";
import { TransactionCard } from "@/components/transaction-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import type { Transaction, Metrics } from "@shared/schema";

interface SolanaStats {
  slot: number;
  blockHeight: number;
  tps: number;
}

export default function Dashboard() {
  const { data: metrics, isLoading: metricsLoading } = useQuery<Metrics>({
    queryKey: ["/api/metrics"],
  });

  const { data: transactions, isLoading: transactionsLoading } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: solanaStats, isLoading: solanaLoading } = useQuery<SolanaStats>({
    queryKey: ["/api/blockchain/solana/stats"],
    refetchInterval: 10000,
  });

  const recentTransactions = transactions?.slice(0, 5) || [];

  return (
    <div className="space-y-8" data-testid="page-dashboard">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Monitor your privacy-preserving transactions and activity
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricsCard
          title="Total Transactions"
          value={metrics?.totalTransactions || 0}
          icon={ArrowUpRight}
          trend={{ value: 12, isPositive: true }}
          description="this month"
          isLoading={metricsLoading}
        />
        <MetricsCard
          title="Active Stealth Addresses"
          value={metrics?.activeStealthAddresses || 0}
          icon={Key}
          description="currently in use"
          isLoading={metricsLoading}
        />
        <MetricsCard
          title="Proofs Generated"
          value={metrics?.proofsGenerated || 0}
          icon={Shield}
          trend={{ value: 8, isPositive: true }}
          description="last 7 days"
          isLoading={metricsLoading}
        />
        <MetricsCard
          title="Networks Connected"
          value={metrics?.networksConnected || 0}
          icon={Network}
          description="multi-chain active"
          isLoading={metricsLoading}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <div>
              <CardTitle>Recent Transactions</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Your latest encrypted transfers
              </p>
            </div>
            <Link href="/transactions">
              <Button variant="outline" size="sm" data-testid="link-view-all-transactions">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {transactionsLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-24" />
              ))
            ) : recentTransactions.length > 0 ? (
              recentTransactions.map((tx) => (
                <TransactionCard key={tx.id} transaction={tx} />
              ))
            ) : (
              <div className="text-center py-12">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-muted mb-4">
                  <ArrowUpRight className="h-6 w-6 text-muted-foreground" />
                </div>
                <h3 className="text-sm font-medium mb-1">No transactions yet</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Start by creating your first encrypted transfer
                </p>
                <Link href="/demo">
                  <Button data-testid="button-create-first-transaction">
                    Create Transaction
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Privacy Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Total Volume</span>
                <span className="font-mono font-medium">{metrics?.totalVolume || "0.00"} SOL</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Avg Proof Time</span>
                <span className="font-mono">{metrics?.avgProofTime || "0.0s"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Privacy Score</span>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-24 bg-muted rounded-full overflow-hidden">
                    <div className="h-full w-[85%] bg-green-500 rounded-full" />
                  </div>
                  <span className="text-sm font-medium">85%</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Solana Network</CardTitle>
                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                  Mainnet
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {solanaLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Box className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Block Height</span>
                    </div>
                    <span className="font-mono text-sm" data-testid="text-block-height">
                      {solanaStats?.blockHeight?.toLocaleString() || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Zap className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Current TPS</span>
                    </div>
                    <span className="font-mono text-sm" data-testid="text-tps">
                      {solanaStats?.tps?.toLocaleString() || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Network className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Slot</span>
                    </div>
                    <span className="font-mono text-sm" data-testid="text-slot">
                      {solanaStats?.slot?.toLocaleString() || "—"}
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link href="/demo">
                <Button variant="outline" className="w-full justify-start" data-testid="button-new-transfer">
                  <ArrowUpRight className="mr-2 h-4 w-4" />
                  New Encrypted Transfer
                </Button>
              </Link>
              <Link href="/stealth">
                <Button variant="outline" className="w-full justify-start" data-testid="button-generate-address">
                  <Key className="mr-2 h-4 w-4" />
                  Generate Stealth Address
                </Button>
              </Link>
              <Link href="/docs">
                <Button variant="outline" className="w-full justify-start" data-testid="button-view-docs">
                  <Shield className="mr-2 h-4 w-4" />
                  View SDK Documentation
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
