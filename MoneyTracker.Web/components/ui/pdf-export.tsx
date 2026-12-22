'use client'
import { Download, Share2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import type { PdfFile } from '@/lib/api/pdf'
import { Btn } from './btn'
import { Sheet } from './sheet'

// Generate → preview in a sheet → download or share. The file lives only in the browser (blob URL), revoked on close.
export function usePdfExport(): { busy: boolean; run: (make: () => Promise<PdfFile>) => Promise<void>; preview: ReactNode } {
  const [busy, setBusy] = useState(false)
  const [file, setFile] = useState<{ pdf: PdfFile; url: string } | null>(null)

  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url) }, [file])

  async function run(make: () => Promise<PdfFile>) {
    setBusy(true)
    try {
      const pdf = await make()
      setFile({ pdf, url: URL.createObjectURL(pdf.blob) })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo generar el PDF.')
    } finally {
      setBusy(false)
    }
  }

  const shareable = (f: File) => typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [f] })
  async function share() {
    if (!file) return
    const f = new File([file.pdf.blob], file.pdf.name, { type: 'application/pdf' })
    try { await navigator.share({ files: [f], title: file.pdf.name }) } catch { /* user cancelled */ }
  }

  const preview = file && (
    <Sheet open onOpenChange={o => { if (!o) setFile(null) }} title="Vista previa del PDF" wide
      footer={<>
        {shareable(new File([], 'x.pdf', { type: 'application/pdf' })) && <Btn onClick={() => void share()}><Share2 size={16} />Compartir</Btn>}
        <a href={file.url} download={file.pdf.name} className="inline-flex items-center justify-center gap-2 font-semibold rounded-2xl h-11 px-5 text-[15px] bg-brand text-white hover:bg-brand2"><Download size={16} />Descargar</a>
      </>}>
      <iframe src={file.url} title={file.pdf.name} className="w-full h-[70vh] rounded-2xl border border-line bg-white" />
    </Sheet>
  )

  return { busy, run, preview }
}
