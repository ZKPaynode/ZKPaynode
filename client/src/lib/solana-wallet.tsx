import { useMemo, createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider, useWallet, useConnection } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { Connection, clusterApiUrl, LAMPORTS_PER_SOL, PublicKey, type Transaction, type VersionedTransaction } from "@solana/web3.js";
import type { WalletError, WalletName } from "@solana/wallet-adapter-base";
import "@solana/wallet-adapter-react-ui/styles.css";

type SolanaCluster = "devnet" | "mainnet-beta" | "testnet";

interface SolanaWalletContextType {
  publicKey: PublicKey | null;
  connected: boolean;
  connecting: boolean;
  disconnecting: boolean;
  balance: number | null;
  balanceLoading: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  cluster: SolanaCluster;
  walletName: string | null;
  error: string | null;
  refreshBalance: () => Promise<void>;
  signTransaction: (<T extends Transaction | VersionedTransaction>(transaction: T) => Promise<T>) | undefined;
  sendTransaction: ReturnType<typeof useWallet>['sendTransaction'];
}

const SolanaWalletContext = createContext<SolanaWalletContextType | null>(null);

export function useSolanaWallet() {
  const context = useContext(SolanaWalletContext);
  if (!context) {
    throw new Error("useSolanaWallet must be used within SolanaWalletProvider");
  }
  return context;
}

function SolanaWalletInner({ children }: { children: ReactNode }) {
  const { connection } = useConnection();
  const { 
    publicKey, 
    connected, 
    connecting, 
    disconnecting, 
    connect, 
    disconnect, 
    wallet,
    wallets,
    select,
    signTransaction,
    sendTransaction,
  } = useWallet();
  
  const [balance, setBalance] = useState<number | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshBalance = async () => {
    if (!publicKey) {
      setBalance(null);
      return;
    }

    setBalanceLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/solana/balance/${publicKey.toBase58()}`);
      if (response.ok) {
        const data = await response.json();
        setBalance(data.balance / LAMPORTS_PER_SOL);
      } else {
        const lamports = await connection.getBalance(publicKey);
        setBalance(lamports / LAMPORTS_PER_SOL);
      }
    } catch (err) {
      console.error("Failed to fetch balance:", err);
      setError("Failed to fetch balance");
      setBalance(null);
    } finally {
      setBalanceLoading(false);
    }
  };

  useEffect(() => {
    if (connected && publicKey) {
      refreshBalance();
    } else {
      setBalance(null);
    }
  }, [connected, publicKey]);

  useEffect(() => {
    if (!connected || !publicKey) return;

    let isMounted = true;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    intervalId = setInterval(async () => {
      if (isMounted && publicKey) {
        try {
          const response = await fetch(`/api/solana/balance/${publicKey.toBase58()}`);
          if (response.ok && isMounted) {
            const data = await response.json();
            setBalance(data.balance / LAMPORTS_PER_SOL);
          }
        } catch (err) {
          // Silently ignore polling errors
        }
      }
    }, 30000);

    return () => {
      isMounted = false;
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [connected, publicKey]);

  const handleConnect = async () => {
    setError(null);
    try {
      // Try to find Phantom wallet - check both standard and legacy adapters
      // Newer Phantom versions register as "Standard Wallet" automatically
      let phantomWallet = wallets.find(w => 
        w.adapter.name === "Phantom" || 
        w.adapter.name.toLowerCase().includes("phantom")
      );
      
      // If no specific Phantom adapter found, try to find any available wallet
      if (!phantomWallet && wallets.length > 0) {
        phantomWallet = wallets[0];
      }
      
      if (phantomWallet) {
        select(phantomWallet.adapter.name as WalletName);
        // Wait a bit longer for production environments
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      
      await connect();
    } catch (err) {
      const walletError = err as WalletError;
      console.error("Wallet connection error:", walletError.name, walletError.message);
      
      if (walletError.name === "WalletNotReadyError") {
        // Check if we're on a supported browser/environment
        const hasPhantom = typeof window !== 'undefined' && 
          (window as any).phantom?.solana || (window as any).solana;
        if (!hasPhantom) {
          setError("Phantom wallet not detected. Please install it from phantom.app and refresh the page.");
        } else {
          setError("Wallet not ready. Please unlock your Phantom wallet and try again.");
        }
      } else if (walletError.name === "WalletConnectionError") {
        setError("Failed to connect to wallet. Please refresh the page and try again.");
      } else if (walletError.name === "WalletNotSelectedError") {
        setError("Please select a wallet to connect");
      } else {
        setError(walletError.message || "Failed to connect wallet");
      }
      throw err;
    }
  };

  const handleDisconnect = async () => {
    setError(null);
    try {
      await disconnect();
      setBalance(null);
    } catch (err) {
      console.error("Failed to disconnect:", err);
    }
  };

  const value: SolanaWalletContextType = {
    publicKey,
    connected,
    connecting,
    disconnecting,
    balance,
    balanceLoading,
    connect: handleConnect,
    disconnect: handleDisconnect,
    cluster: "mainnet-beta",
    walletName: wallet?.adapter.name || null,
    error,
    refreshBalance,
    signTransaction,
    sendTransaction,
  };

  return (
    <SolanaWalletContext.Provider value={value}>
      {children}
    </SolanaWalletContext.Provider>
  );
}

interface SolanaWalletProviderProps {
  children: ReactNode;
  cluster?: SolanaCluster;
}

export function SolanaWalletProvider({ 
  children, 
  cluster = "mainnet-beta" 
}: SolanaWalletProviderProps) {
  const endpoint = useMemo(() => {
    const customRpc = import.meta.env.VITE_SOLANA_RPC_URL;
    if (customRpc) return customRpc;
    return "https://rpc.ankr.com/solana";
  }, [cluster]);

  const connectionConfig = useMemo(() => ({
    commitment: "confirmed" as const,
    confirmTransactionInitialTimeout: 60000,
  }), []);

  // Empty array - modern wallets like Phantom auto-register as Standard Wallets
  // This avoids the "Phantom was registered as a Standard Wallet" warning
  const wallets = useMemo(() => [], []);

  const onError = useCallback((error: WalletError) => {
    // Don't log WalletNotReadyError as it's expected when wallet isn't installed
    if (error.name !== "WalletNotReadyError") {
      console.warn("Wallet error:", error.message);
    }
  }, []);

  return (
    <ConnectionProvider endpoint={endpoint} config={connectionConfig}>
      <WalletProvider wallets={wallets} autoConnect={false} onError={onError}>
        <WalletModalProvider>
          <SolanaWalletInner>
            {children}
          </SolanaWalletInner>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

export { useConnection } from "@solana/wallet-adapter-react";
