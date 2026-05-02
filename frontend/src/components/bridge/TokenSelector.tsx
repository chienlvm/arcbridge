import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Search, Check } from 'lucide-react';
import { useState } from 'react';

export interface Token {
  symbol: string;
  name: string;
  logo: string;
  color: string;
}

export const SUPPORTED_TOKENS: Token[] = [
  { symbol: 'USDC', name: 'USD Coin', logo: 'U', color: 'bg-blue-500' },
  { symbol: 'EURC', name: 'Euro Coin', logo: 'E', color: 'bg-green-500' },
];

interface TokenSelectorProps {
  selectedToken: Token;
  onSelect: (token: Token) => void;
}

export function TokenSelector({ selectedToken, onSelect }: TokenSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredTokens = SUPPORTED_TOKENS.filter(t => 
    t.symbol.toLowerCase().includes(search.toLowerCase()) || 
    t.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-white/5 hover:bg-white/10 px-3 py-2 rounded-lg border border-white/10 transition-colors min-w-[120px]"
      >
        <div className={`w-6 h-6 ${selectedToken.color} rounded-full flex items-center justify-center text-[10px] font-bold text-white`}>
          {selectedToken.logo}
        </div>
        <span className="font-semibold text-white">{selectedToken.symbol}</span>
        <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute top-full right-0 mt-2 w-64 glass-panel z-50 p-2 shadow-2xl"
            >
              <div className="relative mb-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input 
                  autoFocus
                  placeholder="Search token..."
                  className="w-full bg-white/5 border border-white/10 rounded-lg py-2 pl-9 pr-4 text-sm text-white outline-none focus:border-primary/50"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="space-y-1 max-h-48 overflow-y-auto custom-scrollbar">
                {filteredTokens.map((token) => (
                  <button
                    key={token.symbol}
                    onClick={() => {
                      onSelect(token);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors ${selectedToken.symbol === token.symbol ? 'bg-primary/10' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 ${token.color} rounded-full flex items-center justify-center text-xs font-bold text-white shadow-lg`}>
                        {token.logo}
                      </div>
                      <div className="text-left">
                        <div className="text-sm font-bold text-white">{token.symbol}</div>
                        <div className="text-[10px] text-gray-500">{token.name}</div>
                      </div>
                    </div>
                    {selectedToken.symbol === token.symbol && (
                      <Check className="w-4 h-4 text-primary-light" />
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
