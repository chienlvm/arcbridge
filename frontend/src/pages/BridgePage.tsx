import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowDown, Settings, History } from 'lucide-react';
import { useAccount, useBalance } from 'wagmi';
import { useBridgeFlow } from '../hooks/useBridgeFlow';
import { useNetworkSwitch } from '../hooks/useNetworkSwitch';
import { MultiStepStepper } from '../components/bridge/MultiStepStepper';
import { useBridgeStore } from '../store/bridge.store';
import { TokenSelector, SUPPORTED_TOKENS, Token } from '../components/bridge/TokenSelector';
import { ChainSelector } from '../components/bridge/ChainSelector';
import { SUPPORTED_CHAINS } from '../config/chains';
import { FeeBreakdown } from '../components/bridge/FeeBreakdown';
import { SlippageSettings } from '../components/bridge/SlippageSettings';
import { bridgeService } from '../services/api';
import { useQuery } from '@tanstack/react-query';
import { PageHead, SEO_CONFIG } from '../utils/seo';

const CHAIN_DISPLAY_NAMES: Record<string, string> = {
  ethereum: 'Ethereum',
  ethereum_sepolia: 'Sepolia',
  base: 'Base',
  base_sepolia: 'Base Sepolia',
  arc: 'Arc Network',
  arbitrum: 'Arbitrum',
  optimism: 'Optimism',
  polygon: 'Polygon',
};

export function BridgePage() {
  const { isConnected, address } = useAccount();
  const { executeBridgeFlow } = useBridgeFlow();
  const { ensureNetworkIs, isSwitching } = useNetworkSwitch();
  const { currentStep } = useBridgeStore();
  
  const { data: statsData } = useQuery({
    queryKey: ['stats'],
    queryFn: () => bridgeService.getStats().then(res => res.data),
    refetchInterval: 30000,
  });

  const stats = statsData ? {
    totalVolume: statsData.totalVolumeUsdc?.toString() || '0',
    totalTxs: statsData.totalTxCount?.toString() || '0',
    avgTimeMinutes: statsData.avgFinalityMs ? (statsData.avgFinalityMs / 60000).toFixed(1) : '3.5',
    activeUsers: statsData.totalMessageCount?.toString() || '0'
  } : {
    totalVolume: '0',
    totalTxs: '0',
    avgTimeMinutes: '3.5',
    activeUsers: '0'
  };

  const formatVolume = (val: string) => {
    const num = parseFloat(val);
    if (isNaN(num)) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toLocaleString();
  };

  const [amount, setAmount] = useState('');
  const [sourceToken, setSourceToken] = useState<Token>(SUPPORTED_TOKENS[0]);
  const [destToken, setDestToken] = useState<Token>(SUPPORTED_TOKENS[0]);
  const [fromChain, setFromChain] = useState('ethereum');
  const [toChain, setToChain] = useState('arc');
  const [estimatedFee, setEstimatedFee] = useState('0.10');
  const [estimatedTime, setEstimatedTime] = useState('~3 minutes');
  const [showSlippage, setShowSlippage] = useState(false);

  // Token address mapping for Sepolia testnets
  const TOKEN_ADDRESSES: Record<number, Record<string, `0x${string}`>> = {
    11155111: { // Sepolia
      USDC: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
      EURC: '0x08210F9170F89Ab7658F0B5E3fF39b0E03C594D4',
    },
    84532: { // Base Sepolia
      USDC: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
      EURC: '0x808456652fdb597867f38412077A9182bf77359F',
    },
    421614: { // Arbitrum Sepolia
      USDC: '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA11',
    },
    // Arc Testnet (5042002): USDC is native
  };

  const fromChainDef = SUPPORTED_CHAINS.find(c => c.id === fromChain);
  const toChainDef = SUPPORTED_CHAINS.find(c => c.id === toChain);

  const { data: sourceBalanceData } = useBalance({
    address,
    chainId: fromChainDef?.chainId,
    token: fromChain === 'arc' ? undefined : TOKEN_ADDRESSES[fromChainDef?.chainId ?? 0]?.[sourceToken.symbol],
  });

  const { data: destBalanceData } = useBalance({
    address,
    chainId: toChainDef?.chainId,
    token: toChain === 'arc' ? undefined : TOKEN_ADDRESSES[toChainDef?.chainId ?? 0]?.[destToken.symbol],
  });

  const sourceBalance = sourceBalanceData?.formatted || '0.00';
  const destBalance = destBalanceData?.formatted || '0.00';

  useEffect(() => {
    const fetchFees = async () => {
      if (!amount) return;
      try {
        const response = await bridgeService.estimateFees({
          fromChain,
          toChain,
          amount,
          speed: 'FAST',
        });
        setEstimatedFee(response.data.totalFee ?? '0.10');
        const seconds = response.data.estimatedTimeSeconds ?? 180;
        setEstimatedTime(`~${Math.ceil(seconds / 60)} minutes`);
      } catch (e) {
        // Fallback
      }
    };
    
    const debounce = setTimeout(fetchFees, 500);
    return () => clearTimeout(debounce);
  }, [amount, sourceToken, destToken, fromChain, toChain]);

  const handleBridge = async () => {
    if (!amount || !address) return;
    
    // Ensure on correct source network
    const chainConfig = SUPPORTED_CHAINS.find(c => c.id === fromChain);
    if (!chainConfig) return;
    
    const switched = await ensureNetworkIs(chainConfig.chainId);
    if (!switched) return;

    await executeBridgeFlow({
      sourceToken: sourceToken.symbol,
      destToken: destToken.symbol,
      amount,
      fromChain,
      toChain,
      recipient: address,
    });
  };

  const showStepper = currentStep !== 'idle';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHead 
        title={SEO_CONFIG.pages['/token'].title}
        description={SEO_CONFIG.pages['/token'].description}
      />
      
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left Column: Info & Stats */}
        <div className="lg:col-span-5 space-y-8">
          <div className="space-y-4">
            <h2 className="text-4xl font-bold text-white tracking-tight">Move assets effortlessly</h2>
            <p className="text-gray-400 text-lg leading-relaxed">
              Arc Bridge leverages Circle's CCTP to provide native, zero-slippage transfers 
              between Ethereum, Base, Arbitrum, and Arc Network.
            </p>
          </div>

          <div className="glass-panel p-6 space-y-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <History className="w-5 h-5 text-primary-light" />
              Recent Statistics
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">Total Volume</p>
                <p className="text-2xl font-bold text-white">${formatVolume(stats.totalVolume)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">Total Tx</p>
                <p className="text-2xl font-bold text-white">{stats.totalTxs}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">Avg Time</p>
                <p className="text-2xl font-bold text-white">~{stats.avgTimeMinutes}m</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">Active Users</p>
                <p className="text-2xl font-bold text-white">{stats.activeUsers}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Bridge Panel */}
        <div className="lg:col-span-7">
          <div className="glass-panel p-1 border-white/5 shadow-2xl shadow-primary/10">
            <div className="bg-[#0D0E14] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">Bridge Assets</h2>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setShowSlippage(!showSlippage)}
                    className={`p-2 rounded-lg transition-colors ${showSlippage ? 'bg-primary/20 text-primary-light' : 'hover:bg-white/5 text-gray-400'}`}
                  >
                    <Settings className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {showSlippage && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-4 bg-white/5 border border-white/10 rounded-xl mb-6">
                      <SlippageSettings onClose={() => setShowSlippage(false)} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {!showStepper ? (
                <>
                  <div className="flex gap-4">
                    <ChainSelector label="From" value={fromChain} onChange={setFromChain} />
                    <ChainSelector label="To" value={toChain} onChange={setToChain} />
                  </div>

                  {/* Amount Input Section */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Amount</span>
                      <span className="text-gray-400">Balance: {parseFloat(sourceBalance || '0').toLocaleString(undefined, { minimumFractionDigits: 2 })} {sourceToken.symbol}</span>
                    </div>
                    <div className="flex gap-4 p-4 bg-white/5 border border-white/10 rounded-xl items-center">
                      <div className="flex-1 space-y-1">
                        <input 
                          type="number" 
                          placeholder="0.0" 
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="bg-transparent text-3xl font-bold text-white w-full outline-none placeholder:text-gray-700"
                        />
                        <div className="text-sm text-gray-500">~${amount || '0.00'}</div>
                      </div>
                      <TokenSelector selectedToken={sourceToken} onSelect={setSourceToken} />
                    </div>
                  </div>

                  {/* Arrow & Receives Section */}
                  <div className="flex justify-center -my-4 relative z-10">
                    <button 
                      onClick={() => {
                        const t = fromChain; setFromChain(toChain); setToChain(t);
                        const s = sourceToken; setSourceToken(destToken); setDestToken(s);
                      }}
                      className="w-10 h-10 bg-[#0D0E14] border border-white/10 rounded-xl flex items-center justify-center hover:scale-110 transition-transform shadow-lg group"
                    >
                      <ArrowDown className="w-5 h-5 text-primary-light group-hover:rotate-180 transition-transform duration-300" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">You Receive</span>
                      <span className="text-gray-400">Balance: {parseFloat(destBalance || '0').toLocaleString(undefined, { minimumFractionDigits: 2 })} {destToken.symbol}</span>
                    </div>
                    <div className="flex gap-4 p-4 bg-white/5 border border-white/10 rounded-xl items-center opacity-80">
                      <div className="flex-1 space-y-1">
                        <div className="text-3xl font-bold text-white">{amount || '0.0'}</div>
                        <div className="text-sm text-gray-500">~${amount || '0.00'}</div>
                      </div>
                      <TokenSelector selectedToken={destToken} onSelect={setDestToken} />
                    </div>
                  </div>

                  <FeeBreakdown estimatedFee={estimatedFee} estimatedTime={estimatedTime} />

                  <button 
                    disabled={!isConnected || !amount || isSwitching}
                    onClick={handleBridge}
                    className="w-full glass-button bg-primary hover:bg-primary-light py-4 rounded-xl font-bold text-lg text-white shadow-xl shadow-primary/20 disabled:bg-gray-800 disabled:text-gray-500 disabled:shadow-none"
                  >
                    {!isConnected ? 'Connect Wallet' : isSwitching ? 'Switching Network...' : 'Review Transfer'}
                  </button>
                </>
              ) : (
                <MultiStepStepper onRetry={handleBridge} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
