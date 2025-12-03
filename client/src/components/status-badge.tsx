import { Badge } from "@/components/ui/badge";
import { CheckCircle, Clock, Loader2, XCircle, Shield } from "lucide-react";
import type { TransactionStatus } from "@shared/schema";

const statusConfig: Record<TransactionStatus, { 
  label: string; 
  className: string; 
  icon: typeof CheckCircle;
}> = {
  pending: {
    label: "Pending",
    className: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    icon: Clock,
  },
  proving: {
    label: "Generating Proof",
    className: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    icon: Loader2,
  },
  verified: {
    label: "Verified",
    className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    icon: Shield,
  },
  settled: {
    label: "Settled",
    className: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
    icon: CheckCircle,
  },
  failed: {
    label: "Failed",
    className: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
    icon: XCircle,
  },
};

interface StatusBadgeProps {
  status: TransactionStatus;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <Badge
      variant="outline"
      className={`text-xs font-medium gap-1 ${config.className} ${className}`}
      data-testid={`badge-status-${status}`}
    >
      <Icon className={`h-3 w-3 ${status === "proving" ? "animate-spin" : ""}`} />
      {config.label}
    </Badge>
  );
}
