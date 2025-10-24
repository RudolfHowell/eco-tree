"use client";

import { MetaMaskProvider } from "@/hooks/metamask/useMetaMaskProvider";
import { MetaMaskEthersSignerProvider, useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { InMemoryStorageProvider } from "@/hooks/useInMemoryStorage";
import { EcoTreeDemo } from "@/components/EcoTreeDemo";

const MOCKS = { 31337: "http://localhost:8545" } as const;

export default function Page() {
  return (
    <MetaMaskProvider>
      <MetaMaskEthersSignerProvider initialMockChains={MOCKS}>
        <InMemoryStorageProvider>
          <EcoTreeRoot />
        </InMemoryStorageProvider>
      </MetaMaskEthersSignerProvider>
    </MetaMaskProvider>
  );
}

function EcoTreeRoot() {
  const { provider, chainId, initialMockChains } = useMetaMaskEthersSigner();
  const { instance, status } = useFhevm({ provider, chainId, initialMockChains, enabled: true });
  return <EcoTreeDemo fhevmInstance={instance} fhevmStatus={status} />;
}


