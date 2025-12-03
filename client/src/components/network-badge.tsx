import { Badge } from "@/components/ui/badge";
import type { Network } from "@shared/schema";

const networkConfig: Record<Network, { label: string; className: string }> = {
  solana: {
    label: "SOL",
    className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
  ethereum: {
    label: "ETH",
    className: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  },
  polygon: {
    label: "MATIC",
    className: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  },
  arbitrum: {
    label: "ARB",
    className: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
  },
  optimism: {
    label: "OP",
    className: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  },
  base: {
    label: "BASE",
    className: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
  },
};

interface NetworkBadgeProps {
  network: Network;
  className?: string;
}

export function NetworkBadge({ network, className = "" }: NetworkBadgeProps) {
  const config = networkConfig[network] || {
    label: network.toUpperCase(),
    className: "bg-muted text-muted-foreground border-border",
  };

  return (
    <Badge
      variant="outline"
      className={`text-xs font-medium ${config.className} ${className}`}
      data-testid={`badge-network-${network}`}
    >
      {config.label}
    </Badge>
  );
}
