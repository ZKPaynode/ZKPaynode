import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SiSolana } from "react-icons/si";
import { Wallet, Loader2 } from "lucide-react";

interface WalletConnectModalProps {
  open: boolean;
  onClose: () => void;
  onConnectPhantom: () => void;
  onConnectMetaMask: () => void;
  isConnectingPhantom?: boolean;
}

export function WalletConnectModal({
  open,
  onClose,
  onConnectPhantom,
  onConnectMetaMask,
  isConnectingPhantom = false,
}: WalletConnectModalProps) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center">Connect Wallet</DialogTitle>
          <DialogDescription className="text-center text-sm">
            Choose a wallet to connect to zkPay Node
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-3 py-4">
          <Button
            variant="outline"
            className="w-full h-14 justify-start gap-4 px-4 hover:bg-purple-500/10 hover:border-purple-500/30 transition-all"
            onClick={onConnectPhantom}
            data-testid="button-connect-phantom"
            disabled={isConnectingPhantom}
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              {isConnectingPhantom ? (
                <Loader2 className="h-5 w-5 text-white animate-spin" />
              ) : (
                <SiSolana className="h-5 w-5 text-white" />
              )}
            </div>
            <div className="flex flex-col items-start">
              <span className="font-medium">
                {isConnectingPhantom ? "Connecting..." : "Phantom"}
              </span>
              <span className="text-xs text-muted-foreground">Solana Wallet</span>
            </div>
            <div className="ml-auto px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 text-xs font-medium">
              Recommended
            </div>
          </Button>

          <Button
            variant="outline"
            className="w-full h-14 justify-start gap-4 px-4 hover:bg-orange-500/10 hover:border-orange-500/30 transition-all"
            onClick={onConnectMetaMask}
            data-testid="button-connect-metamask"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center">
              <Wallet className="h-5 w-5 text-white" />
            </div>
            <div className="flex flex-col items-start">
              <span className="font-medium">MetaMask</span>
              <span className="text-xs text-muted-foreground">EVM Chains</span>
            </div>
          </Button>
        </div>

        <div className="text-center text-xs text-muted-foreground pt-2 border-t">
          By connecting, you agree to our Terms of Service
        </div>
      </DialogContent>
    </Dialog>
  );
}
