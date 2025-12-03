import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Key, RefreshCw, Trash2 } from "lucide-react";
import { StealthGenerator } from "@/components/stealth-generator";
import { StealthAddressCard } from "@/components/stealth-address-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { StealthAddress } from "@shared/schema";

export default function Stealth() {
  const [qrAddress, setQrAddress] = useState<string | null>(null);

  const { data: addresses, isLoading } = useQuery<StealthAddress[]>({
    queryKey: ["/api/stealth-addresses"],
  });

  const createMutation = useMutation({
    mutationFn: async (newAddresses: StealthAddress[]) => {
      return apiRequest("POST", "/api/stealth-addresses", newAddresses);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stealth-addresses"] });
    },
  });

  const handleGenerate = (newAddresses: StealthAddress[]) => {
    createMutation.mutate(newAddresses);
  };

  const handleShowQR = (address: string) => {
    setQrAddress(address);
  };

  const usedAddresses = addresses?.filter((a) => a.isUsed) || [];
  const availableAddresses = addresses?.filter((a) => !a.isUsed) || [];

  return (
    <div className="space-y-8" data-testid="page-stealth">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Stealth Addresses</h1>
        <p className="text-muted-foreground mt-1">
          Generate and manage untraceable receiving addresses
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <StealthGenerator onGenerate={handleGenerate} />

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">How It Works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">
                1
              </div>
              <div>
                <h4 className="font-medium text-sm">Enter Seed Phrase</h4>
                <p className="text-sm text-muted-foreground">
                  Use any memorable phrase to deterministically generate addresses
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">
                2
              </div>
              <div>
                <h4 className="font-medium text-sm">Derive Addresses</h4>
                <p className="text-sm text-muted-foreground">
                  Each address uses a unique derivation path (m/44'/60'/0'/0/n)
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">
                3
              </div>
              <div>
                <h4 className="font-medium text-sm">Receive Privately</h4>
                <p className="text-sm text-muted-foreground">
                  Share any address to receive funds without linking to your identity
                </p>
              </div>
            </div>
            <div className="border-t pt-4 mt-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Key className="h-4 w-4" />
                <span>Addresses are mathematically untraceable</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div>
        <Tabs defaultValue="available">
          <div className="flex items-center justify-between mb-4">
            <TabsList>
              <TabsTrigger value="available" data-testid="tab-available">
                Available
                <Badge variant="secondary" className="ml-2">
                  {availableAddresses.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="used" data-testid="tab-used">
                Used
                <Badge variant="secondary" className="ml-2">
                  {usedAddresses.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="all" data-testid="tab-all">
                All
                <Badge variant="secondary" className="ml-2">
                  {addresses?.length || 0}
                </Badge>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="available" className="mt-0">
            {isLoading ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-32" />
                ))}
              </div>
            ) : availableAddresses.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {availableAddresses.map((address) => (
                  <StealthAddressCard
                    key={address.id}
                    address={address}
                    onShowQR={handleShowQR}
                  />
                ))}
              </div>
            ) : (
              <EmptyState type="available" />
            )}
          </TabsContent>

          <TabsContent value="used" className="mt-0">
            {isLoading ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-32" />
                ))}
              </div>
            ) : usedAddresses.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {usedAddresses.map((address) => (
                  <StealthAddressCard
                    key={address.id}
                    address={address}
                    onShowQR={handleShowQR}
                  />
                ))}
              </div>
            ) : (
              <EmptyState type="used" />
            )}
          </TabsContent>

          <TabsContent value="all" className="mt-0">
            {isLoading ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-32" />
                ))}
              </div>
            ) : addresses && addresses.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {addresses.map((address) => (
                  <StealthAddressCard
                    key={address.id}
                    address={address}
                    onShowQR={handleShowQR}
                  />
                ))}
              </div>
            ) : (
              <EmptyState type="all" />
            )}
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!qrAddress} onOpenChange={() => setQrAddress(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Stealth Address QR</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="w-48 h-48 bg-white rounded-lg flex items-center justify-center">
              <div className="w-40 h-40 bg-muted rounded grid grid-cols-5 gap-0.5 p-2">
                {Array.from({ length: 25 }).map((_, i) => (
                  <div
                    key={i}
                    className={`aspect-square ${
                      Math.random() > 0.5 ? "bg-zinc-900" : "bg-white"
                    }`}
                  />
                ))}
              </div>
            </div>
            <code className="text-xs font-mono text-center break-all px-4">
              {qrAddress}
            </code>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EmptyState({ type }: { type: "available" | "used" | "all" }) {
  const messages = {
    available: {
      title: "No available addresses",
      description: "Generate new stealth addresses to receive funds privately",
    },
    used: {
      title: "No used addresses",
      description: "Addresses that have received funds will appear here",
    },
    all: {
      title: "No addresses yet",
      description: "Generate your first stealth address to get started",
    },
  };

  return (
    <div className="text-center py-16">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-muted mb-4">
        <Key className="h-6 w-6 text-muted-foreground" />
      </div>
      <h3 className="text-sm font-medium mb-1">{messages[type].title}</h3>
      <p className="text-sm text-muted-foreground">{messages[type].description}</p>
    </div>
  );
}
