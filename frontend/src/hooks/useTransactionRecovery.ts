import { useEffect, useState } from 'react';
import { TransactionRecovery, RecoveryData } from '../utils/transaction-recovery';

export function useTransactionRecovery() {
  const [recoveredTxs, setRecoveredTxs] = useState<RecoveryData[]>([]);

  useEffect(() => {
    setRecoveredTxs(TransactionRecovery.getAll());
    
    // Polling or event listener could be added here
    const interval = setInterval(() => {
      setRecoveredTxs(TransactionRecovery.getAll());
    }, 10000);
    
    return () => clearInterval(interval);
  }, []);

  const retryTransaction = async (id: string) => {
    const success = await TransactionRecovery.retry(id);
    if (success) {
      setRecoveredTxs((prev) => prev.filter((tx) => tx.id !== id));
    }
    return success;
  };

  return { recoveredTxs, retryTransaction };
}
