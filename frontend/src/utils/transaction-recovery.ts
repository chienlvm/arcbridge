import { api } from '../services/api';

export interface RecoveryData {
  id: string;
  type: 'bridge' | 'message';
  status: 'pending_mint' | 'pending_confirmation' | 'failed';
  txData: any;
  createdAt: number;
  lastAttemptAt: number;
  attemptCount: number;
  error?: string;
}

const RECOVERY_STORAGE_KEY = 'arc-bridge-recovery';
const RECOVERY_RETENTION_DAYS = 7;

export class TransactionRecovery {
  static save(recovery: RecoveryData): void {
    const existing = this.getAll();
    const index = existing.findIndex((item) => item.id === recovery.id);
    if (index > -1) {
      existing[index] = recovery;
    } else {
      existing.push(recovery);
    }
    localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(existing));
  }

  static getAll(): RecoveryData[] {
    const data = localStorage.getItem(RECOVERY_STORAGE_KEY);
    if (!data) return [];

    try {
      const items = JSON.parse(data) as RecoveryData[];
      const now = Date.now();

      // Remove stale entries (> 7 days)
      const filtered = items.filter(
        (item) => now - item.createdAt < RECOVERY_RETENTION_DAYS * 24 * 60 * 60 * 1000
      );
      
      if (filtered.length !== items.length) {
        localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(filtered));
      }
      
      return filtered;
    } catch (e) {
      console.error('Failed to parse recovery data', e);
      return [];
    }
  }

  static getById(id: string): RecoveryData | undefined {
    return this.getAll().find((item) => item.id === id);
  }

  static delete(id: string): void {
    const items = this.getAll().filter((item) => item.id !== id);
    localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(items));
  }

  static async retry(id: string): Promise<boolean> {
    const recovery = this.getById(id);
    if (!recovery) return false;

    try {
      recovery.attemptCount++;
      recovery.lastAttemptAt = Date.now();
      this.save(recovery);

      if (recovery.type === 'bridge') {
        const { bridgeResult } = recovery.txData ?? {};

        // Preferred: use kit.retryBridge() with the stored BridgeResult
        // per https://docs.arc.network/app-kit/references/bridge-error-recovery
        if (bridgeResult) {
          try {
            const { AppKit } = await import('@circle-fin/app-kit');
            const { createViemAdapterFromProvider } = await import('@circle-fin/adapter-viem-v2');

            const provider = (window as any).ethereum;
            if (!provider) throw new Error('No wallet provider found');

            const adapter = await createViemAdapterFromProvider({ provider });
            const kit = new AppKit();

            const retryResult = await kit.retryBridge(bridgeResult, {
              from: adapter,
              to: adapter,
            });

            if (retryResult.state === 'success') {
              this.delete(id);
              return true;
            }
          } catch (sdkErr) {
            console.warn('[Recovery] kit.retryBridge() failed, falling back to backend:', sdkErr);
          }
        }

        // Fallback: hit backend retry-mint endpoint
        if (recovery.txData?.txId) {
          const result = await api.post(`/bridge/tx/${recovery.txData.txId}/retry-mint`);
          if (result.data.status === 'completed') {
            this.delete(id);
            return true;
          }
        }
      }

      return false;
    } catch (error: any) {
      recovery.error = error.message;
      this.save(recovery);
      return false;
    }
  }
}
