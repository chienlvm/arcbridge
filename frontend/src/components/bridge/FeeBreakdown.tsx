import { Info } from 'lucide-react';

interface FeeBreakdownProps {
  estimatedFee: string;
  estimatedTime: string;
}

export function FeeBreakdown({ estimatedFee, estimatedTime }: FeeBreakdownProps) {
  return (
    <div className="p-4 bg-primary/5 border border-primary/20 rounded-xl space-y-2">
      <div className="flex justify-between text-sm">
        <span className="text-gray-400 flex items-center gap-1">
          Estimated Fee <Info className="w-3 h-3" />
        </span>
        <span className="text-white font-medium">${estimatedFee}</span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-400">Estimated Time</span>
        <span className="text-white font-medium">{estimatedTime}</span>
      </div>
      <div className="pt-2 mt-2 border-t border-white/5 flex justify-between items-center">
        <span className="text-xs text-gray-500">Security: CCTP Native</span>
        <div className="flex gap-1">
          <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
          <span className="text-[10px] text-green-500 font-bold uppercase">Optimal Route</span>
        </div>
      </div>
    </div>
  );
}
