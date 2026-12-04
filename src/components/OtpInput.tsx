import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

interface OtpInputProps {
  /** Current code as a plain string (e.g. "12345"). */
  value: string
  /** Called with the new combined code on every edit. */
  onChange: (value: string) => void
  /** Called once all fields are filled (auto-commit). */
  onComplete?: (value: string) => void
  length?: number
  disabled?: boolean
}

// Segmented numeric code entry: one box per digit, auto-advance on input,
// backspace steps back, paste distributes across the boxes, and the parent is
// notified via onComplete as soon as every box is filled. Taken from
// ecoline-react (there with a shake animation on a wrong code).
export function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  disabled = false,
}: OtpInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length }, (_, i) => value[i] ?? '')

  // Focus the first box on mount and whenever the value is cleared (after an error).
  useEffect(() => {
    if (value === '') inputsRef.current[0]?.focus()
  }, [value])

  function commit(next: string[]) {
    const combined = next.join('')
    onChange(combined)
    if (next.every(Boolean)) onComplete?.(combined)
    return combined
  }

  function handleChange(index: number, raw: string) {
    // Keep only the last typed digit (handles overtype on a filled box).
    const digit = raw.replace(/\D/g, '').slice(-1)
    if (!digit && raw !== '') return // ignore non-numeric keystroke
    const next = digits.slice()
    next[index] = digit
    commit(next)
    if (digit && index < length - 1) inputsRef.current[index + 1]?.focus()
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus()
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault()
      inputsRef.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault()
      inputsRef.current[index + 1]?.focus()
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    const next = Array.from({ length }, (_, i) => pasted[i] ?? digits[i] ?? '')
    commit(next)
    const firstEmpty = next.findIndex((d) => d === '')
    inputsRef.current[firstEmpty === -1 ? length - 1 : firstEmpty]?.focus()
  }

  return (
    <div className="flex justify-center gap-2 sm:gap-3">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={cn(
            'h-12 w-11 rounded-lg border-2 bg-background text-center text-2xl font-bold text-foreground outline-none transition',
            'focus:border-ring focus:ring-1 focus:ring-ring',
            'disabled:opacity-50',
            digit ? 'border-ring' : 'border-border',
          )}
        />
      ))}
    </div>
  )
}
