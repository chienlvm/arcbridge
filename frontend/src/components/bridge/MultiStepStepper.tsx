import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, Loader2, AlertCircle, Clock, ArrowRight, Zap } from 'lucide-react'
import { useBridgeStore, BridgeStep } from '../../store/bridge.store'
import { SUPPORTED_CHAINS } from '../../config/chains'

interface StepConfig {
  id: 'sourceSwap' | 'bridge' | 'destSwap'
  label: string
  description: string
  estimatedSeconds: number
}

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

const BRIDGE_STEPS: StepConfig[] = [
  { id: 'sourceSwap', label: 'Source Swap', description: 'Exchange to USDC', estimatedSeconds: 30 },
  { id: 'bridge', label: 'Cross-Chain Bridge', description: 'CCTP Burn & Mint', estimatedSeconds: 180 },
  { id: 'destSwap', label: 'Destination Swap', description: 'Exchange to Target Asset', estimatedSeconds: 30 },
]

// ---------------------------------------------------------------------------
// Full description map — one message per BridgeStep
// Matches spec: Approve(Token)→Swap→Approve(USDC)→Burn→Attesting→Mint→Approve(USDC)→Swap
// ---------------------------------------------------------------------------
const STEP_DESCRIPTIONS: Record<BridgeStep, { title: string; detail: string }> = {
  idle: { title: 'Ready', detail: 'Waiting to start...' },
  source_swap_approve: { title: 'Approve Token', detail: 'Allow the protocol to spend your source token for the swap.' },
  source_swap_execute: { title: 'Swapping to USDC', detail: 'Exchanging your token to USDC on the source chain.' },
  bridge_approve: { title: 'Approve USDC', detail: 'Allow the CCTP bridge contract to access your USDC.' },
  bridge_burn: { title: 'Burning USDC', detail: 'Burning USDC on the source chain — this locks the tokens for the transfer.' },
  bridge_attest: { title: 'Circle Attestation', detail: 'Waiting for Circle\'s attestation service to verify the burn (~20s fast / ~13m slow).' },
  bridge_mint: { title: 'Minting on Destination', detail: 'Minting USDC on the destination chain. Finality is nearly instant on Arc Network.' },
  dest_swap_approve: { title: 'Approve USDC', detail: 'Allow the DEX contract to access your USDC for the destination swap.' },
  dest_swap_execute: { title: 'Swapping to Target', detail: 'Exchanging USDC to your desired destination token.' },
  success: { title: 'Transfer Complete ✓', detail: 'Your assets have arrived safely on the destination chain.' },
  error: { title: 'Transfer Failed', detail: 'Something went wrong. You can retry below or contact support.' },
}

// ---------------------------------------------------------------------------
function formatTime(sec: number) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

// ---------------------------------------------------------------------------
export function MultiStepStepper({ onRetry }: { onRetry?: () => void }) {
  const { currentStep, steps, startTime, endTime, metadata, reset } = useBridgeStore()
  const [elapsedSeconds, setElapsedSeconds] = useState(0)

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>
    const isActive =
      currentStep !== 'idle' &&
      currentStep !== 'success' &&
      currentStep !== 'error'

    // Calculation logic
    const calculate = () => {
      const now = (currentStep === 'success' || currentStep === 'error') && endTime
        ? endTime
        : Date.now()

      if (startTime) {
        setElapsedSeconds(Math.floor((now - startTime) / 1000))
      }
    }

    calculate()

    if (isActive) {
      interval = setInterval(calculate, 1000)
    }
    return () => clearInterval(interval)
  }, [currentStep, startTime, endTime])

  const getStepStatus = (stepId: 'sourceSwap' | 'bridge' | 'destSwap') => {
    if (steps[stepId]?.error) return 'error'
    if (steps[stepId]?.completed) return 'completed'
    if (stepId === 'sourceSwap' && currentStep.startsWith('source_swap')) return 'active'
    if (stepId === 'bridge' && currentStep.startsWith('bridge')) return 'active'
    if (stepId === 'destSwap' && currentStep.startsWith('dest_swap')) return 'active'
    return 'pending'
  }

  const completedCount = Object.values(steps).filter((s) => s.completed).length
  const progressPct = (completedCount / BRIDGE_STEPS.length) * 100

  const { title, detail } = STEP_DESCRIPTIONS[currentStep] ?? STEP_DESCRIPTIONS.idle

  // Tx hash for the current active phase
  const activeTxHash =
    currentStep.startsWith('source_swap') ? steps.sourceSwap.txHash :
      currentStep.startsWith('bridge') ? (steps.bridge.txHash) :
        currentStep.startsWith('dest_swap') ? steps.destSwap.txHash :
          undefined

  const getExplorerUrl = (txHash: string) => {
    // If we are at burn step, show source explorer. If mint, show destination.
    if (currentStep === 'bridge_burn' || currentStep === 'bridge_approve' || currentStep.startsWith('source_swap')) {
      const sourceChainDef = SUPPORTED_CHAINS.find(c => c.id === metadata.fromChain);
      const baseUrl = sourceChainDef?.network.blockExplorers?.default.url;
      return baseUrl ? `${baseUrl}/tx/${txHash}` : `https://testnet.arcscan.app/tx/${txHash}`;
    }
    return `https://testnet.arcscan.app/tx/${txHash}`;
  }

  return (
    <div className="space-y-8 py-4">
      {/* ── Stepper nodes ── */}
      <div className="relative">
        {/* Background track */}
        <div className="absolute top-5 left-0 right-0 h-0.5 bg-white/5" />

        {/* Animated progress fill */}
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="absolute top-5 left-0 h-0.5 bg-arc-gradient z-10"
        />

        <div className="flex justify-between relative z-20">
          {BRIDGE_STEPS.map((step, idx) => {
            const status = getStepStatus(step.id)
            return (
              <div key={step.id} className="flex flex-col items-center gap-3">
                <motion.div
                  initial={false}
                  animate={{
                    scale: status === 'active' ? 1.12 : 1,
                    backgroundColor:
                      status === 'completed' ? '#22C55E' :
                        status === 'active' ? '#2563EB' :
                          status === 'error' ? '#EF4444' :
                            '#1F2937',
                  }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white shadow-lg"
                >
                  {status === 'completed' ? (
                    <Check className="w-5 h-5" />
                  ) : status === 'active' ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : status === 'error' ? (
                    <AlertCircle className="w-5 h-5" />
                  ) : (
                    <span className="text-sm font-bold">{idx + 1}</span>
                  )}
                </motion.div>

                <div className="text-center max-w-[80px]">
                  <div className={`text-xs font-bold uppercase tracking-wider mb-0.5 ${status === 'active' ? 'text-primary-light' :
                      status === 'completed' ? 'text-green-400' :
                        'text-gray-500'
                    }`}>
                    {step.label}
                  </div>
                  <div className="text-[10px] text-gray-600">~{step.estimatedSeconds}s</div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Current step detail card ── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="glass-panel p-6 border-primary/20 bg-primary/5"
        >
          <div className="flex justify-between items-start mb-3">
            <div className="flex-1 pr-4">
              <h3 className="text-base font-bold text-white mb-1">{title}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{detail}</p>
            </div>

            {/* Elapsed timer */}
            {currentStep !== 'idle' && currentStep !== 'success' && (
              <div className="flex-shrink-0 flex items-center gap-1.5 text-xs font-mono text-primary-light bg-primary/10 px-3 py-1.5 rounded-full">
                <Clock className="w-3 h-3" />
                {formatTime(elapsedSeconds)}
              </div>
            )}
          </div>

          {/* Tx hash badge (if available) */}
          {activeTxHash && (
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[10px] text-gray-500 uppercase tracking-wider">Tx</span>
              <a
                href={getExplorerUrl(activeTxHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono text-primary-light hover:underline truncate max-w-[260px]"
              >
                {activeTxHash}
              </a>
            </div>
          )}

          {/* Attestation note */}
          {currentStep === 'bridge_attest' && (
            <div className="mt-3 flex items-center gap-2 text-xs text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 rounded-lg px-3 py-2">
              <Zap className="w-3.5 h-3.5 flex-shrink-0" />
              Circle CCTP FAST mode: ~20 seconds. Please keep this tab open.
            </div>
          )}

          {/* Success */}
          {currentStep === 'success' && (
            <div className="space-y-4">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="mt-4 p-4 bg-green-500/10 border border-green-500/20 rounded-xl flex items-center gap-4"
              >
                <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center text-white">
                  <Check className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="font-bold text-green-400">Transfer Complete!</div>
                  <div className="text-xs text-green-500/70 mt-0.5">
                    {metadata.amount} {metadata.sourceToken} → {metadata.destToken} on {CHAIN_DISPLAY_NAMES[metadata.toChain] || metadata.toChain}
                  </div>
                </div>
                {steps.bridge.txHash && (
                  <a
                    href={`https://testnet.arcscan.app/tx/${steps.bridge.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-green-400 hover:underline flex items-center gap-1 flex-shrink-0"
                  >
                    View on Explorer <ArrowRight className="w-3 h-3" />
                  </a>
                )}
              </motion.div>

              <div className="flex gap-4">
                <button
                  onClick={reset}
                  className="flex-1 py-4 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold text-sm transition-all border border-white/10 flex items-center justify-center gap-2"
                >
                  Start New Transfer
                </button>
              </div>
            </div>
          )}

          {/* Error */}
          {currentStep === 'error' && (
            <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-4">
              <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center text-white">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <div className="font-bold text-red-400">Transfer Failed</div>
                <div className="text-xs text-red-500/70 mt-0.5">
                  {steps.sourceSwap.error ?? steps.bridge.error ?? steps.destSwap.error ?? 'An unexpected error occurred.'}
                </div>
              </div>
              <button
                onClick={onRetry}
                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-xs font-bold transition-colors flex-shrink-0"
              >
                Retry
              </button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ── Time summary row ── */}
      <div className="flex justify-between text-xs text-gray-600 px-1">
        <span>Elapsed: {formatTime(elapsedSeconds)}</span>
        <span>Est. Total: ~{formatTime(BRIDGE_STEPS.reduce((a, s) => a + s.estimatedSeconds, 0))}</span>
      </div>
    </div>
  )
}
