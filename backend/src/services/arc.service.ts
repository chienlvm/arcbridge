// src/services/arc.service.ts
// Dùng viem để tương tác với Arc Network
import { createPublicClient, http, webSocket, parseAbi } from 'viem'
import { config } from '../config'

// Arc Testnet chain definition
const arcTestnet = {
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: {
    default: { http: [config.ARC_RPC_URL], webSocket: [config.ARC_WS_URL] },
    public: { http: [config.ARC_RPC_URL], webSocket: [config.ARC_WS_URL] },
  },
} as const

// ⚠️ Arc: USDC ERC-20 dùng 6 decimals, native 18 decimals
// Luôn dùng ERC-20 interface (6 dec) cho accounting
export const USDC_CONTRACT = '0x3600000000000000000000000000000000000000' as const
export const USDC_DECIMALS = 6

export const arcPublicClient = createPublicClient({
  chain: arcTestnet,
  transport: http(config.ARC_RPC_URL),
})

export const arcWsClient = createPublicClient({
  chain: arcTestnet,
  transport: webSocket(config.ARC_WS_URL),
})

// MessengerContract ABI (minimal)
export const MESSENGER_ABI = parseAbi([
  'event MessageSent(bytes32 indexed id, address indexed sender, address indexed recipient, string senderChain, string recipientChain, string contentCID, uint256 timestamp)',
  'event MessageRead(bytes32 indexed id, address indexed reader)',
  'function sendMessage(address recipient, string recipientChain, string senderChain, string contentCID, string subject) returns (bytes32)',
  'function getInbox(address user, uint256 offset, uint256 limit) view returns (tuple(bytes32 id, address sender, string senderChain, address recipient, string recipientChain, string contentCID, string subject, uint256 timestamp, bool isRead)[])',
])

export class ArcService {
  // Lấy USDC balance (dùng ERC-20 interface, 6 decimals)
  async getUsdcBalance(address: `0x${string}`): Promise<bigint> {
    return arcPublicClient.readContract({
      address: USDC_CONTRACT,
      abi: parseAbi(['function balanceOf(address) view returns (uint256)']),
      functionName: 'balanceOf',
      args: [address],
    })
  }

  // Lấy block hiện tại
  async getLatestBlock() {
    return arcPublicClient.getBlockNumber()
  }
}

export const arcService = new ArcService()
