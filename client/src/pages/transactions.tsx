import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Filter, ArrowUpRight, Shield } from "lucide-react";
import { TransactionCard } from "@/components/transaction-card";
import { ProofDisplay } from "@/components/proof-display";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { generateCommitmentProof, generateNullifier } from "@/lib/crypto-utils";
import type { Transaction, TransactionStatus, Network } from "@shared/schema";

export default function Transactions() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<TransactionStatus | "all">("all");
  const [networkFilter, setNetworkFilter] = useState<Network | "all">("all");
  const [selectedProof, setSelectedProof] = useState<Transaction | null>(null);

  const { data: transactions, isLoading } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const filteredTransactions = transactions?.filter((tx) => {
    const matchesSearch =
      tx.encryptedHash.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || tx.status === statusFilter;
    const matchesNetwork = networkFilter === "all" || tx.network === networkFilter;
    return matchesSearch && matchesStatus && matchesNetwork;
  });

  const statusCounts = transactions?.reduce(
    (acc, tx) => {
      acc[tx.status] = (acc[tx.status] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div className="space-y-6" data-testid="page-transactions">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Transactions</h1>
        <p className="text-muted-foreground mt-1">
          View and manage your encrypted transaction history
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by hash or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-transactions"
          />
        </div>
        <div className="flex gap-2">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as TransactionStatus | "all")}>
            <SelectTrigger className="w-[140px]" data-testid="select-status-filter">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="proving">Proving</SelectItem>
              <SelectItem value="verified">Verified</SelectItem>
              <SelectItem value="settled">Settled</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
          <Select value={networkFilter} onValueChange={(v) => setNetworkFilter(v as Network | "all")}>
            <SelectTrigger className="w-[140px]" data-testid="select-network-filter">
              <SelectValue placeholder="Network" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Networks</SelectItem>
              <SelectItem value="ethereum">Ethereum</SelectItem>
              <SelectItem value="polygon">Polygon</SelectItem>
              <SelectItem value="arbitrum">Arbitrum</SelectItem>
              <SelectItem value="optimism">Optimism</SelectItem>
              <SelectItem value="base">Base</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {statusCounts && (
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className="cursor-pointer" onClick={() => setStatusFilter("all")}>
            All ({transactions?.length || 0})
          </Badge>
          {Object.entries(statusCounts).map(([status, count]) => (
            <Badge
              key={status}
              variant={statusFilter === status ? "default" : "outline"}
              className="cursor-pointer capitalize"
              onClick={() => setStatusFilter(status as TransactionStatus)}
            >
              {status} ({count})
            </Badge>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))
        ) : filteredTransactions && filteredTransactions.length > 0 ? (
          filteredTransactions.map((tx) => (
            <TransactionCard
              key={tx.id}
              transaction={tx}
              onViewProof={() => setSelectedProof(tx)}
            />
          ))
        ) : (
          <div className="text-center py-16">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-muted mb-4">
              <ArrowUpRight className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="text-sm font-medium mb-1">
              {searchQuery || statusFilter !== "all" || networkFilter !== "all"
                ? "No matching transactions"
                : "No transactions yet"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {searchQuery || statusFilter !== "all" || networkFilter !== "all"
                ? "Try adjusting your filters"
                : "Your encrypted transactions will appear here"}
            </p>
          </div>
        )}
      </div>

      <Dialog open={!!selectedProof} onOpenChange={() => setSelectedProof(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Proof Details
            </DialogTitle>
          </DialogHeader>
          {selectedProof && (
            <ProofDisplay
              transactionId={selectedProof.id}
              proofType={selectedProof.proofType}
              commitmentHash={generateCommitmentProof()}
              nullifier={generateNullifier()}
              verified={selectedProof.status === "verified" || selectedProof.status === "settled"}
              onClose={() => setSelectedProof(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
