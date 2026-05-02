import { cn } from '../../utils/cn';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  containerClassName?: string;
}

export function Input({ 
  label, 
  error, 
  containerClassName, 
  className, 
  ...props 
}: InputProps) {
  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest px-1">
          {label}
        </label>
      )}
      <input
        className={cn(
          'w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-primary/50 focus:bg-white/[0.08] transition-all placeholder:text-gray-700',
          error && 'border-red-500/50 focus:border-red-500',
          className
        )}
        {...props}
      />
      {error && (
        <p className="text-[10px] text-red-500 px-1 font-medium">{error}</p>
      )}
    </div>
  );
}
