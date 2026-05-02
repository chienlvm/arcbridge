// src/types/bridge.types.ts
import { BridgeSpeed, BridgeStatus } from '@prisma/client'

export interface CreateBridgeTxDto {
  fromChain: string
  toChain: string
  fromChainId: number
  toChainId: number
  sourceToken: string
  destToken: string
  amount: string
  customFee: string
  cctpFee: string
  speed: BridgeSpeed
  recipient: string
}

export interface UpdateBridgeTxDto {
  status?: BridgeStatus
  swapSourceTxHash?: string
  approveTxHash?: string
  burnTxHash?: string
  mintTxHash?: string
  swapDestTxHash?: string
  stepsJson?: any
  cctpMessageHash?: string
  cctpAttestation?: string
  errorMessage?: string
}
