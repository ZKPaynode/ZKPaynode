import { useState } from "react";
import { Book, Code, Layers, Shield, Key, Network, Zap, Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CodeBlock } from "@/components/code-block";
import { ApiEndpointCard } from "@/components/api-endpoint-card";
import type { ApiEndpoint } from "@shared/schema";

const sdkExamples = {
  install: `npm install @zkpay/sdk`,
  initialize: `import { ZkPayClient } from '@zkpay/sdk';

const client = new ZkPayClient({
  network: 'solana',
  nodeUrl: 'https://node.zkpay.io',
  apiKey: process.env.ZKPAY_API_KEY
});`,
  transfer: `// Create an encrypted transfer
const transfer = await client.createTransfer({
  recipient: 'So1ana...',
  amount: '10.5',
  proofType: 'zk-SNARK'
});

// Generate zero-knowledge proof locally
const proof = await transfer.generateProof();

// Submit the encrypted transaction
const tx = await transfer.submit();
console.log('Settlement hash:', tx.settlementHash);`,
  stealth: `// Generate stealth addresses
const generator = client.stealthAddresses({
  seed: 'your-secure-seed-phrase',
  network: 'solana'
});

// Derive multiple addresses
const addresses = await generator.derive(5);

for (const addr of addresses) {
  console.log(addr.address, addr.derivationPath);
}`,
  verify: `// Verify a proof
const verification = await client.verifyProof({
  transactionId: 'tx_abc123',
  proof: proofData
});

if (verification.valid) {
  console.log('Proof verified successfully');
  console.log('Public inputs:', verification.publicInputs);
}`,
  balance: `// Query shielded balance
const balance = await client.getShieldedBalance({
  address: 'So1ana...',
  network: 'solana'
});

console.log('Shielded:', balance.shielded);
console.log('Available:', balance.available);`,
};

const apiEndpoints: ApiEndpoint[] = [
  {
    method: "POST",
    path: "/api/transactions",
    description: "Create a new encrypted transaction with zero-knowledge proof",
    parameters: [
      { name: "recipient", type: "string", required: true, description: "Recipient address (can be stealth)" },
      { name: "amount", type: "string", required: true, description: "Transfer amount in SOL" },
      { name: "network", type: "string", required: true, description: "Target network (solana, ethereum, polygon, etc.)" },
      { name: "proofType", type: "string", required: false, description: "Proof type: zk-SNARK or zk-STARK" },
    ],
    response: `{
  "id": "tx_abc123",
  "encryptedHash": "0x...",
  "commitmentProof": "0x...",
  "status": "pending",
  "timestamp": 1699000000000
}`,
  },
  {
    method: "GET",
    path: "/api/transactions",
    description: "List all transactions for the authenticated user",
    parameters: [
      { name: "status", type: "string", required: false, description: "Filter by status" },
      { name: "network", type: "string", required: false, description: "Filter by network" },
      { name: "limit", type: "number", required: false, description: "Maximum results (default: 50)" },
    ],
    response: `[
  {
    "id": "tx_abc123",
    "encryptedHash": "0x...",
    "status": "settled",
    ...
  }
]`,
  },
  {
    method: "POST",
    path: "/api/stealth-addresses",
    description: "Generate new stealth addresses from a seed",
    parameters: [
      { name: "seed", type: "string", required: true, description: "Seed phrase for derivation" },
      { name: "network", type: "string", required: true, description: "Target network" },
      { name: "count", type: "number", required: false, description: "Number of addresses (1-10)" },
    ],
    response: `[
  {
    "id": "stealth_xyz",
    "address": "So1...",
    "derivationPath": "m/44'/501'/0'/0/0",
    "network": "solana"
  }
]`,
  },
  {
    method: "POST",
    path: "/api/proofs/verify",
    description: "Verify a zero-knowledge proof for a transaction",
    parameters: [
      { name: "transactionId", type: "string", required: true, description: "Transaction ID to verify" },
      { name: "proof", type: "object", required: true, description: "Proof data object" },
    ],
    response: `{
  "valid": true,
  "verifiedAt": 1699000000000,
  "publicInputs": ["0x...", "0x..."]
}`,
  },
  {
    method: "GET",
    path: "/api/fees/estimate",
    description: "Get encrypted fee estimation for a transfer",
    parameters: [
      { name: "amount", type: "string", required: true, description: "Transfer amount" },
      { name: "network", type: "string", required: true, description: "Target network" },
    ],
    response: `{
  "baseFee": "0.001000",
  "proofFee": "0.000500",
  "relayFee": "0.000150",
  "totalFee": "0.001650"
}`,
  },
];

const docSections = [
  { id: "overview", label: "Overview", icon: Book },
  { id: "quickstart", label: "Quick Start", icon: Zap },
  { id: "sdk", label: "SDK Guide", icon: Code },
  { id: "api", label: "API Reference", icon: Layers },
  { id: "security", label: "Security", icon: Shield },
];

export default function Docs() {
  const [activeSection, setActiveSection] = useState("overview");

  return (
    <div className="flex gap-6" data-testid="page-docs">
      <aside className="hidden lg:block w-56 flex-shrink-0">
        <div className="sticky top-6 space-y-1">
          <h3 className="font-medium mb-3 px-3">Documentation</h3>
          {docSections.map((section) => {
            const Icon = section.icon;
            return (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={`flex items-center gap-2 w-full px-3 py-2 text-sm rounded-md transition-colors ${
                  activeSection === section.id
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-muted"
                }`}
                data-testid={`nav-doc-${section.id}`}
              >
                <Icon className="h-4 w-4" />
                {section.label}
              </button>
            );
          })}
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <div className="lg:hidden mb-6">
          <Tabs value={activeSection} onValueChange={setActiveSection}>
            <TabsList className="w-full flex-wrap h-auto gap-1 p-1">
              {docSections.map((section) => (
                <TabsTrigger key={section.id} value={section.id} className="text-xs">
                  {section.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <ScrollArea className="h-[calc(100vh-12rem)]">
          <div className="max-w-3xl space-y-8 pb-12">
            {activeSection === "overview" && (
              <>
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight mb-2">zkPay Node Documentation</h1>
                  <p className="text-lg text-muted-foreground">
                    Privacy-first transaction infrastructure for blockchain applications
                  </p>
                </div>

                <div className="prose prose-zinc dark:prose-invert max-w-none">
                  <p>
                    zkPay Node provides a complete privacy layer for blockchain transactions using
                    zero-knowledge proofs. Our infrastructure ensures that transaction details remain
                    confidential while maintaining full verifiability.
                  </p>

                  <h2>Core Capabilities</h2>
                  <div className="grid gap-4 sm:grid-cols-2 not-prose mt-4">
                    {[
                      { icon: Lock, title: "Encrypted Routing", desc: "Transaction data is never exposed, even to validators" },
                      { icon: Shield, title: "ZK Settlement", desc: "Proofs verify correctness without revealing values" },
                      { icon: Key, title: "Stealth Addresses", desc: "Infinite untraceable receiving addresses" },
                      { icon: Network, title: "Multi-Chain", desc: "Unified privacy across all supported networks" },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <Card key={item.title} className="hover-elevate">
                          <CardContent className="pt-4">
                            <div className="flex items-start gap-3">
                              <div className="rounded-lg bg-primary/10 p-2">
                                <Icon className="h-4 w-4 text-primary" />
                              </div>
                              <div>
                                <h3 className="font-medium text-sm">{item.title}</h3>
                                <p className="text-sm text-muted-foreground">{item.desc}</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>

                  <h2>Architecture</h2>
                  <p>
                    zkPay Node operates as a modular middleware layer between your application and the
                    blockchain. Transactions are encrypted client-side, routed through our privacy network,
                    and settled with only commitment proofs touching the chain.
                  </p>
                </div>
              </>
            )}

            {activeSection === "quickstart" && (
              <>
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight mb-2">Quick Start</h1>
                  <p className="text-lg text-muted-foreground">
                    Get up and running with zkPay in under 5 minutes
                  </p>
                </div>

                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-medium mb-3">1. Install the SDK</h2>
                    <CodeBlock code={sdkExamples.install} language="bash" />
                  </div>

                  <div>
                    <h2 className="text-xl font-medium mb-3">2. Initialize the Client</h2>
                    <CodeBlock code={sdkExamples.initialize} language="typescript" showLineNumbers />
                  </div>

                  <div>
                    <h2 className="text-xl font-medium mb-3">3. Create Your First Transfer</h2>
                    <CodeBlock code={sdkExamples.transfer} language="typescript" showLineNumbers />
                  </div>

                  <Card className="border-primary/20 bg-primary/5">
                    <CardContent className="pt-4">
                      <div className="flex gap-3">
                        <Zap className="h-5 w-5 text-primary flex-shrink-0" />
                        <div>
                          <h3 className="font-medium">Pro Tip</h3>
                          <p className="text-sm text-muted-foreground">
                            Proofs are generated client-side for maximum privacy. Your transaction
                            data never leaves your device in plaintext form.
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {activeSection === "sdk" && (
              <>
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight mb-2">SDK Guide</h1>
                  <p className="text-lg text-muted-foreground">
                    Complete SDK reference for building with zkPay
                  </p>
                </div>

                <Tabs defaultValue="transfers">
                  <TabsList>
                    <TabsTrigger value="transfers">Transfers</TabsTrigger>
                    <TabsTrigger value="stealth">Stealth Addresses</TabsTrigger>
                    <TabsTrigger value="proofs">Proofs</TabsTrigger>
                    <TabsTrigger value="balance">Balances</TabsTrigger>
                  </TabsList>

                  <TabsContent value="transfers" className="space-y-4 mt-4">
                    <div className="prose prose-zinc dark:prose-invert max-w-none">
                      <p>
                        Create encrypted transfers that route through zkPay Node without exposing
                        transaction details.
                      </p>
                    </div>
                    <CodeBlock code={sdkExamples.transfer} language="typescript" showLineNumbers />
                  </TabsContent>

                  <TabsContent value="stealth" className="space-y-4 mt-4">
                    <div className="prose prose-zinc dark:prose-invert max-w-none">
                      <p>
                        Generate infinite stealth addresses from a single seed phrase. Each address
                        is mathematically unlinkable to your identity.
                      </p>
                    </div>
                    <CodeBlock code={sdkExamples.stealth} language="typescript" showLineNumbers />
                  </TabsContent>

                  <TabsContent value="proofs" className="space-y-4 mt-4">
                    <div className="prose prose-zinc dark:prose-invert max-w-none">
                      <p>
                        Verify zero-knowledge proofs to confirm transaction validity without
                        accessing the underlying data.
                      </p>
                    </div>
                    <CodeBlock code={sdkExamples.verify} language="typescript" showLineNumbers />
                  </TabsContent>

                  <TabsContent value="balance" className="space-y-4 mt-4">
                    <div className="prose prose-zinc dark:prose-invert max-w-none">
                      <p>
                        Query shielded balances for any address. Balance data is encrypted and
                        only accessible with the appropriate viewing key.
                      </p>
                    </div>
                    <CodeBlock code={sdkExamples.balance} language="typescript" showLineNumbers />
                  </TabsContent>
                </Tabs>
              </>
            )}

            {activeSection === "api" && (
              <>
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight mb-2">API Reference</h1>
                  <p className="text-lg text-muted-foreground">
                    RESTful API endpoints for direct node interaction
                  </p>
                </div>

                <div className="flex items-center gap-2 mb-6">
                  <Badge variant="outline" className="font-mono">Base URL</Badge>
                  <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                    https://api.zkpay.io/v1
                  </code>
                </div>

                <div className="space-y-4">
                  {apiEndpoints.map((endpoint) => (
                    <ApiEndpointCard key={endpoint.path} endpoint={endpoint} />
                  ))}
                </div>
              </>
            )}

            {activeSection === "security" && (
              <>
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight mb-2">Security Model</h1>
                  <p className="text-lg text-muted-foreground">
                    How zkPay protects your transaction privacy
                  </p>
                </div>

                <div className="prose prose-zinc dark:prose-invert max-w-none space-y-6">
                  <h2>Zero-Knowledge Proofs</h2>
                  <p>
                    zkPay uses zk-SNARK and zk-STARK proofs to validate transactions without
                    revealing any transaction data. Only the mathematical proof of correctness
                    is submitted to the blockchain.
                  </p>

                  <Card className="not-prose">
                    <CardHeader>
                      <CardTitle className="text-base">Proof Comparison</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b">
                              <th className="text-left py-2 font-medium">Property</th>
                              <th className="text-left py-2 font-medium">zk-SNARK</th>
                              <th className="text-left py-2 font-medium">zk-STARK</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="border-b">
                              <td className="py-2">Proof Size</td>
                              <td className="py-2 text-muted-foreground">~200 bytes</td>
                              <td className="py-2 text-muted-foreground">~50 KB</td>
                            </tr>
                            <tr className="border-b">
                              <td className="py-2">Verification Time</td>
                              <td className="py-2 text-muted-foreground">~10ms</td>
                              <td className="py-2 text-muted-foreground">~100ms</td>
                            </tr>
                            <tr className="border-b">
                              <td className="py-2">Trusted Setup</td>
                              <td className="py-2 text-muted-foreground">Required</td>
                              <td className="py-2 text-muted-foreground">Not Required</td>
                            </tr>
                            <tr>
                              <td className="py-2">Quantum Resistant</td>
                              <td className="py-2 text-muted-foreground">No</td>
                              <td className="py-2 text-muted-foreground">Yes</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>

                  <h2>Audit-Proof Privacy</h2>
                  <p>
                    zkPay's proofs support selective disclosure, allowing compliance verification
                    without exposing underlying transaction data. Organizations can prove legitimacy
                    or ownership while maintaining complete privacy.
                  </p>

                  <h2>Key Security</h2>
                  <p>
                    Blind key handling ensures that private keys never leave your device. All signing
                    and proof generation happens locally, with only the resulting proofs transmitted
                    to the network.
                  </p>
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
