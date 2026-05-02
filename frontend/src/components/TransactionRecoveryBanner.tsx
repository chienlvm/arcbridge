import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { useTransactionRecovery } from '../hooks/useTransactionRecovery';

export function TransactionRecoveryBanner() {
  const { recoveredTxs, retryTransaction } = useTransactionRecovery();
  const [isExpanded, setIsExpanded] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  if (recoveredTxs.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[60] w-full max-w-sm">
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="glass-panel border-yellow-500/30 bg-yellow-500/5 shadow-2xl shadow-yellow-500/10 overflow-hidden"
      >
        <div className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-500/20 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-yellow-500" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                {recoveredTxs.length} Incomplete Action{recoveredTxs.length > 1 ? 's' : ''}
              </div>
              <div className="text-[10px] text-yellow-500/70 font-medium uppercase tracking-wider">
                Needs your attention
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-1">
            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-400"
            >
              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              className="border-t border-white/5 bg-black/20"
            >
              <div className="p-4 space-y-4 max-h-60 overflow-y-auto custom-scrollbar">
                {recoveredTxs.map((tx) => (
                  <div key={tx.id} className="space-y-3 p-3 bg-white/5 rounded-xl border border-white/5">
                    <div className="flex justify-between items-start">
                      <div className="text-xs font-bold text-gray-300">
                        {tx.type === 'bridge' ? 'Bridge Transfer' : 'Message Delivery'}
                      </div>
                      <div className="text-[10px] text-gray-500">
                        {new Date(tx.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                    
                    <div className="text-xs text-gray-400 leading-relaxed">
                      {tx.type === 'bridge' 
                        ? `Bridging ${tx.txData.amount} USDC to Arc...`
                        : `Delivering message to ${tx.txData.recipient?.slice(0, 8)}...`}
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <div className="text-[10px] font-medium text-yellow-500/50">
                        Status: {tx.status.replace('_', ' ')}
                      </div>
                      <button
                        onClick={async () => {
                          setRetryingId(tx.id);
                          await retryTransaction(tx.id);
                          setRetryingId(null);
                        }}
                        disabled={retryingId === tx.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-500 hover:bg-yellow-600 disabled:opacity-50 text-black rounded-lg text-[10px] font-bold transition-all"
                      >
                        {retryingId === tx.id ? (
                          <RefreshCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3 h-3" />
                        )}
                        Retry Now
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
