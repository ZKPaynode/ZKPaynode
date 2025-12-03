import { useState, useEffect } from "react";
import { Switch, Route, Link, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { WalletConnectModal } from "@/components/wallet-connect-modal";
import { SolanaWalletProvider, useSolanaWallet } from "@/lib/solana-wallet";
import { generateRandomHex } from "@/lib/crypto-utils";
import { useToast } from "@/hooks/use-toast";
import type { Network, ChainType } from "@shared/schema";
import { Shield, Wallet, Menu, X, Loader2 } from "lucide-react";
import { SiSolana } from "react-icons/si";
import logoImage from "@assets/Desain_tanpa_judul_(2)_1764698401228.png";

import Dashboard from "@/pages/dashboard";
import Transactions from "@/pages/transactions";
import Stealth from "@/pages/stealth";
import Docs from "@/pages/docs";
import Demo from "@/pages/demo";
import Mixer from "@/pages/mixer";
import NotFound from "@/pages/not-found";

type WalletType = "phantom" | "metamask";

interface WalletState {
  address: string;
  network: Network;
  balance: string;
  isConnected: boolean;
  chainType: ChainType;
  walletType: WalletType;
}

const navItems = [
  { label: "Dashboard", href: "/" },
  { label: "Mixer", href: "/mixer" },
  { label: "Transactions", href: "/transactions" },
  { label: "Stealth", href: "/stealth" },
  { label: "Playground", href: "/demo" },
  { label: "Docs", href: "/docs" },
];

function NavPill({ href, label, isActive }: { href: string; label: string; isActive: boolean }) {
  return (
    <Link href={href}>
      <button
        className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
          isActive
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:text-foreground hover:bg-accent"
        }`}
        data-testid={`nav-${label.toLowerCase()}`}
      >
        {label}
      </button>
    </Link>
  );
}

function TopNav({
  wallet,
  onConnect,
  onDisconnect,
  mobileMenuOpen,
  setMobileMenuOpen,
  isConnecting = false,
}: {
  wallet: WalletState | null;
  onConnect: () => void;
  onDisconnect: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  isConnecting?: boolean;
}) {
  const [location] = useLocation();

  const getWalletIcon = () => {
    if (!wallet) return null;
    if (wallet.walletType === "phantom") {
      return <SiSolana className="h-3 w-3 text-purple-400" />;
    }
    return <Wallet className="h-3 w-3 text-orange-400" />;
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/">
              <div className="flex items-center gap-3 cursor-pointer" data-testid="logo-link">
                <img src={logoImage} alt="zkPay" className="h-8 w-8 invert opacity-90" />
                <span className="font-semibold text-lg hidden sm:block">zkPay</span>
              </div>
            </Link>
            
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <NavPill
                  key={item.href}
                  href={item.href}
                  label={item.label}
                  isActive={location === item.href}
                />
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {wallet?.isConnected ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onDisconnect}
                className="hidden sm:flex gap-2"
                data-testid="button-wallet-connected"
              >
                {getWalletIcon()}
                <span className="font-mono text-xs">
                  {wallet.address.slice(0, 6)}...{wallet.address.slice(-4)}
                </span>
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={onConnect}
                className="hidden sm:flex gap-2"
                data-testid="button-connect-wallet"
                disabled={isConnecting}
              >
                {isConnecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Wallet className="h-4 w-4" />
                )}
                {isConnecting ? "Connecting..." : "Connect"}
              </Button>
            )}
            
            <ThemeToggle />
            
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              data-testid="button-mobile-menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="md:hidden py-4 border-t border-border/50">
            <div className="flex flex-col gap-2">
              {navItems.map((item) => (
                <Link key={item.href} href={item.href}>
                  <button
                    className={`w-full text-left px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                      location === item.href
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    }`}
                    onClick={() => setMobileMenuOpen(false)}
                    data-testid={`nav-mobile-${item.label.toLowerCase()}`}
                  >
                    {item.label}
                  </button>
                </Link>
              ))}
              <div className="px-4 pt-2">
                {wallet?.isConnected ? (
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2"
                    onClick={onDisconnect}
                  >
                    {getWalletIcon()}
                    <span className="font-mono text-xs">
                      {wallet.address.slice(0, 6)}...{wallet.address.slice(-4)}
                    </span>
                    <div className="w-2 h-2 rounded-full bg-emerald-500 ml-auto" />
                  </Button>
                ) : (
                  <Button className="w-full gap-2" onClick={onConnect}>
                    <Wallet className="h-4 w-4" />
                    Connect Wallet
                  </Button>
                )}
              </div>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}

function HeroCanvas() {
  return (
    <div className="relative overflow-hidden border-b border-border/30">
      <div className="absolute inset-0 grid-pattern opacity-50" />
      <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent" />
      
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
          <div className="p-4 rounded-2xl bg-card/50 border border-border/50 glow-primary">
            <Shield className="h-10 w-10 text-primary" />
          </div>
          
          <div className="flex-1">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-2">
              Privacy-First Transaction Infrastructure
            </h1>
            <p className="text-muted-foreground max-w-2xl">
              Encrypted routing with zero-knowledge proofs. Support for Solana and EVM chains 
              with stealth addresses and cryptographic verification.
            </p>
          </div>

          <div className="flex gap-3">
            <div className="px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
              Solana
            </div>
            <div className="px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium">
              EVM
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/mixer" component={Mixer} />
      <Route path="/transactions" component={Transactions} />
      <Route path="/stealth" component={Stealth} />
      <Route path="/docs" component={Docs} />
      <Route path="/demo" component={Demo} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppLayout() {
  const { toast } = useToast();
  const solanaWallet = useSolanaWallet();
  const [evmWallet, setEvmWallet] = useState<WalletState | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);

  const wallet: WalletState | null = solanaWallet.connected && solanaWallet.publicKey
    ? {
        address: solanaWallet.publicKey.toBase58(),
        network: "solana" as Network,
        balance: solanaWallet.balance?.toFixed(4) || "0.0000",
        isConnected: true,
        chainType: "solana" as ChainType,
        walletType: "phantom" as WalletType,
      }
    : evmWallet;

  const handleOpenWalletModal = () => {
    setWalletModalOpen(true);
  };

  const handleConnectPhantom = async () => {
    setWalletModalOpen(false);
    try {
      await solanaWallet.connect();
      toast({
        title: "Wallet Connected",
        description: "Successfully connected to Phantom wallet",
      });
    } catch (error) {
      const errorMessage = solanaWallet.error || "Failed to connect to Phantom";
      toast({
        title: "Connection Failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleConnectMetaMask = () => {
    setEvmWallet({
      address: generateRandomHex(40),
      network: "ethereum",
      balance: (Math.random() * 10).toFixed(4),
      isConnected: true,
      chainType: "evm",
      walletType: "metamask",
    });
    setWalletModalOpen(false);
    toast({
      title: "MetaMask Connected",
      description: "Connected to MetaMask (Demo Mode)",
    });
  };

  const handleDisconnect = async () => {
    if (solanaWallet.connected) {
      await solanaWallet.disconnect();
      toast({
        title: "Wallet Disconnected",
        description: "Phantom wallet has been disconnected",
      });
    } else if (evmWallet) {
      setEvmWallet(null);
      toast({
        title: "Wallet Disconnected",
        description: "MetaMask has been disconnected",
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav
        wallet={wallet}
        onConnect={handleOpenWalletModal}
        onDisconnect={handleDisconnect}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        isConnecting={solanaWallet.connecting}
      />
      
      <HeroCanvas />
      
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-8">
        <Router />
      </main>

      <footer className="border-t border-border/30 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <img src={logoImage} alt="zkPay" className="h-5 w-5 invert opacity-60" />
              <span>zkPay Node</span>
            </div>
            <div className="flex items-center gap-6">
              <span>Solana {solanaWallet.connected ? "(Devnet)" : ""}</span>
              <span>zk-SNARKs / zk-STARKs</span>
            </div>
          </div>
        </div>
      </footer>

      <WalletConnectModal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        onConnectPhantom={handleConnectPhantom}
        onConnectMetaMask={handleConnectMetaMask}
        isConnectingPhantom={solanaWallet.connecting}
      />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <SolanaWalletProvider cluster="devnet">
            <AppLayout />
          </SolanaWalletProvider>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
