import { useState } from "react";
import { Copy, Check, Lock, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { truncateAddress } from "@/lib/crypto-utils";

interface EncryptedHashProps {
  hash: string;
  label?: string;
  truncate?: boolean;
  showToggle?: boolean;
  className?: string;
}

export function EncryptedHash({
  hash,
  label,
  truncate = true,
  showToggle = false,
  className = "",
}: EncryptedHashProps) {
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const displayHash = truncate && !revealed ? truncateAddress(hash, 10, 8) : hash;
  const blurredHash = "•".repeat(Math.min(hash.length, 20));

  const handleCopy = async () => {
    await navigator.clipboard.writeText(hash);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {label && (
        <span className="text-xs text-muted-foreground flex items-center gap-1">
          <Lock className="h-3 w-3" />
          {label}
        </span>
      )}
      <div className="flex items-center gap-1.5 bg-muted/50 rounded-md px-2 py-1">
        <code
          className="text-xs font-mono text-foreground/80"
          data-testid="text-encrypted-hash"
        >
          {showToggle && !revealed ? blurredHash : displayHash}
        </code>
        {showToggle && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5"
                onClick={() => setRevealed(!revealed)}
                data-testid="button-toggle-hash-visibility"
              >
                {revealed ? (
                  <EyeOff className="h-3 w-3" />
                ) : (
                  <Eye className="h-3 w-3" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {revealed ? "Hide" : "Reveal"}
            </TooltipContent>
          </Tooltip>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5"
              onClick={handleCopy}
              data-testid="button-copy-hash"
            >
              {copied ? (
                <Check className="h-3 w-3 text-green-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {copied ? "Copied!" : "Copy"}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
