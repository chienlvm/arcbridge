import { useAccount, useConnectorClient } from 'wagmi'
import { useBridgeStore } from '../store/bridge.store'
import { useQueryClient } from '@tanstack/react-query'
import { bridgeTxService } from '../services/api'
import { TransactionRecovery } from '../utils/transaction-recovery'
import { AppKit, type BridgeResult, BridgeChain, SwapChain } from '@circle-fin/app-kit'
import { createViemAdapterFromProvider } from '@circle-fin/adapter-viem-v2'
import type { EIP1193Provider } from 'viem'
import { SUPPORTED_CHAINS } from '../config/chains'

export interface BridgeFlowConfig {
  sourceToken: string
  destToken: string
  amount: string
  fromChain: string   // our chain id string, e.g. 'ethereum', 'arc', 'base'
  toChain: string
  recipient: string
}

// ---------------------------------------------------------------------------
// Singleton AppKit instance — initialised once per session
// ---------------------------------------------------------------------------
let _kitInstance: AppKit | null = null

export function getKit(): AppKit {
  if (!_kitInstance) {
    _kitInstance = new AppKit()
  }
  return _kitInstance
}

// ---------------------------------------------------------------------------
// Map our internal chain id (e.g. 'ethereum') → Arc App Kit chain name
// These are the exact string literals accepted by kit.bridge() / kit.swap()
// Source: https://docs.arc.network/app-kit/references/supported-blockchains
// ---------------------------------------------------------------------------
// Bridging uses environment-specific names (e.g. Sepolia for testnets)
const BRIDGE_CHAIN_NAME_MAP: Record<string, string> = {
  ethereum: 'Ethereum_Sepolia',
  base: 'Base_Sepolia',
  arbitrum: 'Arbitrum_Sepolia',
  optimism: 'Optimism',
  arc: 'Arc_Testnet',
  polygon: 'Polygon',
}

// Swapping uses base chain names
const SWAP_CHAIN_NAME_MAP: Record<string, string> = {
  ethereum: 'Ethereum',
  base: 'Base',
  arbitrum: 'Arbitrum',
  optimism: 'Optimism',
  arc: 'Arc_Testnet',
  polygon: 'Polygon',
}

function toKitBridgeChainName(chainId: string): string {
  const mapped = BRIDGE_CHAIN_NAME_MAP[chainId.toLowerCase()]
  if (!mapped) throw new Error(`Unsupported bridge chain id: "${chainId}".`)
  return mapped
}

function toKitSwapChainName(chainId: string): string {
  const mapped = SWAP_CHAIN_NAME_MAP[chainId.toLowerCase()]
  if (!mapped) throw new Error(`Unsupported swap chain id: "${chainId}".`)
  return mapped
}

// Extract first successful txHash from BridgeResult.steps
function extractBridgeTxHash(result: BridgeResult, stepName: string): string | undefined {
  return result.steps?.find((s) => s.name === stepName && s.state === 'success')?.txHash
}

// ---------------------------------------------------------------------------
export function useBridgeFlow() {
  const { address } = useAccount()
  // wagmi v2: get the underlying EIP-1193 provider from the active connector
  const { data: connectorClient } = useConnectorClient()
  const bridgeStore = useBridgeStore()
  const queryClient = useQueryClient()

  // Build a Circle Viem adapter from the browser wallet provider
  // Falls back to null if no wallet is connected
  const buildAdapter = async () => {
    // Prefer connector's transport provider (wagmi v2)
    const provider =
      connectorClient != null && (connectorClient.transport as any)?.request != null
        ? (connectorClient.transport as unknown as EIP1193Provider)
        : (window as any).ethereum ?? null

    if (!provider) return null

    try {
      return await createViemAdapterFromProvider({ provider })
    } catch (e) {
      console.error('[Bridge] Failed to create adapter from provider:', e)
      return null
    }
  }

  const executeBridgeFlow = async (config: BridgeFlowConfig) => {
    const { sourceToken, destToken, amount, fromChain, toChain, recipient } = config

    // --- Reset & init store ---
    bridgeStore.reset()
    bridgeStore.setStartTime(Date.now())
    bridgeStore.setMetadata({ sourceToken, destToken, amount, fromChain, toChain, recipient })

    const kit = getKit()
    const kitKey = import.meta.env.VITE_CIRCLE_KIT_KEY as string | undefined

    // Build adapter from connected wallet
    const adapter = await buildAdapter()
    console.log('[Bridge] Adapter built:', !!adapter)

    if (!adapter) {
      console.warn('[Bridge] No wallet adapter available — running in DEMO mode (simulated delays).')
    }

    const bridgeChainFrom = toKitBridgeChainName(fromChain)
    const bridgeChainTo = toKitBridgeChainName(toChain)
    const swapChainFrom = toKitSwapChainName(fromChain)
    const swapChainTo = toKitSwapChainName(toChain)

    let backendTxId: string | undefined
    let lastBridgeResult: BridgeResult | null = null

    try {
      // -----------------------------------------------------------------------
      // BACKEND: Create tx record
      // -----------------------------------------------------------------------
      try {
        const fromChainDef = SUPPORTED_CHAINS.find((c) => c.id === fromChain)
        const toChainDef = SUPPORTED_CHAINS.find((c) => c.id === toChain)

        const res = await bridgeTxService.create({
          wallet: address ?? recipient,
          sourceToken,
          destToken,
          amount,
          fromChain,
          toChain,
          fromChainId: fromChainDef?.chainId ?? 0,
          toChainId: toChainDef?.chainId ?? 0,
          recipient,
          speed: 'FAST',
          customFee: '0',
          cctpFee: '0',
        })
        backendTxId = res.data?.id as string | undefined
        bridgeStore.setMetadata({ backendTxId })
      } catch (apiErr) {
        console.warn('[Bridge] Backend tx create failed (non-blocking):', apiErr)
      }

      // -----------------------------------------------------------------------
      // STEP 1: Source Swap  (skip if token is already USDC)
      // Spec: kit.swap({ from: { adapter, chain }, tokenIn, tokenOut, amountIn, config })
      // -----------------------------------------------------------------------
      if (sourceToken.toUpperCase() !== 'USDC') {
        if (fromChain !== 'arc') {
          const errorMsg = `Swap is only supported on Arc Testnet for this environment. Please use USDC directly on ${fromChain}.`;
          bridgeStore.updateStepStatus('sourceSwap', { error: errorMsg });
          bridgeStore.setStep('error');
          throw new Error(errorMsg);
        }

        // Sync backend
        if (backendTxId) {
          bridgeTxService
            .updateStatus(backendTxId, 'SWAPPING_SOURCE')
            .catch((e) => console.warn('[Bridge] Status sync failed:', e))
        }

        bridgeStore.setStep('source_swap_approve')

        try {
          if (adapter) {
            // Real SDK call — correct signature per Arc docs
            const swapResult = await kit.swap({
              from: { adapter, chain: swapChainFrom as any },
              tokenIn: sourceToken,
              tokenOut: 'USDC',
              amountIn: amount,
              ...(kitKey ? { config: { kitKey } as any } : {}),
            })

            bridgeStore.setStep('source_swap_execute')
            bridgeStore.updateStepStatus('sourceSwap', {
              completed: true,
              txHash: swapResult.txHash,
            })

            // Sync backend with swap hash
            if (backendTxId) {
              bridgeTxService
                .updateStatus(backendTxId, 'APPROVING', { swapSourceTxHash: swapResult.txHash })
                .catch((e) => console.warn('[Bridge] Status sync failed:', e))
            }
          } else {
            // DEMO mode simulation
            console.log(`[SDK SIM] Approving ${sourceToken} for swap...`)
            await new Promise((r) => setTimeout(r, 2000))
            bridgeStore.setStep('source_swap_execute')
            console.log(`[SDK SIM] Swapping ${amount} ${sourceToken} → USDC on ${fromChain}...`)
            await new Promise((r) => setTimeout(r, 3000))
            const demoHash = '0x' + Math.random().toString(16).slice(2, 66)
            bridgeStore.updateStepStatus('sourceSwap', {
              completed: true,
              txHash: demoHash,
            })
            if (backendTxId) {
              bridgeTxService.updateStatus(backendTxId, 'APPROVING', { swapSourceTxHash: demoHash }).catch(() => { })
            }
          }
        } catch (err: any) {
          console.error('[Bridge] Source swap failed:', err)
          bridgeStore.updateStepStatus('sourceSwap', { error: err.message || String(err) })
          bridgeStore.setStep('error')
          bridgeStore.setStartTime(Date.now())
          throw err
        }
      } else {
        bridgeStore.updateStepStatus('sourceSwap', { completed: true })
      }

      // -----------------------------------------------------------------------
      // STEP 2: Bridge USDC via CCTP
      // Spec: kit.bridge({ from: { adapter, chain }, to: { adapter, chain }, amount })
      // Note: BridgeResult emits steps: approve → burn → fetchAttestation → mint
      //       We listen via kit.on() to reflect sub-steps in the store.
      // -----------------------------------------------------------------------
      bridgeStore.setStep('bridge_approve')

      // Register live step listeners so stepper reflects each CCTP phase
      const onBridgeApprove = (payload: any) => {
        bridgeStore.setStep('bridge_approve')
        if (backendTxId) {
          bridgeTxService.updateStatus(backendTxId, 'APPROVING', {
            approveTxHash: payload?.values?.txHash || payload?.txHash
          }).catch(() => { })
        }
      }
      const onBridgeBurn = (payload: any) => {
        bridgeStore.setStep('bridge_burn')
        if (backendTxId) {
          bridgeTxService.updateStatus(backendTxId, 'BURNING', {
            burnTxHash: payload?.values?.txHash || payload?.txHash
          }).catch(() => { })
        }
      }
      const onBridgeAttest = () => {
        bridgeStore.setStep('bridge_attest')
        if (backendTxId) {
          bridgeTxService.updateStatus(backendTxId, 'ATTESTING').catch(() => { })
        }
      }
      const onBridgeMint = (payload: any) => {
        bridgeStore.setStep('bridge_mint')
        if (backendTxId) {
          bridgeTxService.updateStatus(backendTxId, 'MINTING', {
            mintTxHash: payload?.values?.txHash || payload?.txHash
          }).catch(() => { })
        }
      }

      kit.on('bridge.approve', onBridgeApprove)
      kit.on('bridge.burn', onBridgeBurn)
      kit.on('bridge.fetchAttestation', onBridgeAttest)
      kit.on('bridge.mint', onBridgeMint)

      // Sync: APPROVING
      if (backendTxId) {
        bridgeTxService
          .updateStatus(backendTxId, 'APPROVING')
          .catch((e) => console.warn('[Bridge] Status sync failed:', e))
      }

      if (adapter) {
        // Real SDK call — correct signature per Arc docs
        // Real SDK call — force forwarding by omitting destination adapter and placing useForwarder in 'to'
        lastBridgeResult = await kit.bridge({
          from: { adapter, chain: bridgeChainFrom as any },
          to: { 
            chain: bridgeChainTo as any, 
            recipientAddress: recipient as `0x${string}`,
            useForwarder: true, // MUST be inside 'to' per Arc Docs
          },
          amount,
          ...(kitKey ? { config: { kitKey } as any } : {}),
        })
      } else {
        // DEMO mode simulation
        await new Promise((r) => setTimeout(r, 2000))
        bridgeStore.setStep('bridge_burn')
        if (backendTxId) bridgeTxService.updateStatus(backendTxId, 'BURNING').catch(() => { })
        await new Promise((r) => setTimeout(r, 2000))
        bridgeStore.setStep('bridge_attest')
        if (backendTxId) bridgeTxService.updateStatus(backendTxId, 'ATTESTING').catch(() => { })
        await new Promise((r) => setTimeout(r, 5000))
        bridgeStore.setStep('bridge_mint')
        if (backendTxId) bridgeTxService.updateStatus(backendTxId, 'MINTING').catch(() => { })
        await new Promise((r) => setTimeout(r, 3000))

        // Fake BridgeResult for demo
        lastBridgeResult = {
          amount,
          state: 'success',
          steps: [
            { name: 'approve', state: 'success', txHash: '0x' + Math.random().toString(16).slice(2, 66) },
            { name: 'burn', state: 'success', txHash: '0x' + Math.random().toString(16).slice(2, 66) },
            { name: 'fetchAttestation', state: 'success', txHash: undefined },
            { name: 'mint', state: 'success', txHash: '0x' + Math.random().toString(16).slice(2, 66) },
          ],
          token: 'USDC',
          source: {},
          destination: {},
          config: undefined,
          provider: 'demo',
        } as unknown as BridgeResult
      }

      // Deregister listeners
      kit.off('bridge.approve', onBridgeApprove)
      kit.off('bridge.burn', onBridgeBurn)
      kit.off('bridge.fetchAttestation', onBridgeAttest)
      kit.off('bridge.mint', onBridgeMint)

      // Check if bridge itself failed (soft error)
      if (lastBridgeResult.state === 'error') {
        throw new Error(
          lastBridgeResult.steps?.find((s) => s.state === 'error')?.errorMessage ??
          'Bridge transfer failed'
        )
      }

      const mintTxHash = extractBridgeTxHash(lastBridgeResult, 'mint')
      const burnTxHash = extractBridgeTxHash(lastBridgeResult, 'burn')

      bridgeStore.updateStepStatus('bridge', {
        completed: true,
        txHash: mintTxHash ?? burnTxHash,
        attestTime: Date.now(),
      })

      // Sync backend with bridge hashes
      if (backendTxId) {
        const approveTxHash = extractBridgeTxHash(lastBridgeResult, 'approve')
        bridgeTxService
          .updateStatus(backendTxId, destToken !== 'USDC' ? 'SWAPPING_DEST' : 'COMPLETED', {
            approveTxHash,
            burnTxHash,
            mintTxHash,
            stepsJson: lastBridgeResult.steps
          })
          .catch((e) => console.warn('[Bridge] Status sync failed:', e))
      }

      // -----------------------------------------------------------------------
      // STEP 3: Destination Swap  (skip if dest token is USDC)
      // Spec: kit.swap({ from: { adapter, chain: toChain }, tokenIn: 'USDC', tokenOut: destToken, amountIn })
      // -----------------------------------------------------------------------
      if (destToken.toUpperCase() !== 'USDC') {
        bridgeStore.setStep('dest_swap_approve')
        const receivedAmount = lastBridgeResult?.amount ?? amount

        if (adapter) {
          // Real SDK call
          const destSwapResult = await kit.swap({
            from: { adapter, chain: swapChainTo as any },
            tokenIn: 'USDC',
            tokenOut: destToken,
            amountIn: receivedAmount,
            ...(kitKey ? { config: { kitKey } as any } : {}),
          })

          bridgeStore.setStep('dest_swap_execute')
          bridgeStore.updateStepStatus('destSwap', {
            completed: true,
            txHash: destSwapResult.txHash,
          })

          if (backendTxId) {
            bridgeTxService
              .updateStatus(backendTxId, 'COMPLETED', { swapDestTxHash: destSwapResult.txHash })
              .catch((e) => console.warn('[Bridge] Status sync failed:', e))
          }
        } else {
          // DEMO mode
          console.log(`[SDK SIM] Approving USDC for destination swap...`)
          await new Promise((r) => setTimeout(r, 2000))
          bridgeStore.setStep('dest_swap_execute')
          console.log(`[SDK SIM] Swapping USDC → ${destToken} on ${toChain}...`)
          await new Promise((r) => setTimeout(r, 3000))

          const demoTxHash = '0x' + Math.random().toString(16).slice(2, 66)
          bridgeStore.updateStepStatus('destSwap', { completed: true, txHash: demoTxHash })

          if (backendTxId) {
            bridgeTxService
              .updateStatus(backendTxId, 'COMPLETED', { swapDestTxHash: demoTxHash })
              .catch((e) => console.warn('[Bridge] Status sync failed:', e))
          }
        }
      } else {
        bridgeStore.updateStepStatus('destSwap', { completed: true })
      }

      // -----------------------------------------------------------------------
      // SUCCESS
      // -----------------------------------------------------------------------
      bridgeStore.setStep('success')
      useBridgeStore.setState({ endTime: Date.now() })
      queryClient.invalidateQueries({ queryKey: ['bridge', 'history'] })
    } catch (error: any) {
      console.error('[Bridge] Flow failed:', error)
      bridgeStore.setStep('error')
      bridgeStore.setMetadata({  }) // Just to keep setEndTime consistent
      useBridgeStore.setState({ endTime: Date.now() })

      // Map error to the step that failed
      const failedStep = bridgeStore.currentStep
      if (failedStep.startsWith('source_swap')) {
        bridgeStore.updateStepStatus('sourceSwap', { error: error.message })
      } else if (failedStep.startsWith('bridge')) {
        bridgeStore.updateStepStatus('bridge', { error: error.message })
      } else if (failedStep.startsWith('dest_swap')) {
        bridgeStore.updateStepStatus('destSwap', { error: error.message })
      }

      // Sync backend
      if (backendTxId) {
        bridgeTxService
          .updateStatus(backendTxId, 'FAILED', { errorMessage: error.message })
          .catch((e) => console.warn('[Bridge] Status sync failed:', e))
      }

      // Persist BridgeResult for retry via kit.retryBridge()
      const burnTxHash = lastBridgeResult
        ? extractBridgeTxHash(lastBridgeResult, 'burn')
        : undefined

      TransactionRecovery.save({
        id: backendTxId ?? `local-${Date.now()}`,
        type: 'bridge',
        status: failedStep === 'bridge_mint' ? 'pending_mint' : 'failed',
        txData: {
          txId: backendTxId,
          sourceToken,
          destToken,
          amount,
          fromChain,
          toChain,
          recipient,
          failedStep,
          burnTxHash,
          // Serialise BridgeResult so retryBridge() can reconstruct it
          bridgeResult: lastBridgeResult
            ? JSON.parse(JSON.stringify(lastBridgeResult, (_, v) => typeof v === 'bigint' ? v.toString() : v))
            : null,
        },
        createdAt: Date.now(),
        lastAttemptAt: Date.now(),
        attemptCount: 1,
        error: error.message,
      })
    }
  }

  return { executeBridgeFlow }
}
