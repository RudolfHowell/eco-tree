"use client";

import React from "react";
import { ethers } from "ethers";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useEcoTree } from "@/hooks/useEcoTree";

export function EcoTreeDemo(props: { fhevmInstance: FhevmInstance | undefined; fhevmStatus: string }) {
  const { instance, status } = { instance: props.fhevmInstance, status: props.fhevmStatus };
  const { storage } = useInMemoryStorage();
  const {
    chainId,
    accounts,
    isConnected,
    connect,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  } = useMetaMaskEthersSigner();

  const eco = useEcoTree({
    instance,
    storage,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  });

  const [addValue, setAddValue] = React.useState<number>(5);
  const [redeemValue, setRedeemValue] = React.useState<number>(3);

  if (!isConnected) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="card text-center max-w-md mx-auto">
          <div className="mb-6">
            <div className="w-20 h-20 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse-slow">
              <span className="text-3xl">🔗</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Welcome to EcoTree</h2>
            <p className="text-gray-600">Connect your wallet to start managing your carbon credits privately</p>
          </div>
          <button className="btn-primary w-full" onClick={connect}>
            Connect MetaMask Wallet
          </button>
        </div>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    if (status.toLowerCase().includes('ready')) return 'text-green-600';
    if (status.toLowerCase().includes('loading')) return 'text-yellow-600';
    return 'text-gray-600';
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <div className="text-center py-8">
        <h1 className="text-4xl font-bold gradient-text mb-4">Your Carbon Credit Dashboard</h1>
        <p className="text-gray-600 text-lg">Manage your environmental impact with privacy-preserving technology</p>
      </div>

      {/* Connection Status */}
      <div className="glass-effect rounded-2xl p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-sm text-gray-500 mb-1">FHEVM Status</div>
            <div className={`font-semibold ${getStatusColor(status)}`}>
              {status}
              <span className="loading-dots"></span>
            </div>
          </div>
          <div className="text-center">
            <div className="text-sm text-gray-500 mb-1">Network</div>
            <div className="font-semibold text-gray-800">Chain ID: {chainId}</div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="stats-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold">Carbon Credits</h3>
              <p className="text-blue-100 text-sm">Your balance</p>
            </div>
            <div className="carbon-icon text-white">💨</div>
          </div>
          <div className="text-3xl font-bold">
            {eco.clearCarbon ?? (
              <span className="text-xl opacity-75">
                {eco.userCarbonHandle ? "Encrypted" : "Not loaded"}
              </span>
            )}
          </div>
        </div>

        <div className="card-gradient">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-green-800">Trees Planted</h3>
              <p className="text-green-600 text-sm">Your contribution</p>
            </div>
            <div className="tree-icon">🌳</div>
          </div>
          <div className="text-3xl font-bold text-green-800">
            {eco.clearTreeCount ?? (
              <span className="text-xl opacity-75">
                {eco.userTreeCountHandle ? "Encrypted" : "Not loaded"}
              </span>
            )}
          </div>
        </div>

        <div className="bg-gradient-to-r from-yellow-400 to-orange-500 text-white rounded-2xl p-6 shadow-lg transform hover:scale-105 transition-all duration-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold">Top Score</h3>
              <p className="text-yellow-100 text-sm">Global ranking</p>
            </div>
            <div className="w-8 h-8 text-white">🏆</div>
          </div>
          <div className="text-3xl font-bold">
            {eco.clearTopScore ?? (
              <span className="text-xl opacity-75">
                {eco.topScoreHandle ? "Encrypted" : "Not loaded"}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Privacy Section */}
      <div className="card">
        <div className="flex items-center mb-4">
          <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center mr-3">
            <span className="text-purple-600">🔒</span>
          </div>
          <h3 className="text-xl font-semibold text-gray-800">Privacy-Preserving Data</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-50 rounded-xl p-4">
            <div className="text-sm text-gray-500 mb-2">Carbon Handle</div>
            <div className="font-mono text-xs text-gray-700 break-all">
              {eco.userCarbonHandle || "Not generated"}
            </div>
          </div>
          <div className="bg-gray-50 rounded-xl p-4">
            <div className="text-sm text-gray-500 mb-2">Tree Count Handle</div>
            <div className="font-mono text-xs text-gray-700 break-all">
              {eco.userTreeCountHandle || "Not generated"}
            </div>
          </div>
          <div className="bg-gray-50 rounded-xl p-4">
            <div className="text-sm text-gray-500 mb-2">Top Score Handle</div>
            <div className="font-mono text-xs text-gray-700 break-all">
              {eco.topScoreHandle || "Not generated"}
            </div>
          </div>
        </div>
      </div>

      {/* Actions Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Data Management */}
        <div className="card">
          <h3 className="text-xl font-semibold text-gray-800 mb-6">Data Management</h3>
          <div className="space-y-4">
            <button 
              className="btn-outline w-full" 
              disabled={!eco.canRefresh} 
              onClick={eco.refreshAll}
            >
              🔄 Refresh Encrypted Handles
            </button>
            <button 
              className="btn-secondary w-full" 
              disabled={!eco.canDecrypt} 
              onClick={eco.decryptAll}
            >
              🔓 Decrypt Values
            </button>
          </div>
        </div>

        {/* Tree Actions */}
        <div className="card">
          <h3 className="text-xl font-semibold text-gray-800 mb-6">Environmental Actions</h3>
          <div className="space-y-4">
            <button 
              className="btn-primary w-full" 
              disabled={!eco.canClaim} 
              onClick={eco.claimTree}
            >
              🌱 Claim New Tree
            </button>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Add Carbon Credits
                </label>
                <div className="flex space-x-2">
                  <input 
                    className="input-field flex-1" 
                    type="number" 
                    min={1} 
                    value={addValue}
                    onChange={(e) => setAddValue(Number(e.target.value))} 
                    placeholder="Amount"
                  />
                  <button 
                    className="btn-primary whitespace-nowrap" 
                    disabled={!eco.canMutate || addValue <= 0}
                    onClick={() => eco.addCarbon(addValue)}
                  >
                    Add
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Redeem Credits
                </label>
                <div className="flex space-x-2">
                  <input 
                    className="input-field flex-1" 
                    type="number" 
                    min={1} 
                    value={redeemValue}
                    onChange={(e) => setRedeemValue(Number(e.target.value))} 
                    placeholder="Amount"
                  />
                  <button 
                    className="btn-outline whitespace-nowrap" 
                    disabled={!eco.canMutate || redeemValue <= 0}
                    onClick={() => eco.redeemCarbon(redeemValue)}
                  >
                    Redeem
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Status Message */}
      {eco.message && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <div className="flex items-center">
            <div className="w-5 h-5 text-blue-500 mr-3">ℹ️</div>
            <p className="text-blue-800">{eco.message}</p>
          </div>
        </div>
      )}
    </div>
  );
}


