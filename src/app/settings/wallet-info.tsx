import { Input } from "@/components/ui/input";

export function WalletInfo({ address }: { address: string }) {
  return (
    <div className="space-y-2">
      <label
        htmlFor="settings-wallet-address"
        className="text-sm font-medium text-gray-700 dark:text-gray-300"
      >
        Wallet Address
      </label>
      <Input
        id="settings-wallet-address"
        value={address}
        disabled
        className="font-mono text-xs"
      />
    </div>
  );
}
