import { WagmiAdapter } from '@reown/appkit-adapter-wagmi'
import { SUPPORTED_CHAINS, arcTestnet } from './chains'
import { sepolia, baseSepolia, arbitrumSepolia, type AppKitNetwork } from '@reown/appkit/networks'

// Get projectId from https://cloud.reown.com
export const projectId = '815f9b448a3130932c02111d4d38c6b7'

// Map our supported chains to AppKit networks for better UI compatibility
export const networks: [AppKitNetwork, ...AppKitNetwork[]] = [
  sepolia,
  baseSepolia,
  arbitrumSepolia,
  arcTestnet as unknown as AppKitNetwork
]

export const wagmiAdapter = new WagmiAdapter({
  projectId,
  networks
})

export const config = wagmiAdapter.wagmiConfig
