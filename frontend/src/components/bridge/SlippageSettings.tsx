import { useState } from 'react';
import { Settings, AlertTriangle } from 'lucide-react';

interface SlippageProps {
  onClose: () => void;
}

export function SlippageSettings({ onClose }: SlippageProps) {
  const [slippage, setSlippage] = useState(0.5);
  const [customSlippage, setCustomSlippage] = useState('');

  const getSlippageWarning = () => {
    if (slippage > 5) return { level: 'danger', message: '⚠️ High slippage! You may receive far less than expected.' };
    if (slippage > 1) return { level: 'warning', message: '⚠️ Slippage is higher than recommended.' };
    return { level: 'info', message: 'Standard slippage tolerance.' };
  };

  const warning = getSlippageWarning();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Settings className="w-4 h-4" />
          Slippage Settings
        </h3>
        <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">✕</button>
      </div>

      <div className="space-y-3">
        <div className="flex gap-2">
          {[0.1, 0.5, 1.0].map((val) => (
            <button
              key={val}
              onClick={() => {
                setSlippage(val);
                setCustomSlippage('');
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all border ${
                slippage === val 
                  ? 'bg-primary border-primary text-white shadow-lg shadow-primary/20' 
                  : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'
              }`}
            >
              {val}%
            </button>
          ))}
          <div className="flex-1 relative">
            <input 
              type="number" 
              placeholder="Custom"
              value={customSlippage}
              onChange={(e) => {
                setCustomSlippage(e.target.value);
                if (e.target.value) setSlippage(parseFloat(e.target.value));
              }}
              className="w-full bg-white/5 border border-white/10 rounded-lg py-2 px-3 text-xs text-white outline-none focus:border-primary/50 text-right pr-6"
            />
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">%</span>
          </div>
        </div>

        <div className={`p-3 rounded-lg text-[10px] flex gap-2 items-start ${
          warning.level === 'danger' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
          warning.level === 'warning' ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20' :
          'bg-blue-500/10 text-blue-400 border border-blue-500/20'
        }`}>
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
          {warning.message}
        </div>
      </div>

      <div className="space-y-2">
        <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Transaction Deadline</h4>
        <div className="flex items-center gap-2">
          <input 
            type="number" 
            defaultValue="20"
            className="w-16 bg-white/5 border border-white/10 rounded-lg py-2 px-3 text-xs text-white outline-none focus:border-primary/50"
          />
          <span className="text-xs text-gray-400">minutes</span>
        </div>
      </div>
    </div>
  );
}
