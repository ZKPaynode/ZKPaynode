import { useState } from "react";
import { ChevronDown, ChevronUp, ArrowUpRight, Shield, Clock } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { NetworkBadge } from "./network-badge";
import { StatusBadge } from "./status-badge";
import { EncryptedHash } from "./encrypted-hash";
import { obfuscateAmount } from "@/lib/crypto-utils";
import type { Transaction } from "@shared/schema";

interface TransactionCardProps {
  transaction: Transaction;
  onViewProof?: (id: string) => void;
}

export function TransactionCard({ transaction, onViewProof }: TransactionCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showAmount, setShowAmount] = useState(false);

  const formatTimestamp = (ts: number) => {
    const date = new Date(ts);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <Card className="hover-elevate" data-testid={`card-transaction-${transaction.id}`}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <ArrowUpRight className="h-4 w-4 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">Private Transfer</span>
                  <StatusBadge status={transaction.status} />
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {formatTimestamp(transaction.timestamp)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <button
                  onClick={() => setShowAmount(!showAmount)}
                  className="font-mono text-lg font-medium cursor-pointer hover:text-primary transition-colors"
                  data-testid="button-toggle-amount"
                >
                  {showAmount ? transaction.amount : obfuscateAmount(transaction.amount)} SOL
                </button>
                <div className="flex items-center gap-2 justify-end mt-0.5">
                  <NetworkBadge network={transaction.network} />
                  <span className="text-xs text-muted-foreground">{transaction.proofType}</span>
                </div>
              </div>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="icon" data-testid="button-expand-transaction">
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              </CollapsibleTrigger>
            </div>
          </div>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="pt-0 pb-4">
            <div className="border-t pt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Encrypted Hash</p>
                  <EncryptedHash hash={transaction.encryptedHash} truncate />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Commitment Proof</p>
                  <EncryptedHash hash={transaction.commitmentProof} truncate showToggle />
                </div>
              </div>
              {transaction.gasEstimate && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Encrypted Gas Estimate</p>
                  <span className="text-sm font-mono">{transaction.gasEstimate} gwei</span>
                </div>
              )}
              {transaction.settlementTx && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Settlement Transaction</p>
                  <EncryptedHash hash={transaction.settlementTx} truncate />
                </div>
              )}
              <div className="flex justify-end pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onViewProof?.(transaction.id)}
                  data-testid="button-view-proof"
                >
                  <Shield className="h-4 w-4 mr-2" />
                  View Proof Details
                </Button>
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
