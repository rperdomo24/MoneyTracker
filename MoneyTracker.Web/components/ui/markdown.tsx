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
  let rows: string[][] = []
  const table = () => {
    if (!rows.length) return
    const [head, ...body] = rows
    out.push(
      <div key={out.length} className="overflow-x-auto">
        <table className="w-full text-[13px] num">
          <thead><tr>{head!.map((c, i) => <th key={i} className={`py-1.5 px-2 font-bold text-mute ${i ? 'text-right' : 'text-left'}`}>{bold(c)}</th>)}</tr></thead>
          <tbody>{body.map((r, j) => <tr key={j} className="border-t border-line">{r.map((c, i) => <td key={i} className={`py-1.5 px-2 ${i ? 'text-right whitespace-nowrap' : 'text-left'}`}>{bold(c)}</td>)}</tr>)}</tbody>
        </table>
      </div>,
    )
    rows = []
  }
  for (const line of text.split(/\r?\n/)) {
    if (line.trim().startsWith('|')) {
      flush()
      const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
      if (!cells.every(c => /^:?-+:?$/.test(c))) rows.push(cells)
      continue
    }
    table()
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
  table()
  return <div className="flex flex-col gap-2 text-[14px]">{out}</div>
}
