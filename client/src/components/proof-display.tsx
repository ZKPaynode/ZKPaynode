import { useState, useEffect } from "react";
import { CheckCircle, Shield, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { generateProofData, truncateAddress } from "@/lib/crypto-utils";
import type { ProofType } from "@shared/schema";

interface ProofDisplayProps {
  transactionId: string;
  proofType: ProofType;
  commitmentHash: string;
  nullifier: string;
  verified: boolean;
  onClose?: () => void;
}

export function ProofDisplay({
  transactionId,
  proofType,
  commitmentHash,
  nullifier,
  verified,
  onClose,
}: ProofDisplayProps) {
  const [showTechnical, setShowTechnical] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [proofData] = useState(() => generateProofData());
  const [verificationAnimation, setVerificationAnimation] = useState(false);

  useEffect(() => {
    if (verified) {
      setVerificationAnimation(true);
      const timer = setTimeout(() => setVerificationAnimation(false), 1000);
      return () => clearTimeout(timer);
    }
  }, [verified]);

  const handleCopy = async (value: string, field: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const CopyButton = ({ value, field }: { value: string; field: string }) => (
    <Button
      variant="ghost"
      size="icon"
      className="h-6 w-6"
      onClick={() => handleCopy(value, field)}
      data-testid={`button-copy-${field}`}
    >
      {copiedField === field ? (
        <Check className="h-3 w-3 text-green-500" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
    </Button>
  );

  return (
    <Card className="max-w-2xl mx-auto" data-testid="card-proof-display">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div
              className={`rounded-full p-2 transition-all duration-500 ${
                verified
                  ? "bg-green-500/10"
                  : "bg-amber-500/10"
              } ${verificationAnimation ? "scale-110" : ""}`}
            >
              {verified ? (
                <CheckCircle className="h-5 w-5 text-green-500" />
              ) : (
                <Shield className="h-5 w-5 text-amber-500" />
              )}
            </div>
            <div>
              <CardTitle className="text-lg">
                {verified ? "Proof Verified" : "Proof Pending Verification"}
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                Transaction {truncateAddress(transactionId)}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="font-mono">
            {proofType}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Commitment Hash</p>
            <div className="flex items-center gap-2 bg-muted/50 rounded-md px-3 py-2">
              <code className="text-xs font-mono flex-1 break-all">
                {truncateAddress(commitmentHash, 16, 12)}
              </code>
              <CopyButton value={commitmentHash} field="commitment" />
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Nullifier</p>
            <div className="flex items-center gap-2 bg-muted/50 rounded-md px-3 py-2">
              <code className="text-xs font-mono flex-1 break-all">
                {truncateAddress(nullifier, 16, 12)}
              </code>
              <CopyButton value={nullifier} field="nullifier" />
            </div>
          </div>
        </div>

        <div className="bg-muted/30 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium">Verification Status</span>
            <Badge
              variant={verified ? "default" : "secondary"}
              className={verified ? "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20" : ""}
            >
              {verified ? "Valid Proof" : "Awaiting Verification"}
            </Badge>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-2xl font-semibold text-primary">
                {verified ? "1" : "0"}
              </p>
              <p className="text-xs text-muted-foreground">Validators</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">
                {verified ? "2.4s" : "—"}
              </p>
              <p className="text-xs text-muted-foreground">Proof Time</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">
                {proofType === "zk-SNARK" ? "254" : "512"}
              </p>
              <p className="text-xs text-muted-foreground">Curve Bits</p>
            </div>
          </div>
        </div>

        <Collapsible open={showTechnical} onOpenChange={setShowTechnical}>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              className="w-full justify-between"
              data-testid="button-toggle-technical-details"
            >
              <span className="text-sm">Technical Details</span>
              {showTechnical ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-3 pt-3">
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Protocol</p>
              <Badge variant="outline" className="font-mono">
                {proofData.protocol}
              </Badge>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Curve</p>
              <Badge variant="outline" className="font-mono">
                {proofData.curve}
              </Badge>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">pi_a</p>
              <div className="bg-muted/50 rounded-md p-2 overflow-x-auto">
                <code className="text-xs font-mono whitespace-nowrap">
                  [{proofData.pi_a.map((v) => truncateAddress(v, 8, 6)).join(", ")}]
                </code>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">pi_c</p>
              <div className="bg-muted/50 rounded-md p-2 overflow-x-auto">
                <code className="text-xs font-mono whitespace-nowrap">
                  [{proofData.pi_c.map((v) => truncateAddress(v, 8, 6)).join(", ")}]
                </code>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {onClose && (
          <div className="flex justify-end pt-2">
            <Button variant="outline" onClick={onClose} data-testid="button-close-proof">
              Close
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
