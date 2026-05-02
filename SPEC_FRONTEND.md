# SPEC_FRONTEND — UI/UX & Architecture
**Version:** 1.0  
**Date:** 2026-04-30  
**Stack:** React · TypeScript · TailwindCSS · Framer Motion · Arc App Kit  
**Tham chiếu:** MASTER_SPEC_v3_ARC_Network.md

---

## 1. TỔNG QUAN

Frontend của dự án là một Single Page Application (SPA) xây dựng trên nền tảng React, giao tiếp với Smart Contract thông qua `wagmi` / `viem` và thực hiện các nghiệp vụ Bridge thông qua **Arc App Kit SDK**.

Mục tiêu chính: Cung cấp trải nghiệm mượt mà, "wow" ngay từ cái nhìn đầu tiên với phong cách hiện đại, tối giản và cao cấp chuẩn của một giao thức Layer 1 thế hệ mới.

---

## 2. THIẾT KẾ & UI/UX (Arc Network Style)

Giao diện được thiết kế tinh tế và độc bản, bám sát hoàn toàn vào DNA thương hiệu của **Circle / Arc Network**:

### 2.1 Design System & Aesthetics
- **Theme chủ đạo:** Sleek Dark Mode (Mặc định). Tone nền xám đen/midnight blue (`#0A0B10`) mang lại cảm giác không gian và công nghệ cao.
- **Màu nhấn (Primary):** Xanh dương sáng mang phong cách Arc/Circle (`#2563EB` đến `#3B82F6`) kết hợp gradient tinh tế.
- **Vật liệu (Materials):** Sử dụng **Glassmorphism** cho các panel (Bridge, Messenger) — nền bán trong suốt, viền mỏng 1px glow nhẹ (`border-white/10`), blur background để tạo chiều sâu.
- **Typography:** Sử dụng phông chữ không chân hiện đại (Ví dụ: **Inter** hoặc **Outfit**) cho cảm giác sạch, kỹ thuật số và dễ đọc số liệu.

### 2.2 Animations & Trải nghiệm (Framer Motion)
- **Micro-animations:** Mọi tương tác (hover nút, mở dropdown chọn chain, chuyển tab) đều phải có animation mượt mà (spring animation).
- **Progress Tracking:** Khi thực hiện Bridge (gồm 4 bước), sử dụng thanh tiến trình (stepper) có animation mạch nước chạy dọc hoặc ngang để thể hiện dòng chảy của token.
- **Data Loading:** Thay vì spinner nhàm chán, dùng skeleton loading với hiệu ứng shimmer mượt mà.

---

## 3. CẤU TRÚC THƯ MỤC

```text
src/
├── assets/            # Hình ảnh, icons, logo (SVG)
├── components/        
│   ├── common/        # Nút bấm, Input, Modal, Toast (UI Kit dùng chung)
│   ├── layout/        # Navbar, Footer, PageWrapper
│   ├── bridge/        # TokenSelect, ChainSelect, FeeBreakdown, Stepper
│   └── messenger/     # TiptapEditor, InboxList, MessageDetail
├── config/            # Cấu hình chains (Arc, Ethereum...), App Kit config
├── hooks/             # Custom hooks (useBridge, useWebSockets, useTokenBalance)
├── pages/             # Landing, Bridge, Messenger
├── services/          # Gọi API Backend (axios/fetch), IPFS upload
├── store/             # Zustand store (UI state, current user context)
├── styles/            # index.css (Tailwind directive, global CSS variables)
├── types/             # TypeScript interfaces & types
├── utils/             # Format tiền tệ, format địa chỉ, xử lý decimals
└── App.tsx            # Routing & Provider Wrapper
```

---

## 4. TÍCH HỢP ARC APP KIT & WEB3

### 4.1 Cấu hình Wagmi & Chains
Arc Network Testnet (5042002) được cấu hình làm chain ưu tiên cùng với các chain phổ biến khác (Ethereum, Base, Arbitrum...).

```typescript
// src/config/chains.ts
import { defineChain } from 'viem';

export const arcTestnet = defineChain({
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.testnet.arc.network'] } },
  blockExplorers: { default: { name: 'ArcScan', url: 'https://testnet.arcscan.app' } },
});
```

### 4.2 Triển khai Bridge & Swap Flow
Hệ thống sử dụng đồng thời `kit.bridge()` và `kit.swap()` từ `@circle-fin/app-kit`.

- **Với USDC:** Chạy trực tiếp `kit.bridge()`.
- **Với các token khác (EURC, USYC, ...):** Chạy quy trình 3 bước:
  1. `kit.swap()` trên Source Chain để lấy USDC.
  2. `kit.bridge()` USDC từ Source Chain sang Arc Network.
  3. `kit.swap()` trên Arc Network để lấy token đích mong muốn.

- Flow UI phải map chính xác với trạng thái của SDK:
  - Approve (Token) -> Swap -> Approve (USDC) -> Burn -> Attesting -> Mint -> Approve (USDC) -> Swap.

---

## 5. QUẢN LÝ TRẠNG THÁI VÀ DỮ LIỆU (STATE MANAGEMENT)

- **Global UI State:** Sử dụng **Zustand** (ví dụ: trạng thái mở modal, theme, active tab).
- **Server State & Caching:** Sử dụng **React Query** (`@tanstack/react-query`) để fetch lịch sử Bridge, danh sách Message, và polling Stats từ Backend. 
- **Real-time Updates:** Sử dụng **WebSocket** kết nối với Backend để lắng nghe sự kiện (VD: Bridge đã hoàn tất, có tin nhắn mới). Cập nhật thẳng vào cache của React Query.

---

## 5.5 MULTI-STEP SWAP UI STATE MACHINE (Swap-Bridge-Swap)

### 5.5.1 State Diagram

```
IDLE
  ↓
SOURCE_SWAP_PENDING ──(User Click Start)──→ SOURCE_SWAP_APPROVING
  ↓
SOURCE_SWAP_APPROVED ──(Auto proceed)──→ SOURCE_SWAP_EXECUTING
  ↓
SOURCE_SWAP_COMPLETED ──→ BRIDGE_APPROVING ──→ BRIDGE_BURNING
  ↓
BRIDGE_ATTESTING ──→ BRIDGE_MINTING ──→ BRIDGE_COMPLETED
  ↓
DEST_SWAP_PENDING ──→ DEST_SWAP_APPROVING ──→ DEST_SWAP_EXECUTING
  ↓
DEST_SWAP_COMPLETED
  ↓
TRANSACTION_SUCCESS

(Any step) ──ERROR──→ TRANSACTION_FAILED ──[Retry Button]──→ recover step
```

### 5.5.2 UI Display per Step

```typescript
// src/store/bridge.store.ts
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

interface BridgeState {
  currentStep: BridgeStep
  steps: {
    // Each step tracks: pending, completed, txHash, error
    sourceSwap: { completed: boolean; txHash?: string; error?: string }
    bridge: { completed: boolean; txHash?: string; error?: string; attestTime?: number }
    destSwap: { completed: boolean; txHash?: string; error?: string }
  }
  metadata: {
    sourceToken: string
    destToken: string
    amount: string
    fromChain: string
    toChain: string
  }
  estimatedTotalTime: number // seconds
  startTime?: number
}

export const useBridgeStore = create<BridgeState>()(
  persist(
    (set, get) => ({
      currentStep: 'idle',
      steps: {
        sourceSwap: { completed: false },
        bridge: { completed: false },
        destSwap: { completed: false },
      },
      metadata: { sourceToken: '', destToken: '', amount: '', fromChain: '', toChain: '' },
      estimatedTotalTime: 0,
      
      setStep: (step: BridgeStep) => set({ currentStep: step }),
      updateStepStatus: (stepKey: string, status: any) => 
        set(state => ({
          steps: {
            ...state.steps,
            [stepKey]: { ...state.steps[stepKey as keyof typeof state.steps], ...status }
          }
        })),
      reset: () => set({
        currentStep: 'idle',
        steps: { sourceSwap: { completed: false }, bridge: { completed: false }, destSwap: { completed: false } },
        metadata: { sourceToken: '', destToken: '', amount: '', fromChain: '', toChain: '' },
        startTime: undefined,
      })
    }),
    { name: 'bridge-store' }
  )
)
```

### 5.5.3 Stepper Component

```typescript
// src/components/bridge/MultiStepStepper.tsx

interface StepConfig {
  id: string
  label: string
  description: string
  icon: React.ReactNode
  estimatedSeconds: number
}

const BRIDGE_STEPS: StepConfig[] = [
  { id: 'source_swap', label: 'Source Swap', description: 'Swap to USDC', icon: <SwapIcon />, estimatedSeconds: 30 },
  { id: 'bridge', label: 'Bridge', description: 'CCTP Transfer', icon: <BridgeIcon />, estimatedSeconds: 30 },
  { id: 'dest_swap', label: 'Dest Swap', description: 'Swap to EURC', icon: <SwapIcon />, estimatedSeconds: 30 },
]

export function MultiStepStepper() {
  const { currentStep, steps, estimatedTotalTime, startTime } = useBridgeStore()
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  
  useEffect(() => {
    if (!startTime) return
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [startTime])

  const getStepStatus = (stepId: string) => {
    if (steps[stepId as keyof typeof steps]?.completed) return 'completed'
    if (currentStep.includes(stepId)) return 'active'
    return 'pending'
  }

  return (
    <div className="w-full space-y-6">
      {/* Progress Bar */}
      <div className="relative">
        <div className="flex justify-between">
          {BRIDGE_STEPS.map((step, idx) => (
            <div key={step.id} className="flex flex-col items-center flex-1">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                getStepStatus(step.id) === 'completed' ? 'bg-green-500' :
                getStepStatus(step.id) === 'active' ? 'bg-blue-500 animate-pulse' :
                'bg-gray-600'
              }`}>
                {getStepStatus(step.id) === 'completed' ? <CheckIcon /> : <span>{idx + 1}</span>}
              </div>
              <span className="text-xs mt-2 font-medium">{step.label}</span>
              <span className="text-xs text-gray-400">~{step.estimatedSeconds}s</span>
            </div>
          ))}
        </div>
        
        {/* Connecting Line */}
        <div className="absolute top-5 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 via-purple-500 to-transparent" 
             style={{ width: `${(elapsedSeconds / estimatedTotalTime) * 100}%` }} />
      </div>

      {/* Current Step Details */}
      <div className="bg-white/5 backdrop-blur border border-white/10 rounded-lg p-4">
        <h3 className="text-lg font-semibold mb-2">{BRIDGE_STEPS[getStepIndex(currentStep)]?.label}</h3>
        <p className="text-sm text-gray-400">{BRIDGE_STEPS[getStepIndex(currentStep)]?.description}</p>
        
        {currentStep.includes('error') && (
          <div className="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded text-red-300 text-sm">
            ⚠️ Transfer failed. Click "Retry" to recover.
          </div>
        )}
      </div>

      {/* Time Remaining */}
      <div className="flex justify-between text-xs text-gray-400">
        <span>Elapsed: {formatTime(elapsedSeconds)}</span>
        <span>Est. Total: {formatTime(estimatedTotalTime)}</span>
      </div>
    </div>
  )
}
```

### 5.5.4 Step Execution Logic

```typescript
// src/hooks/useBridgeFlow.ts

export function useBridgeFlow() {
  const { kit } = useContext(AppKitContext)
  const bridgeStore = useBridgeStore()
  const queryClient = useQueryClient()

  const executeBridgeFlow = async (config: BridgeFlowConfig) => {
    const { sourceToken, destToken, amount, fromChain, toChain, recipient } = config
    
    try {
      // Step 1: Source Swap (if needed)
      if (sourceToken !== 'USDC') {
        bridgeStore.setStep('source_swap_approve')
        await kit.swap({
          from: sourceToken,
          to: 'USDC',
          chain: fromChain,
          amount,
        })
        
        bridgeStore.updateStepStatus('sourceSwap', { 
          completed: true, 
          txHash: lastTxHash 
        })
      }

      // Step 2: Bridge USDC
      bridgeStore.setStep('bridge_approve')
      const bridgeResult = await kit.bridge({
        from: { chain: fromChain, token: 'USDC' },
        to: { chain: toChain, token: 'USDC' },
        amount,
        speed: 'FAST',
        recipient,
      })

      bridgeStore.updateStepStatus('bridge', { 
        completed: true, 
        txHash: bridgeResult.txHash,
        attestTime: bridgeResult.attestationTime 
      })

      // Step 3: Destination Swap (if needed)
      if (destToken !== 'USDC') {
        bridgeStore.setStep('dest_swap_approve')
        await kit.swap({
          from: 'USDC',
          to: destToken,
          chain: toChain,
          amount: bridgeResult.receivedAmount,
        })
        
        bridgeStore.updateStepStatus('destSwap', { 
          completed: true, 
          txHash: lastTxHash 
        })
      }

      bridgeStore.setStep('success')
      
      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['bridge', 'history'] })
      
    } catch (error) {
      bridgeStore.setStep('error')
      bridgeStore.updateStepStatus(getCurrentStepKey(), { error: error.message })
      
      // Save state for recovery
      sessionStorage.setItem(`bridge-recovery-${Date.now()}`, JSON.stringify(bridgeStore.getState()))
    }
  }

  return { executeBridgeFlow }
}
```

---

## 6. CÁC COMPONENT CHÍNH

### 6.1 Landing Page (`/`)
- Cần gây ấn tượng mạnh. Hero section có background network lưới hoặc hiệu ứng particles.
- Hiện Live Stats (Total Volume, TXs) tự động nhảy số thông qua WebSocket.

### 6.2 Bridge & Swap Panel (`/token`)
- Khung Glassmorphism chính giữa màn hình.
- **Token Selection:** Dropdown cho phép chọn USDC (mặc định), EURC, USYC, USDT, DAI, NATIVE.
- Input nhập Amount chữ to, font monospace hoặc bold dễ đọc. Hiển thị max balance của ví hiện tại.
- Dropdown chọn Chain có icon rõ ràng.
- **Bảng Fee Breakdown:** Tự động tính toán và hiển thị rõ ràng:
  - Swap fee & Slippage (nếu có)
  - App fee (nếu có)
  - CCTP fee
  - Gas estimation (Arc ~ $0.01)
  - Khối lượng nhận thực tế (You Receive).
- Bắt lỗi: Nếu số dư (Balance) không đủ trả cả Amount + Phí, disable nút Bridge và báo đỏ.

### 6.2.1 Wallet Network Switching Logic

```typescript
// src/hooks/useNetworkSwitch.ts

export function useNetworkSwitch() {
  const { chainId, switchChain } = useAccount()
  const { toast } = useToast()

  const ensureNetworkIs = async (targetChainId: number): Promise<boolean> => {
    if (chainId === targetChainId) {
      return true // Already on correct chain
    }

    try {
      toast.info(`Switching to ${getChainName(targetChainId)}...`, { duration: 2000 })
      
      await switchChain({ chainId: targetChainId })
      
      // Wait for network switch to complete
      let attempts = 0
      while (chainId !== targetChainId && attempts < 10) {
        await new Promise(resolve => setTimeout(resolve, 500))
        attempts++
      }

      if (chainId === targetChainId) {
        toast.success(`Switched to ${getChainName(targetChainId)}`, { duration: 2000 })
        return true
      } else {
        throw new Error('Network switch timeout')
      }
    } catch (error) {
      toast.error(`Failed to switch network: ${(error as Error).message}`, { duration: 4000 })
      return false
    }
  }

  return { ensureNetworkIs }
}
```

### 6.2.2 Bridge Initiation with Auto-Switch

```typescript
// src/components/bridge/BridgePanel.tsx

export function BridgePanel() {
  const { chainId } = useAccount()
  const { ensureNetworkIs } = useNetworkSwitch()
  const { executeBridgeFlow } = useBridgeFlow()
  const [fromChain, setFromChain] = useState('ethereum')
  const [toChain, setToChain] = useState('arc')
  const [amount, setAmount] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)

  const handleBridgeClick = async () => {
    setIsProcessing(true)

    try {
      // Step 1: Ensure on source chain
      const sourceChainId = CHAIN_ID_MAP[fromChain]
      const switched = await ensureNetworkIs(sourceChainId)
      
      if (!switched) {
        throw new Error('Failed to switch to source chain')
      }

      // Step 2: Execute bridge (multi-step flow)
      await executeBridgeFlow({
        sourceToken: selectedToken,
        destToken: selectedToken, // Can be different
        amount,
        fromChain,
        toChain,
        recipient: address!,
      })

      // Step 3: Auto-switch to Arc for verification (optional UX nicety)
      // setTimeout(() => ensureNetworkIs(ARC_CHAIN_ID), 2000)

    } catch (error) {
      logger.error('Bridge failed:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Chain Selection */}
      <div className="flex gap-4">
        <ChainSelector value={fromChain} onChange={setFromChain} label="From" />
        <ChainSelector value={toChain} onChange={setToChain} label="To" disabled={fromChain === toChain} />
      </div>

      {/* Amount Input */}
      <AmountInput 
        value={amount}
        onChange={setAmount}
        maxBalance={getBalance(selectedToken, fromChain)}
      />

      {/* Fee Breakdown */}
      <FeeBreakdown
        amount={amount}
        fromChain={fromChain}
        toChain={toChain}
        sourceToken={selectedToken}
      />

      {/* Bridge Button */}
      <button
        onClick={handleBridgeClick}
        disabled={isProcessing || !amount || chainId !== sourceChainId}
        className={`w-full py-3 font-semibold rounded-lg transition ${
          chainId !== sourceChainId 
            ? 'bg-orange-500 hover:bg-orange-600 text-white' 
            : 'bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-50'
        }`}
      >
        {chainId !== sourceChainId 
          ? `Switch to ${getChainName(sourceChainId)}` 
          : `Bridge ${selectedToken}`
        }
      </button>

      {/* Active Transaction */}
      {isProcessing && <MultiStepStepper />}
    </div>
  )
}
```

### 6.2.3 Slippage Management

```typescript
// src/hooks/useSlippage.ts

const DEFAULT_SLIPPAGE_TOLERANCE = 0.5 // 0.5%
const MAX_RECOMMENDED_SLIPPAGE = 5.0 // 5%
const CRITICAL_SLIPPAGE = 10.0 // 10%

export function useSlippage() {
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE_TOLERANCE)
  const [customSlippage, setCustomSlippage] = useState('')

  const getSlippageWarning = (): { level: 'info' | 'warning' | 'danger'; message: string } => {
    if (slippage > CRITICAL_SLIPPAGE) {
      return {
        level: 'danger',
        message: `⚠️ CRITICAL: ${slippage}% slippage is very high. You may receive far less tokens.`
      }
    }
    if (slippage > MAX_RECOMMENDED_SLIPPAGE) {
      return {
        level: 'warning',
        message: `⚠️ WARNING: ${slippage}% slippage is higher than recommended. Proceed with caution.`
      }
    }
    return {
      level: 'info',
      message: `Slippage tolerance: ${slippage}%`
    }
  }

  const validateAndSetSlippage = (value: number) => {
    if (value < 0.1) {
      setCustomSlippage('Min 0.1%')
      return false
    }
    if (value > 50) {
      setCustomSlippage('Max 50%')
      return false
    }
    setSlippage(value)
    setCustomSlippage('')
    return true
  }

  return { slippage, setSlippage: validateAndSetSlippage, getSlippageWarning, customSlippage }
}

// Component
export function SlippageSettings() {
  const { slippage, setSlippage, getSlippageWarning } = useSlippage()
  const warning = getSlippageWarning()

  return (
    <div className="space-y-3">
      <label className="text-sm font-medium">Slippage Tolerance</label>
      
      <div className="flex gap-2">
        {[0.5, 1.0, 2.0].map(val => (
          <button
            key={val}
            onClick={() => setSlippage(val)}
            className={`px-3 py-2 rounded text-sm font-medium transition ${
              slippage === val 
                ? 'bg-blue-500 text-white'
                : 'bg-white/10 text-gray-300 hover:bg-white/20'
            }`}
          >
            {val}%
          </button>
        ))}
        
        {/* Custom Input */}
        <input
          type="number"
          placeholder="Custom"
          value={slippage}
          onChange={(e) => setSlippage(parseFloat(e.target.value))}
          className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded text-sm text-white"
        />
      </div>

      {/* Warning */}
      <div className={`p-3 rounded text-sm ${
        warning.level === 'danger' ? 'bg-red-500/10 text-red-300' :
        warning.level === 'warning' ? 'bg-yellow-500/10 text-yellow-300' :
        'bg-blue-500/10 text-blue-300'
      }`}>
        {warning.message}
      </div>
    </div>
  )
}
```

### 6.3 Messenger Panel (`/zkmessenger`)
- Tích hợp **TipTap** làm Rich Text Editor để soạn thảo (hỗ trợ in đậm, nghiêng, code block).
- Nút đính kèm file: Khi chọn file -> hiển thị tiến trình upload lên IPFS (Pinata proxy qua backend).
- Nút Send: Nếu ví đang không nằm trên Arc Network -> Kích hoạt pop-up gọi `kit.bridge` để nạp 1 lượng nhỏ USDC làm fee -> Tự động chuyển mạng (switch network) sang Arc -> Ký giao dịch gửi tin.

### 6.3.1 Transaction Recovery (localStorage Strategy)

```typescript
// src/utils/transaction-recovery.ts

interface RecoveryData {
  id: string
  type: 'bridge' | 'message'
  status: 'pending_mint' | 'pending_confirmation' | 'failed'
  txData: any
  createdAt: number
  lastAttemptAt: number
  attemptCount: number
  error?: string
}

const RECOVERY_STORAGE_KEY = 'arc-bridge-recovery'
const RECOVERY_RETENTION_DAYS = 7

export class TransactionRecovery {
  static save(recovery: RecoveryData): void {
    const existing = this.getAll()
    existing.push(recovery)
    localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(existing))
  }

  static getAll(): RecoveryData[] {
    const data = localStorage.getItem(RECOVERY_STORAGE_KEY)
    if (!data) return []
    
    const items = JSON.parse(data) as RecoveryData[]
    const now = Date.now()
    
    // Remove stale entries (> 7 days)
    return items.filter(item => now - item.createdAt < RECOVERY_RETENTION_DAYS * 24 * 60 * 60 * 1000)
  }

  static getById(id: string): RecoveryData | undefined {
    return this.getAll().find(item => item.id === id)
  }

  static delete(id: string): void {
    const items = this.getAll().filter(item => item.id !== id)
    localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(items))
  }

  static async retry(id: string): Promise<boolean> {
    const recovery = this.getById(id)
    if (!recovery) return false

    try {
      if (recovery.type === 'bridge' && recovery.status === 'pending_mint') {
        // Call backend to retry mint
        const result = await api.post(`/bridge/tx/${recovery.txData.txId}/retry-mint`)
        if (result.status === 'completed') {
          this.delete(id)
          return true
        }
      }
      return false
    } catch (error) {
      recovery.attemptCount++
      recovery.lastAttemptAt = Date.now()
      recovery.error = (error as Error).message
      this.save(recovery)
      return false
    }
  }
}

// Hook
export function useTransactionRecovery() {
  const [recoveredTxs, setRecoveredTxs] = useState<RecoveryData[]>([])

  useEffect(() => {
    setRecoveredTxs(TransactionRecovery.getAll())
  }, [])

  const retryTransaction = async (id: string) => {
    const success = await TransactionRecovery.retry(id)
    if (success) {
      setRecoveredTxs(prev => prev.filter(tx => tx.id !== id))
    }
  }

  return { recoveredTxs, retryTransaction }
}
```

### 6.3.2 Recovery UI Banner

```typescript
// src/components/TransactionRecoveryBanner.tsx

export function TransactionRecoveryBanner() {
  const { recoveredTxs, retryTransaction } = useTransactionRecovery()
  const [isExpanded, setIsExpanded] = useState(true)

  if (recoveredTxs.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4 max-w-sm">
      <div className="flex gap-3">
        <AlertIcon className="flex-shrink-0 w-5 h-5 text-yellow-400 mt-0.5" />
        
        <div className="flex-1">
          <h3 className="font-semibold text-yellow-200 mb-2">
            {recoveredTxs.length} Incomplete Transfer{recoveredTxs.length > 1 ? 's' : ''}
          </h3>

          {isExpanded && (
            <div className="space-y-2 mb-3">
              {recoveredTxs.map(tx => (
                <div key={tx.id} className="text-sm text-yellow-100 space-y-1">
                  <p>
                    {tx.type === 'bridge' 
                      ? `Bridge: ${tx.txData.amount} ${tx.txData.token}`
                      : 'Message to ' + tx.txData.recipient?.slice(0, 6)}
                  </p>
                  <p className="text-xs text-yellow-300">Status: {tx.status} · Attempted {tx.attemptCount}x</p>
                  
                  <button
                    onClick={() => retryTransaction(tx.id)}
                    className="text-xs bg-yellow-600 hover:bg-yellow-700 px-2 py-1 rounded"
                  >
                    Retry {tx.type}
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs text-yellow-300 hover:text-yellow-200"
          >
            {isExpanded ? 'Collapse' : 'Expand'}
          </button>
        </div>

        <button
          onClick={() => setIsExpanded(false)}
          className="flex-shrink-0 text-yellow-400 hover:text-yellow-300"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
```

### 6.3.3 Real-time Updates with Debouncing

```typescript
// src/hooks/useRealtimeUpdates.ts

export function useRealtimeUpdates() {
  const queryClient = useQueryClient()
  const [wsConnected, setWsConnected] = useState(false)

  useEffect(() => {
    const ws = new WebSocket(
      `${process.env.REACT_APP_WS_URL}/ws?token=${getAuthToken()}`
    )

    ws.onopen = () => {
      console.log('✅ WebSocket connected')
      setWsConnected(true)

      // Subscribe to channels
      ws.send(JSON.stringify({
        type: 'subscribe',
        channel: 'stats:global',
        requestId: crypto.randomUUID(),
      }))

      ws.send(JSON.stringify({
        type: 'subscribe',
        channel: `messages:inbox:${userWallet}`,
        requestId: crypto.randomUUID(),
      }))
    }

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data)

      // Debounce frequent updates (stats every 1s max)
      const debounceKey = `ws-${message.type}`
      if (!lastUpdateTime[debounceKey] || Date.now() - lastUpdateTime[debounceKey] > 1000) {
        handleMessage(message)
        lastUpdateTime[debounceKey] = Date.now()
      }
    }

    ws.onerror = (error) => {
      console.error('WebSocket error:', error)
      setWsConnected(false)
    }

    ws.onclose = () => {
      console.log('WebSocket closed, reconnecting in 5s...')
      setWsConnected(false)
      setTimeout(() => {
        // Attempt reconnect
      }, 5000)
    }

    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close()
      }
    }
  }, [])

  const handleMessage = (msg: any) => {
    if (msg.type === 'bridge:update') {
      // Update bridge tx status in React Query cache
      queryClient.setQueryData(['bridge', msg.data.txId], prev => ({
        ...prev,
        status: msg.data.status,
        txHash: msg.data.txHash,
      }))

      // Broadcast to UI
      window.dispatchEvent(new CustomEvent('bridge-update', { detail: msg.data }))
    }

    if (msg.type === 'new_message') {
      // Invalidate inbox query to refetch
      queryClient.invalidateQueries({ queryKey: ['messages', 'inbox'] })

      // Toast notification
      showNotification({
        type: 'info',
        title: 'New Message',
        description: `From ${msg.data.sender.slice(0, 6)}...`,
        duration: 5000,
      })
    }

    if (msg.type === 'stats:update') {
      queryClient.setQueryData(['stats'], msg.data)
    }
  }

  return { wsConnected }
}
```

---

## 7. XỬ LÝ DỮ LIỆU ĐẶC THÙ (CRITICAL LIFT)

### 7.1 Xử lý USDC Decimals
Tuyệt đối không nhầm lẫn giữa Native USDC và ERC-20 USDC.
- **HIển thị UI:** Luôn coi USDC là 6 decimals (chuẩn ERC-20).
- Format số: Sử dụng hàm utility riêng để format: `1000000` (on-chain 6 dec) -> `"1.00" USDC`.

### 7.2 Error Recovery (Bridge)
- Trong trường hợp Burn thành công bên Source Chain nhưng quá trình Mint bên Destination Chain thất bại (do rớt mạng, hết gas forwarding), UI phải lưu trạng thái "Pending Mint" vào localStorage.
- Hiển thị cảnh báo màu Vàng cho User: "You have an incomplete transfer" kèm nút **[Retry Minting]** để gọi lại hàm recovery từ App Kit SDK.
### 7.3 Loading States & Skeleton Loaders

```typescript
// src/components/common/SkeletonLoader.tsx

interface SkeletonProps {
  width?: string
  height?: string
  circle?: boolean
  count?: number
}

export function SkeletonLoader({ width = 'w-full', height = 'h-4', circle = false, count = 1 }: SkeletonProps) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className={`${width} ${height} bg-gradient-to-r from-white/5 via-white/10 to-white/5 ${
            circle ? 'rounded-full' : 'rounded'
          } animate-shimmer`}
        />
      ))}
    </div>
  )
}

// Shimmer animation in CSS
// @keyframes shimmer {
//   0% { background-position: -1000px 0; }
//   100% { background-position: 1000px 0; }
// }
// .animate-shimmer {
//   animation: shimmer 2s infinite;
//   background-size: 1000px 100%;
// }

// Usage
export function BridgeHistorySkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="bg-white/5 rounded-lg p-4 space-y-2">
          <div className="flex justify-between">
            <SkeletonLoader width="w-20" height="h-4" />
            <SkeletonLoader width="w-24" height="h-4" />
          </div>
          <SkeletonLoader width="w-32" height="h-3" />
        </div>
      ))}
    </div>
  )
}

// Full Page Loading
export function PageLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header */}
      <SkeletonLoader width="w-64" height="h-8" />

      {/* Content Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="bg-white/5 rounded-lg p-6 space-y-4">
            <SkeletonLoader width="w-24" height="h-4" />
            <SkeletonLoader width="w-full" height="h-8" />
            <SkeletonLoader width="w-20" height="h-3" />
          </div>
        ))}
      </div>
    </div>
  )
}
```

### 7.4 Notification System (In-app + Optional Web Push)

```typescript
// src/store/notification.store.ts

export interface Notification {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  title: string
  description?: string
  duration?: number // ms, 0 = persistent
  actionLabel?: string
  actionHandler?: () => void
}

export const useNotificationStore = create<{
  notifications: Notification[]
  add: (notification: Omit<Notification, 'id'>) => void
  remove: (id: string) => void
}>((set) => ({
  notifications: [],
  
  add: (notification) => set((state) => ({
    notifications: [...state.notifications, {
      ...notification,
      id: crypto.randomUUID(),
    }],
  })),
  
  remove: (id) => set((state) => ({
    notifications: state.notifications.filter(n => n.id !== id),
  })),
}))

// Notification Component
export function NotificationContainer() {
  const { notifications, remove } = useNotificationStore()

  return (
    <div className="fixed top-4 right-4 space-y-2 max-w-md z-50">
      {notifications.map(notification => (
        <Notification
          key={notification.id}
          {...notification}
          onClose={() => remove(notification.id)}
        />
      ))}
    </div>
  )
}

function Notification({ id, type, title, description, duration = 5000, actionLabel, actionHandler, onClose }: Notification & { onClose: () => void }) {
  useEffect(() => {
    if (duration === 0) return // Persistent

    const timer = setTimeout(() => onClose(), duration)
    return () => clearTimeout(timer)
  }, [duration, onClose])

  const bgColor = {
    success: 'bg-green-500/10 border-green-500/30 text-green-300',
    error: 'bg-red-500/10 border-red-500/30 text-red-300',
    warning: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-300',
    info: 'bg-blue-500/10 border-blue-500/30 text-blue-300',
  }[type]

  const icon = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ',
  }[type]

  return (
    <div className={`${bgColor} border rounded-lg p-4 backdrop-blur`}>
      <div className="flex gap-3">
        <span className="flex-shrink-0 text-lg">{icon}</span>
        
        <div className="flex-1">
          <h4 className="font-semibold">{title}</h4>
          {description && <p className="text-sm opacity-90 mt-1">{description}</p>}
          
          {actionLabel && (
            <button
              onClick={actionHandler}
              className="text-sm font-medium mt-2 underline hover:opacity-75 transition"
            >
              {actionLabel}
            </button>
          )}
        </div>

        <button
          onClick={onClose}
          className="flex-shrink-0 opacity-50 hover:opacity-100 transition"
        >
          ✕
        </button>
      </div>
    </div>
  )
}

// Web Push Notification (opt-in)
export function useWebPushNotifications() {
  useEffect(() => {
    if (!('Notification' in window)) return

    if (Notification.permission === 'granted') {
      // Already granted
      return
    }

    if (Notification.permission !== 'denied') {
      // Ask for permission
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          console.log('Web push notifications enabled')
        }
      })
    }
  }, [])

  const sendNotification = (title: string, options?: NotificationOptions) => {
    if (Notification.permission === 'granted') {
      new Notification(title, options)
    }
  }

  return { sendNotification }
}
```

---

## 8. MOBILE RESPONSIVENESS & ADAPTIVE UX

### 8.1 Responsive Breakpoints

```typescript
// src/utils/responsive.ts

export const BREAKPOINTS = {
  xs: 0,      // Mobile
  sm: 640,    // Mobile landscape / Tablet small
  md: 768,    // Tablet
  lg: 1024,   // Desktop
  xl: 1280,   // Desktop large
  '2xl': 1536, // Desktop XL
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false)

  useEffect(() => {
    const media = window.matchMedia(query)
    if (media.matches !== matches) {
      setMatches(media.matches)
    }

    const listener = () => setMatches(media.matches)
    media.addListener(listener)
    return () => media.removeListener(listener)
  }, [matches, query])

  return matches
}

// Common hooks
export const useIsMobile = () => useMediaQuery(`(max-width: ${BREAKPOINTS.sm - 1}px)`)
export const useIsTablet = () => useMediaQuery(`(min-width: ${BREAKPOINTS.sm}px) and (max-width: ${BREAKPOINTS.md - 1}px)`)
export const useIsDesktop = () => useMediaQuery(`(min-width: ${BREAKPOINTS.lg}px)`)
```

### 8.2 Mobile-First Component Layout

```typescript
// src/components/BridgePanel.mobile.tsx

export function BridgePanelMobile() {
  const isMobile = useIsMobile()

  if (!isMobile) return <BridgePanelDesktop />

  return (
    <div className="flex flex-col gap-4 p-4 h-screen overflow-y-auto">
      {/* Sticky Header */}
      <div className="sticky top-0 z-10 bg-gradient-to-b from-black to-transparent pb-4">
        <h1 className="text-2xl font-bold">Bridge</h1>
      </div>

      {/* Full-width Sections */}
      <ChainSelector fullWidth label="From Chain" />
      <ChainSelector fullWidth label="To Chain" />

      <AmountInput fullWidth />

      {/* Fee Summary (Collapsible on mobile) */}
      <Accordion title="Fee Breakdown" defaultOpen={false}>
        <FeeBreakdown />
      </Accordion>

      {/* Button takes full width */}
      <button className="w-full py-4 rounded-lg font-semibold bg-blue-500 hover:bg-blue-600 sticky bottom-0">
        Bridge {selectedToken}
      </button>

      {/* History moves below on mobile */}
      <div className="mt-8">
        <h2 className="text-xl font-bold mb-4">Recent Bridges</h2>
        <BridgeHistory />
      </div>
    </div>
  )
}

// Tablet Layout (optimized for landscape)
export function BridgePanelTablet() {
  const isTablet = useIsTablet()

  if (!isTablet) return <BridgePanelDesktop />

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
      <div className="space-y-4">
        <ChainSelector label="From Chain" />
        <ChainSelector label="To Chain" />
        <AmountInput />
        <button className="w-full py-3 rounded-lg font-semibold bg-blue-500">
          Bridge {selectedToken}
        </button>
      </div>

      <div className="space-y-4">
        <FeeBreakdown />
        <BridgeHistory maxItems={3} />
      </div>
    </div>
  )
}
```

### 8.3 Touch-friendly UI

```typescript
// src/components/common/TouchButton.tsx

interface TouchButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm' | 'md' | 'lg'
}

export function TouchButton({ size = 'md', children, ...props }: TouchButtonProps) {
  const padding = {
    sm: 'px-3 py-2',
    md: 'px-4 py-3',
    lg: 'px-6 py-4',
  }[size]

  const minSize = {
    sm: 'min-h-[40px] min-w-[40px]',
    md: 'min-h-[48px] min-w-[48px]',
    lg: 'min-h-[56px] min-w-[56px]',
  }[size]

  return (
    <button
      {...props}
      className={`
        ${padding} ${minSize}
        rounded-lg font-semibold transition
        active:scale-95 active:opacity-80
        focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
        disabled:opacity-50 disabled:cursor-not-allowed
      `}
    >
      {children}
    </button>
  )
}

// Modal optimized for mobile
export function MobileModal({ isOpen, onClose, children, title }: any) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 bg-black/80 flex items-end z-50"
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="w-full bg-black rounded-t-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
          >
            <div className="sticky top-0 bg-black/80 backdrop-blur px-4 py-4 flex justify-between items-center border-b border-white/10">
              <h2 className="text-xl font-bold">{title}</h2>
              <button onClick={onClose} className="text-2xl">✕</button>
            </div>
            
            <div className="p-4">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
```

### 8.4 Responsive Navigation

```typescript
// src/components/layout/Navbar.tsx

export function Navbar() {
  const isMobile = useIsMobile()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <nav className="bg-black/50 backdrop-blur border-b border-white/10">
      <div className="px-4 py-3 flex justify-between items-center">
        {/* Logo */}
        <div className="text-2xl font-bold">ArcBridge</div>

        {/* Desktop Menu */}
        {!isMobile && (
          <div className="flex gap-8">
            <NavLink href="/">Home</NavLink>
            <NavLink href="/token">Bridge</NavLink>
            <NavLink href="/zkmessenger">Messenger</NavLink>
          </div>
        )}

        {/* Mobile Hamburger */}
        {isMobile && (
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="text-2xl"
          >
            ☰
          </button>
        )}

        {/* Wallet Connect */}
        <WalletConnect />
      </div>

      {/* Mobile Menu Drawer */}
      {isMobile && mobileMenuOpen && (
        <div className="bg-black/80 border-t border-white/10 p-4 space-y-3">
          <NavLink href="/" onClick={() => setMobileMenuOpen(false)}>Home</NavLink>
          <NavLink href="/token" onClick={() => setMobileMenuOpen(false)}>Bridge</NavLink>
          <NavLink href="/zkmessenger" onClick={() => setMobileMenuOpen(false)}>Messenger</NavLink>
        </div>
      )}
    </nav>
  )
}
```

---
---

## 8. SEO & TỐI ƯU HIỆU NĂNG

- **Meta Tags:** Gắn đầy đủ thẻ Title, Description cho từng route. 
- Mọi component tái sử dụng (như Dropdown, Modal) phải gắn ARIA attributes và `id` duy nhất để hỗ trợ accessibility và E2E testing.
- Split code qua React Suspense (Lazy loading) cho route `/zkmessenger` để tránh phình to bundle ở trang chính.

### 8.1 SEO Implementation

```typescript
// src/utils/seo.ts

export const SEO_CONFIG = {
  default: {
    title: 'ArcBridge - Cross-Chain USDC Bridge',
    description: 'Fast, secure cross-chain USDC transfers powered by Circle CCTP. Sub-second finality.',
    image: 'https://arcbridge.app/og-image.png',
    url: 'https://arcbridge.app',
  },
  pages: {
    '/': {
      title: 'ArcBridge - Cross-Chain USDC Bridge',
      description: 'Bridge USDC across 20+ chains with sub-second finality. Powered by Arc Network.',
    },
    '/token': {
      title: 'Bridge USDC - ArcBridge',
      description: 'Fast, low-cost USDC bridging. $0.01 gas fees.',
    },
    '/zkmessenger': {
      title: 'Messenger - ArcBridge',
      description: 'Send encrypted cross-chain messages on Arc Network.',
    },
  },
}

// React Helmet for dynamic meta tags
export function PageHead({ title, description, image }: any) {
  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      
      {/* Open Graph */}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />
      <meta property="og:type" content="website" />
      
      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
    </Helmet>
  )
}

// Usage in pages
export function BridgePage() {
  return (
    <>
      <PageHead
        title={SEO_CONFIG.pages['/token'].title}
        description={SEO_CONFIG.pages['/token'].description}
        image={SEO_CONFIG.default.image}
      />
      
      {/* Page content */}
    </>
  )
}
```

### 8.2 Code Splitting & Lazy Loading

```typescript
// src/App.tsx

import { Suspense, lazy } from 'react'

const LandingPage = lazy(() => import('./pages/Landing'))
const BridgePage = lazy(() => import('./pages/Bridge'))
const MessengerPage = lazy(() => import('./pages/Messenger'))

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoadingSkeleton />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/token" element={<BridgePage />} />
          <Route path="/zkmessenger" element={<MessengerPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
```

### 8.3 Performance Monitoring

```typescript
// src/utils/metrics.ts

export function reportMetrics() {
  // Core Web Vitals
  getCLS(console.log)  // Cumulative Layout Shift
  getFID(console.log)  // First Input Delay
  getFCP(console.log)  // First Contentful Paint
  getLCP(console.log)  // Largest Contentful Paint

  // Custom metrics
  window.addEventListener('load', () => {
    const perfData = window.performance.getEntriesByType('navigation')[0]
    console.log({
      'DNS Lookup': perfData.domainLookupEnd - perfData.domainLookupStart,
      'TCP Connection': perfData.connectEnd - perfData.connectStart,
      'Time to First Byte': perfData.responseStart - perfData.requestStart,
      'DOM Interactive': perfData.domInteractive - perfData.fetchStart,
      'DOM Complete': perfData.domComplete - perfData.fetchStart,
    })
  })
}
```

### 8.4 Accessibility (a11y)

```typescript
// src/components/common/Button.tsx

export function Button({ 
  children, 
  ariaLabel,
  ariaDescribedBy,
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { ariaLabel?: string; ariaDescribedBy?: string }) {
  return (
    <button
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      {...props}
      className="focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
    >
      {children}
    </button>
  )
}

// Form Accessibility
export function AccessibleInput({ 
  label, 
  id, 
  error,
  required,
  ...props 
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; required?: boolean }) {
  const errorId = error ? `${id}-error` : undefined

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">
        {label}
        {required && <span className="text-red-500" aria-label="required">*</span>}
      </label>
      
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={errorId}
        {...props}
      />
      
      {error && (
        <div id={errorId} role="alert" className="text-red-500 text-sm mt-1">
          {error}
        </div>
      )}
    </div>
  )
}
```

---

## 9. IMPLEMENTATION CHECKLIST

### Phase 1: Foundation (Week 1)
- [ ] Setup React project with Vite + TypeScript
- [ ] Install and configure TailwindCSS + Framer Motion
- [ ] Setup Zustand for global state management
- [ ] Setup React Query for server state
- [ ] Configure wagmi + RainbowKit for wallet connection
- [ ] Setup React Router for navigation
- [ ] Create base layout (Navbar, Footer, Layout wrapper)

### Phase 2: Core Pages (Week 2)
- [ ] Landing page with hero section
- [ ] Landing page - Live stats section (connected to API)
- [ ] Bridge page - Basic layout
- [ ] Messenger page - Basic layout
- [ ] Implement SEO (meta tags, head management)

### Phase 3: Bridge Feature (Week 3-4)
- [ ] Multi-step state machine (Zustand store)
- [ ] Token selector component
- [ ] Chain selector component
- [ ] Amount input with balance display
- [ ] Fee breakdown calculator
- [ ] Slippage settings UI
- [ ] Multi-step stepper component
- [ ] Network switching logic
- [ ] Integration with Arc App Kit bridge
- [ ] Integration with Arc App Kit swap (3-step flow)

### Phase 4: Messenger Feature (Week 4-5)
- [ ] Message composition UI (TipTap editor)
- [ ] File upload UI (with progress indicator)
- [ ] Network auto-switch for Arc
- [ ] Integration with messenger contract
- [ ] Inbox list view
- [ ] Message detail modal
- [ ] Mark as read functionality

### Phase 5: Real-time & Advanced (Week 5-6)
- [ ] WebSocket integration
- [ ] Real-time stats updates
- [ ] Real-time message notifications
- [ ] Transaction recovery (localStorage)
- [ ] Recovery banner UI
- [ ] Error handling per endpoint
- [ ] Loading states (skeleton loaders)
- [ ] Notification system (in-app)
- [ ] Web push notifications (opt-in)

### Phase 6: Mobile & Polish (Week 6-7)
- [ ] Mobile responsive design
- [ ] Touch-friendly buttons
- [ ] Mobile modal implementation
- [ ] Mobile navigation drawer
- [ ] Responsive bridge panel
- [ ] Test on actual mobile devices
- [ ] Performance optimization
- [ ] Accessibility audit

### Phase 7: Testing & Deployment (Week 7-8)
- [ ] Unit tests (components, hooks)
- [ ] E2E tests (critical flows)
- [ ] Performance testing (Lighthouse)
- [ ] Security audit
- [ ] Contract interaction testing
- [ ] Mainnet readiness check
- [ ] Deployment pipeline
- [ ] Monitoring setup

---

## 10. KEY FILES TO CREATE

```
src/
├── components/
│   ├── common/
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Modal.tsx
│   │   ├── Toast.tsx
│   │   ├── SkeletonLoader.tsx
│   │   └── TouchButton.tsx
│   │
│   ├── layout/
│   │   ├── Navbar.tsx
│   │   ├── Footer.tsx
│   │   └── PageWrapper.tsx
│   │
│   ├── bridge/
│   │   ├── MultiStepStepper.tsx
│   │   ├── TokenSelector.tsx
│   │   ├── ChainSelector.tsx
│   │   ├── AmountInput.tsx
│   │   ├── FeeBreakdown.tsx
│   │   ├── SlippageSettings.tsx
│   │   ├── BridgePanel.tsx
│   │   ├── BridgePanel.mobile.tsx
│   │   └── BridgeHistory.tsx
│   │
│   ├── messenger/
│   │   ├── MessageComposer.tsx
│   │   ├── MessageEditor.tsx
│   │   ├── FileUpload.tsx
│   │   ├── InboxList.tsx
│   │   ├── MessageDetail.tsx
│   │   └── MessageNotifications.tsx
│   │
│   └── TransactionRecoveryBanner.tsx
│
├── pages/
│   ├── Landing.tsx
│   ├── Bridge.tsx
│   ├── Messenger.tsx
│   └── NotFound.tsx
│
├── hooks/
│   ├── useBridge.ts
│   ├── useBridgeFlow.ts
│   ├── useNetworkSwitch.ts
│   ├── useSlippage.ts
│   ├── useRealtimeUpdates.ts
│   ├── useTransactionRecovery.ts
│   ├── useMediaQuery.ts
│   ├── useWebPushNotifications.ts
│   └── useWebSocket.ts
│
├── store/
│   ├── bridge.store.ts
│   ├── ui.store.ts
│   ├── notification.store.ts
│   └── auth.store.ts
│
├── services/
│   ├── api.ts
│   ├── ipfs.ts
│   └── ws.ts
│
├── utils/
│   ├── format.ts (formatters)
│   ├── decimals.ts (USDC decimal handling)
│   ├── transaction-recovery.ts
│   ├── responsive.ts
│   ├── seo.ts
│   ├── metrics.ts
│   └── constants.ts
│
├── types/
│   ├── bridge.ts
│   ├── message.ts
│   └── api.ts
│
├── styles/
│   └── index.css
│
└── App.tsx
```

---

*Tài liệu đặc tả Frontend v2.0 — Hoàn chỉnh với chi tiết UX, state management, real-time updates, mobile responsiveness, và implementation checklist.*
