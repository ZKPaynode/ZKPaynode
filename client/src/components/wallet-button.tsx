import { useState } from "react";
import { Wallet, ChevronDown, LogOut, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NetworkBadge } from "./network-badge";
import { truncateAddress, formatBalance } from "@/lib/crypto-utils";
import type { Network } from "@shared/schema";

interface WalletState {
  address: string;
  network: Network;
  balance: string;
  isConnected: boolean;
}

interface WalletButtonProps {
  wallet: WalletState | null;
  onConnect: () => void;
  onDisconnect: () => void;
  onNetworkChange: (network: Network) => void;
}

export function WalletButton({
  wallet,
  onConnect,
  onDisconnect,
  onNetworkChange,
}: WalletButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (wallet?.address) {
      await navigator.clipboard.writeText(wallet.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!wallet?.isConnected) {
    return (
      <Button onClick={onConnect} data-testid="button-connect-wallet">
        <Wallet className="h-4 w-4 mr-2" />
        Connect Wallet
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="button-wallet-dropdown">
          <div className="flex items-center gap-2">
            <NetworkBadge network={wallet.network} />
            <span className="font-mono text-sm">
              {truncateAddress(wallet.address)}
            </span>
            <span className="text-muted-foreground text-sm">
              {formatBalance(wallet.balance)} SOL
            </span>
          </div>
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-2 py-1.5">
          <p className="text-xs text-muted-foreground">Connected Address</p>
          <div className="flex items-center gap-2 mt-1">
            <code className="text-xs font-mono flex-1">
              {truncateAddress(wallet.address, 12, 8)}
            </code>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={handleCopy}
              data-testid="button-copy-address"
            >
              {copied ? (
                <Check className="h-3 w-3 text-green-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </Button>
          </div>
        </div>
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5">
          <p className="text-xs text-muted-foreground mb-2">Switch Network</p>
          <div className="flex flex-wrap gap-1">
            {(["ethereum", "polygon", "arbitrum", "optimism", "base"] as Network[]).map((net) => (
              <Button
                key={net}
                variant={wallet.network === net ? "default" : "outline"}
                size="sm"
                className="text-xs h-7"
                onClick={() => onNetworkChange(net)}
                data-testid={`button-switch-network-${net}`}
              >
                {net.charAt(0).toUpperCase() + net.slice(1)}
              </Button>
            ))}
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={onDisconnect}
          className="text-destructive focus:text-destructive"
          data-testid="button-disconnect-wallet"
        >
          <LogOut className="h-4 w-4 mr-2" />
          Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
