import { useState } from "react";
import { Copy, Check, QrCode, ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { NetworkBadge } from "./network-badge";
import { truncateAddress } from "@/lib/crypto-utils";
import type { StealthAddress } from "@shared/schema";

interface StealthAddressCardProps {
  address: StealthAddress;
  onShowQR?: (address: string) => void;
}

export function StealthAddressCard({ address, onShowQR }: StealthAddressCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(address.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatDate = (ts: number) => {
    const date = new Date(ts);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <Card
      className={`hover-elevate ${address.isUsed ? "opacity-60" : ""}`}
      data-testid={`card-stealth-address-${address.id}`}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <NetworkBadge network={address.network} />
              {address.isUsed && (
                <Badge variant="secondary" className="text-xs">
                  Used
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 bg-muted/50 rounded-md px-3 py-2 mb-2">
              <code className="text-sm font-mono flex-1 truncate">
                {truncateAddress(address.address, 14, 10)}
              </code>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 flex-shrink-0"
                    onClick={handleCopy}
                    data-testid="button-copy-stealth-address"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-green-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{copied ? "Copied!" : "Copy address"}</TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="font-mono">{address.derivationPath}</span>
              <span>{formatDate(address.createdAt)}</span>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onShowQR?.(address.address)}
                  data-testid="button-show-qr"
                >
                  <QrCode className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Show QR Code</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  asChild
                  data-testid="button-view-explorer"
                >
                  <a
                    href={`https://etherscan.io/address/${address.address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>View on Explorer</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
