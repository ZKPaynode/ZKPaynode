import { PrivacyMixer } from "@/components/privacy-mixer";

export default function MixerPage() {
  return (
    <div className="container max-w-4xl py-8 px-4">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Privacy Mixer</h1>
        <p className="text-muted-foreground">
          Break the on-chain link between your transactions using zero-knowledge proofs.
          Deposit SOL, receive a secret note, and withdraw to any address privately.
        </p>
      </div>
      
      <PrivacyMixer />
    </div>
  );
}
