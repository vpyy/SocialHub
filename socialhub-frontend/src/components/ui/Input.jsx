import { forwardRef, useId } from 'react'
import { cn } from '../../utils/cn'

/**
 * Input dùng chung — glass style.
 * Props: label, error, icon (node, trái), className, ...inputProps
 */
const Input = forwardRef(function Input(
  { className, label, error, icon, id: idProp, ...props },
  ref
) {
  const autoId = useId()
  const id = idProp || autoId

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="block mb-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 [&>svg]:w-5 [&>svg]:h-5">
            {icon}
          </span>
        )}
        <input
          ref={ref}
          id={id}
          className={cn(
            'w-full rounded-xl bg-white/50 dark:bg-white/5',
            'border border-white/40 dark:border-white/10',
            'px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100',
            'placeholder:text-slate-500 dark:placeholder:text-slate-400',
            'backdrop-blur-md outline-none',
            'focus:ring-2 focus:ring-indigo-400/60 focus:border-indigo-400/60',
            'transition-shadow',
            icon && 'pl-10',
            error && 'ring-2 ring-red-400/60',
            className
          )}
          aria-invalid={!!error}
          {...props}
        />
      </div>
      {error && (
        <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  )
})

export default Input
