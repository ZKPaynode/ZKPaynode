import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Eye, EyeOff, Loader2, Plus, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { StealthAddressCard } from "./stealth-address-card";
import { NetworkBadge } from "./network-badge";
import {
  generateStealthAddress,
  deriveDerivationPath,
} from "@/lib/crypto-utils";
import {
  generateStealthAddressSchema,
  type GenerateStealthAddressRequest,
  type StealthAddress,
  networks,
} from "@shared/schema";

interface StealthGeneratorProps {
  onGenerate?: (addresses: StealthAddress[]) => void;
}

export function StealthGenerator({ onGenerate }: StealthGeneratorProps) {
  const [showSeed, setShowSeed] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedAddresses, setGeneratedAddresses] = useState<StealthAddress[]>([]);

  const form = useForm<GenerateStealthAddressRequest>({
    resolver: zodResolver(generateStealthAddressSchema),
    defaultValues: {
      seed: "",
      network: "ethereum",
      count: 3,
    },
  });

  const handleGenerate = async (data: GenerateStealthAddressRequest) => {
    setIsGenerating(true);

    await new Promise((resolve) => setTimeout(resolve, 1500));

    const addresses: StealthAddress[] = [];
    for (let i = 0; i < data.count; i++) {
      addresses.push({
        id: `stealth-${Date.now()}-${i}`,
        address: generateStealthAddress(data.seed, i),
        derivationPath: deriveDerivationPath(i),
        network: data.network,
        isUsed: false,
        createdAt: Date.now(),
      });
    }

    setGeneratedAddresses(addresses);
    setIsGenerating(false);
    onGenerate?.(addresses);
  };

  const handleShowQR = (address: string) => {
    console.log("Show QR for:", address);
  };

  return (
    <div className="space-y-6">
      <Card data-testid="card-stealth-generator">
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            Stealth Address Generator
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-4">
              <FormField
                control={form.control}
                name="seed"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Seed Phrase</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          {...field}
                          type={showSeed ? "text" : "password"}
                          placeholder="Enter your seed phrase..."
                          className="pr-10 font-mono"
                          data-testid="input-seed"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                          onClick={() => setShowSeed(!showSeed)}
                          data-testid="button-toggle-seed"
                        >
                          {showSeed ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </FormControl>
                    <FormDescription>
                      Your seed is used locally to derive stealth addresses. It never leaves your device.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="network"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Network</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-network">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {networks.map((net) => (
                            <SelectItem key={net} value={net}>
                              <div className="flex items-center gap-2">
                                <NetworkBadge network={net} />
                                <span className="capitalize">{net}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="count"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Number of Addresses: {field.value}</FormLabel>
                      <FormControl>
                        <Slider
                          min={1}
                          max={10}
                          step={1}
                          value={[field.value]}
                          onValueChange={(v) => field.onChange(v[0])}
                          className="mt-2"
                          data-testid="slider-count"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="bg-muted/50 rounded-lg p-4">
                <h4 className="text-sm font-medium mb-2">Derivation Path Preview</h4>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: Math.min(form.watch("count"), 5) }).map((_, i) => (
                    <code
                      key={i}
                      className="text-xs bg-muted px-2 py-1 rounded font-mono"
                    >
                      {deriveDerivationPath(i)}
                    </code>
                  ))}
                  {form.watch("count") > 5 && (
                    <span className="text-xs text-muted-foreground">
                      +{form.watch("count") - 5} more
                    </span>
                  )}
                </div>
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isGenerating}
                data-testid="button-generate-addresses"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" />
                    Generate Stealth Addresses
                  </>
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {generatedAddresses.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium">Generated Addresses</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => form.handleSubmit(handleGenerate)()}
              data-testid="button-regenerate"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Regenerate
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {generatedAddresses.map((address) => (
              <StealthAddressCard
                key={address.id}
                address={address}
                onShowQR={handleShowQR}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
