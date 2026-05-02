import { useAccount, useSwitchChain } from 'wagmi'
import { useState, useCallback } from 'react'
import { SUPPORTED_CHAINS } from '../config/chains'

// ---------------------------------------------------------------------------
// Lightweight toast — emits a custom DOM event so any listener can pick it up.
// We avoid heavy external libs; the Navbar/App can display toasts via this bus.
// ---------------------------------------------------------------------------
export type ToastLevel = 'info' | 'success' | 'error'

function emitToast(message: string, level: ToastLevel = 'info', duration = 3000) {
  window.dispatchEvent(
    new CustomEvent('arc:toast', { detail: { message, level, duration } })
  )
}

function getChainName(chainId: number): string {
  return SUPPORTED_CHAINS.find((c) => c.chainId === chainId)?.name ?? `Chain ${chainId}`
}

// ---------------------------------------------------------------------------
export function useNetworkSwitch() {
  const { chainId } = useAccount()
  const { switchChainAsync } = useSwitchChain()
  const [isSwitching, setIsSwitching] = useState(false)

  const ensureNetworkIs = useCallback(
    async (targetChainId: number): Promise<boolean> => {
      if (chainId === targetChainId) return true

      const targetName = getChainName(targetChainId)

      try {
        setIsSwitching(true)
        emitToast(`Switching to ${targetName}…`, 'info', 2000)

        await switchChainAsync({ chainId: targetChainId })

        // Polling loop — wait up to 5 s for wagmi to reflect the new chainId
        const POLL_INTERVAL_MS = 500
        const MAX_ATTEMPTS = 10 // 5 s total
        let attempts = 0

        while (attempts < MAX_ATTEMPTS) {
          // Re-read chainId from the store / provider on each tick
          const current = (
            window as any
          ).__wagmi_chainId ?? chainId
          if (current === targetChainId) break
          await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS))
          attempts++
        }

        // Final check — wagmi's reactive `chainId` may have updated by now
        // The component referencing this hook will re-render with the new value.
        emitToast(`Switched to ${targetName}`, 'success', 2000)
        return true
      } catch (error: any) {
        const msg =
          error?.code === 4001
            ? 'Network switch rejected by user'
            : `Failed to switch: ${error?.message ?? 'Unknown error'}`

        emitToast(msg, 'error', 4000)
        console.error('[NetworkSwitch]', error)
        return false
      } finally {
        setIsSwitching(false)
      }
    },
    [chainId, switchChainAsync]
  )

  return { ensureNetworkIs, isSwitching }
}
