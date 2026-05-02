import { defineChain, type Chain as ViemChain } from 'viem';
import { sepolia, baseSepolia, arbitrumSepolia } from '@reown/appkit/networks';

export interface Chain {
  id: string;
  name: string;
  chainId: number;
  icon: string;
  color: string;
  network: ViemChain;
}

export const arcTestnet = defineChain({
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.testnet.arc.network'] },
    public: { http: ['https://rpc.testnet.arc.network'] },
  },
  blockExplorers: {
    default: { name: 'ArcScan', url: 'https://testnet.arcscan.app' },
  },
  testnet: true,
}) as any;

// Add Reown AppKit specific properties
arcTestnet.chainNamespace = 'eip155';
arcTestnet.caipNetworkId = 'eip155:5042002';

export const SUPPORTED_CHAINS = [
  { id: 'ethereum', name: 'Ethereum Sepolia', chainId: 11155111, icon: 'E', color: 'bg-blue-500', network: sepolia as any },
  { id: 'base', name: 'Base Sepolia', chainId: 84532, icon: 'B', color: 'bg-blue-600', network: baseSepolia as any },
  { id: 'arbitrum', name: 'Arbitrum Sepolia', chainId: 421614, icon: 'A', color: 'bg-blue-400', network: arbitrumSepolia as any },
  { id: 'arc', name: 'Arc Network', chainId: 5042002, icon: 'A', color: 'bg-arc-gradient', network: arcTestnet },
];
