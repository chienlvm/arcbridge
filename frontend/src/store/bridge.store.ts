import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type BridgeStep = 
  | 'idle'
  | 'source_swap_approve'
  | 'source_swap_execute'
  | 'bridge_approve'
  | 'bridge_burn'
  | 'bridge_attest'
  | 'bridge_mint'
  | 'dest_swap_approve'
  | 'dest_swap_execute'
  | 'success'
  | 'error'

export interface BridgeMetadata {
  sourceToken: string
  destToken: string
  amount: string
  fromChain: string
  toChain: string
  recipient: string
  backendTxId?: string // ID từ backend sau POST /bridge/tx
}

interface BridgeState {
  currentStep: BridgeStep
  steps: {
    sourceSwap: { completed: boolean; txHash?: string; error?: string }
    bridge: { completed: boolean; txHash?: string; error?: string; attestTime?: number }
    destSwap: { completed: boolean; txHash?: string; error?: string }
  }
  metadata: BridgeMetadata
  estimatedTotalTime: number // seconds
  startTime?: number
  endTime?: number

  setStep: (step: BridgeStep) => void
  setStartTime: (time: number) => void
  setMetadata: (metadata: Partial<BridgeMetadata>) => void
  updateStepStatus: (stepKey: 'sourceSwap' | 'bridge' | 'destSwap', status: any) => void
  reset: () => void
}

const DEFAULT_METADATA: BridgeMetadata = {
  sourceToken: '',
  destToken: '',
  amount: '',
  fromChain: '',
  toChain: '',
  recipient: '',
}

export const useBridgeStore = create<BridgeState>()(
  persist(
    (set) => ({
      currentStep: 'idle',
      steps: {
        sourceSwap: { completed: false },
        bridge: { completed: false },
        destSwap: { completed: false },
      },
      metadata: DEFAULT_METADATA,
      estimatedTotalTime: 0,

      setStep: (step: BridgeStep) => set({ currentStep: step }),

      setStartTime: (time: number) => set({ startTime: time }),

      setMetadata: (partial: Partial<BridgeMetadata>) =>
        set((state) => ({
          metadata: { ...state.metadata, ...partial },
        })),

      updateStepStatus: (stepKey, status) =>
        set((state) => ({
          steps: {
            ...state.steps,
            [stepKey]: { ...state.steps[stepKey], ...status },
          },
        })),

      reset: () =>
        set({
          currentStep: 'idle',
          steps: {
            sourceSwap: { completed: false },
            bridge: { completed: false },
            destSwap: { completed: false },
          },
          metadata: DEFAULT_METADATA,
          startTime: undefined,
          endTime: undefined,
        }),
    }),
    { name: 'bridge-store' }
  )
)
