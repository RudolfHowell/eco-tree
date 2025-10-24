"use client";

import { ethers } from "ethers";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { EcoTreeABI } from "@/abi/EcoTreeABI";
import { EcoTreeAddresses } from "@/abi/EcoTreeAddresses";

type ClearValue = string | bigint | boolean;

export const useEcoTree = (parameters: {
  instance: FhevmInstance | undefined;
  storage: GenericStringStorage;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: React.RefObject<(chainId: number | undefined) => boolean>;
  sameSigner: React.RefObject<
    (ethersSigner: ethers.JsonRpcSigner | undefined) => boolean
  >;
}) => {
  const { instance, storage, chainId, ethersSigner, ethersReadonlyProvider, sameChain, sameSigner } = parameters;

  const [message, setMessage] = useState("");
  const [userCarbonHandle, setUserCarbonHandle] = useState<string | undefined>(undefined);
  const [userTreeCountHandle, setUserTreeCountHandle] = useState<string | undefined>(undefined);
  const [topScoreHandle, setTopScoreHandle] = useState<string | undefined>(undefined);

  const [clearCarbon, setClearCarbon] = useState<ClearValue | undefined>(undefined);
  const [clearTreeCount, setClearTreeCount] = useState<ClearValue | undefined>(undefined);
  const [clearTopScore, setClearTopScore] = useState<ClearValue | undefined>(undefined);

  const isRefreshingRef = useRef(false);
  const isDecryptingRef = useRef(false);
  const isMutatingRef = useRef(false);

  const info = useMemo(() => {
    if (!chainId) return { abi: EcoTreeABI.abi } as const;
    const entry = EcoTreeAddresses[chainId.toString() as keyof typeof EcoTreeAddresses];
    if (!entry || !("address" in entry)) return { abi: EcoTreeABI.abi, chainId } as const;
    return { abi: EcoTreeABI.abi, address: entry.address as `0x${string}`, chainId, chainName: entry.chainName } as const;
  }, [chainId]);

  const isDeployed = Boolean((info as any).address) && (info as any).address !== ethers.ZeroAddress;

  const canRefresh = useMemo(() => Boolean((info as any).address && ethersReadonlyProvider && !isRefreshingRef.current), [info, ethersReadonlyProvider]);
  const canDecrypt = useMemo(() => Boolean((info as any).address && instance && ethersSigner && !isDecryptingRef.current && (userCarbonHandle || userTreeCountHandle || topScoreHandle)), [info, instance, ethersSigner, userCarbonHandle, userTreeCountHandle, topScoreHandle]);
  const canMutate = useMemo(() => Boolean((info as any).address && instance && ethersSigner && !isMutatingRef.current), [info, instance, ethersSigner]);
  const canClaim = canMutate;

  const refreshAll = useCallback(() => {
    if (!isDeployed || !ethersReadonlyProvider) return;
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;

    const contractAddress = (info as any).address as string;
    // debug: print chainId/address and verify code exists at address
    console.log("[EcoTree:refresh] start", { chainId, contractAddress, signer: ethersSigner?.address });
    (ethersReadonlyProvider as any)
      .getCode(contractAddress)
      .then((code: string) => {
        console.log("[EcoTree:refresh] code", { hasCode: code && code !== "0x", codeLength: code?.length });
        if (!code || code === "0x") {
          throw new Error("no contract code at address (wrong network or outdated address mapping)");
        }
        const c = new ethers.Contract(contractAddress, info.abi, ethersReadonlyProvider);
        return Promise.all([
          c.getUserCarbon(ethersSigner?.address ?? ethers.ZeroAddress),
          c.getUserTreeCount(ethersSigner?.address ?? ethers.ZeroAddress),
          c.getTopScore(),
        ]);
      })
      .then(([h1, h2, h3]: [string, string, string]) => {
        setUserCarbonHandle(h1);
        setUserTreeCountHandle(h2);
        setTopScoreHandle(h3);
      })
      .catch((e: any) => setMessage("refresh failed: " + String(e)))
      .finally(() => {
        isRefreshingRef.current = false;
      });
  }, [isDeployed, ethersReadonlyProvider, info, ethersSigner?.address]);

  useEffect(() => { refreshAll(); }, [refreshAll]);

  const decryptAll = useCallback(async () => {
    if (!canDecrypt || !instance || !ethersSigner || !(info as any).address) return;
    if (isDecryptingRef.current) return;
    isDecryptingRef.current = true;
    setMessage("decrypt...");
    try {
      // Grant read rights on-chain before decrypt (covers _topScore)
      try {
        const c = new ethers.Contract((info as any).address, info.abi, ethersSigner);
        const tx = await c.allowUser(ethersSigner.address);
        await tx.wait();
        console.log("[EcoTree:decryptAll] allowUser granted", { user: ethersSigner.address });
      } catch (e) {
        console.log("[EcoTree:decryptAll] allowUser failed or already granted", e);
      }

      // Always fetch freshest handles AFTER allowUser to avoid stale-authorization errors
      const readRunner = (ethersReadonlyProvider as any) ?? (ethersSigner.provider as any);
      const cRead = new ethers.Contract((info as any).address, info.abi, readRunner);
      const [freshCarbon, freshTreeCount, freshTopScore] = await Promise.all([
        cRead.getUserCarbon(ethersSigner.address),
        cRead.getUserTreeCount(ethersSigner.address),
        cRead.getTopScore(),
      ]);

      const sig = await FhevmDecryptionSignature.loadOrSign(
        instance,
        [(info as any).address as `0x${string}`],
        ethersSigner,
        storage
      );
      if (!sig) { setMessage("signature failed"); return; }

      const inputs: { handle: string; contractAddress: `0x${string}` }[] = [];
      if (freshCarbon && freshCarbon !== ethers.ZeroHash) inputs.push({ handle: freshCarbon, contractAddress: (info as any).address });
      if (freshTreeCount && freshTreeCount !== ethers.ZeroHash) inputs.push({ handle: freshTreeCount, contractAddress: (info as any).address });
      if (freshTopScore && freshTopScore !== ethers.ZeroHash) inputs.push({ handle: freshTopScore, contractAddress: (info as any).address });
      if (inputs.length === 0) { setMessage("nothing to decrypt"); return; }

      const res = await instance.userDecrypt(
        inputs,
        sig.privateKey,
        sig.publicKey,
        sig.signature,
        sig.contractAddresses,
        sig.userAddress,
        sig.startTimestamp,
        sig.durationDays
      );

      // Sync handles and clear values to UI
      setUserCarbonHandle(freshCarbon);
      setUserTreeCountHandle(freshTreeCount);
      setTopScoreHandle(freshTopScore);

      if (freshCarbon) setClearCarbon(res[freshCarbon]);
      if (freshTreeCount) setClearTreeCount(res[freshTreeCount]);
      if (freshTopScore) setClearTopScore(res[freshTopScore]);
      setMessage("decrypt ok");
    } catch (e: any) {
      setMessage("decrypt failed: " + String(e));
    } finally {
      isDecryptingRef.current = false;
    }
  }, [canDecrypt, instance, ethersSigner, ethersReadonlyProvider, info, storage, userCarbonHandle, userTreeCountHandle, topScoreHandle]);

  const addCarbon = useCallback(async (value: number) => {
    if (!canMutate || !instance || !ethersSigner || !(info as any).address) return;
    if (value <= 0) return;
    isMutatingRef.current = true;
    setMessage("addCarbon...");
    try {
      const input = instance.createEncryptedInput((info as any).address as `0x${string}`, ethersSigner.address);
      // debug: print chainId, contract address, and signer address before encrypt
      console.log("[EcoTree:addCarbon] pre-encrypt", {
        chainId,
        contractAddress: (info as any).address,
        signerAddress: ethersSigner.address,
      });
      input.add64(value);
      const enc = await input.encrypt();
      // debug: print encrypted payload basic info
      console.log("[EcoTree:addCarbon] enc", {
        contractAddress: (enc as any)?.contractAddress,
        handles: enc?.handles,
        inputProofLength: (enc as any)?.inputProof?.length,
      });
      const c = new ethers.Contract((info as any).address, info.abi, ethersSigner);
      const tx = await c.addCarbon(enc.handles[0], enc.inputProof);
      await tx.wait();
      setMessage("addCarbon ok");
      refreshAll();
    } catch (e: any) {
      setMessage("addCarbon failed: " + String(e));
    } finally {
      isMutatingRef.current = false;
    }
  }, [canMutate, instance, ethersSigner, info, refreshAll]);

  const redeemCarbon = useCallback(async (value: number) => {
    if (!canMutate || !instance || !ethersSigner || !(info as any).address) return;
    if (value <= 0) return;
    isMutatingRef.current = true;
    setMessage("redeemCarbon...");
    try {
      const input = instance.createEncryptedInput((info as any).address as `0x${string}`, ethersSigner.address);
      input.add64(value);
      const enc = await input.encrypt();
      const c = new ethers.Contract((info as any).address, info.abi, ethersSigner);
      const tx = await c.redeemCarbon(enc.handles[0], enc.inputProof);
      await tx.wait();
      setMessage("redeemCarbon ok");
      refreshAll();
    } catch (e: any) {
      setMessage("redeemCarbon failed: " + String(e));
    } finally {
      isMutatingRef.current = false;
    }
  }, [canMutate, instance, ethersSigner, info, refreshAll]);

  const claimTree = useCallback(async () => {
    if (!canClaim || !ethersSigner || !(info as any).address) return;
    isMutatingRef.current = true;
    setMessage("claimTree...");
    try {
      const c = new ethers.Contract((info as any).address, info.abi, ethersSigner);
      const tx = await c.claimTree();
      await tx.wait();
      setMessage("claimTree ok");
      refreshAll();
    } catch (e: any) {
      setMessage("claimTree failed: " + String(e));
    } finally {
      isMutatingRef.current = false;
    }
  }, [canClaim, ethersSigner, info, refreshAll]);

  return {
    message,
    userCarbonHandle,
    userTreeCountHandle,
    topScoreHandle,
    clearCarbon,
    clearTreeCount,
    clearTopScore,
    canRefresh,
    canDecrypt,
    canMutate,
    canClaim,
    refreshAll,
    decryptAll,
    addCarbon,
    redeemCarbon,
    claimTree,
  } as const;
};


