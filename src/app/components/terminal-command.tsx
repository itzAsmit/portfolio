import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'

export function TerminalCommand({ command, label }: { command: string; label: string }) {
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(''), 2500)
    return () => window.clearTimeout(timer)
  }, [feedback])

  async function copy() {
    try {
      await navigator.clipboard.writeText(command)
      setFeedback('Copied')
    } catch {
      setFeedback('Select the text to copy manually')
    }
  }

  return (
    <div className="relative flex min-w-0 items-start gap-2 rounded-xl bg-[#080e18] pl-4 pr-1.5 py-1.5 text-[13px] leading-5 text-white">
      <span aria-hidden="true" className="py-3 font-mono text-[#98f2d4]">$</span>
      <pre className="min-w-0 flex-1 select-text whitespace-pre-wrap py-3 [overflow-wrap:anywhere]"><code>{command}</code></pre>
      <button
        type="button"
        aria-label={`Copy ${label}`}
        onClick={copy}
        className="grid size-11 shrink-0 place-items-center rounded-lg text-[#98f2d4] transition-colors hover:bg-white/10"
      >
        {feedback === 'Copied' ? <Check size={18} aria-hidden /> : <Copy size={17} aria-hidden />}
      </button>
      <span role="status" className="absolute bottom-full right-0 mb-1 rounded-md bg-[#080e18] px-2 py-1 text-xs text-white empty:hidden">{feedback}</span>
    </div>
  )
}
