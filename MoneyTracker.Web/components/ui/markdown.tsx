import type { ReactNode } from 'react'

const bold = (s: string): ReactNode[] => s.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p))

// Only what the AI analysis writes: paragraphs, headings, lists and bold. Text nodes only, so no HTML gets through.
export function Markdown({ text }: { text: string }) {
  const out: ReactNode[] = []
  let items: ReactNode[] = []
  let ordered = false
  const flush = () => {
    if (!items.length) return
    const List = ordered ? 'ol' : 'ul'
    out.push(<List key={out.length} className={`${ordered ? 'list-decimal' : 'list-disc'} pl-5 flex flex-col gap-1`}>{items}</List>)
    items = []
  }
  for (const line of text.split(/\r?\n/)) {
    const item = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(line)
    if (item) {
      if (items.length && ordered !== !!item[1]) flush()
      ordered = !!item[1]
      items.push(<li key={items.length}>{bold(item[2]!)}</li>)
      continue
    }
    flush()
    if (!line.trim()) continue
    const head = /^#{1,6}\s+(.*)$/.exec(line)
    out.push(head ? <h4 key={out.length} className="font-bold">{bold(head[1]!)}</h4> : <p key={out.length}>{bold(line)}</p>)
  }
  flush()
  return <div className="flex flex-col gap-2 text-[14px]">{out}</div>
}
