interface SkeletonProps {
  width?: string;
  height?: string;
  circle?: boolean;
  count?: number;
  className?: string;
}

export function SkeletonLoader({ 
  width = 'w-full', 
  height = 'h-4', 
  circle = false, 
  count = 1,
  className = ''
}: SkeletonProps) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className={`${width} ${height} bg-gradient-to-r from-white/5 via-white/10 to-white/5 ${
            circle ? 'rounded-full' : 'rounded'
          } animate-pulse`}
        />
      ))}
    </div>
  );
}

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
  );
}
