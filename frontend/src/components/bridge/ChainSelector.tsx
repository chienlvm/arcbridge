import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { SUPPORTED_CHAINS } from '../../config/chains';

interface ChainSelectorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function ChainSelector({ label, value, onChange, disabled }: ChainSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const chain = SUPPORTED_CHAINS.find(c => c.id === value) || SUPPORTED_CHAINS[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="space-y-1.5 flex-1 relative" ref={containerRef}>
      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest px-1">{label}</label>
      
      <button 
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between gap-2 bg-white/5 hover:bg-white/10 px-3 py-2.5 rounded-xl border border-white/10 transition-all disabled:opacity-50 disabled:hover:bg-white/5"
      >
        <div className="flex items-center gap-2">
          <div className={`w-6 h-6 ${chain.color} rounded-full flex items-center justify-center text-[10px] font-bold text-white shadow-lg`}>
            {chain.icon}
          </div>
          <span className="font-semibold text-white text-sm">{chain.name}</span>
        </div>
        <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute top-full left-0 right-0 mt-2 z-50 bg-[#1A1B23] border border-white/10 rounded-xl shadow-2xl overflow-hidden py-1"
          >
            {SUPPORTED_CHAINS.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  onChange(c.id);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 hover:bg-white/5 transition-colors ${c.id === value ? 'bg-primary/10' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-6 h-6 ${c.color} rounded-full flex items-center justify-center text-[10px] font-bold text-white`}>
                    {c.icon}
                  </div>
                  <span className={`text-sm ${c.id === value ? 'text-white font-bold' : 'text-gray-400 font-medium'}`}>
                    {c.name}
                  </span>
                </div>
                {c.id === value && <Check className="w-4 h-4 text-primary-light" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


