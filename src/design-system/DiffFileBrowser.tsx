import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from './components'
import { CodeDiff } from './CodeDiff'
import { CommitMetadata } from './CommitMessage'
import { DiffFileList, type DiffFileSelection } from './DiffFileList'
import { parseDiff } from './diff-model'

/** Expanded inspectors preview locally; inline inspectors open the workspace tab. A single-file change previews immediately with its commit message when expanded. */
export function DiffFileBrowser({ value, preview, selected, onOpen }: { value: string; preview: boolean; selected?: string; onOpen: (file: DiffFileSelection) => void }) {
  const [opened, setOpened] = useState<{ source: string; file: DiffFileSelection | null } | null>(null)
  const single = useMemo(() => {
    if (!preview) return null
    const parsed = parseDiff(value)
    return parsed.files.length === 1 ? { id: '0', path: parsed.files[0].path, value: parsed.files[0].raw.join('\n'), preamble: parsed.preamble } : null
  }, [preview, value])
  const file = preview ? (opened?.source === value ? opened.file : single) : null
  const auto = !!file && preview && opened?.source !== value
  const root = useRef<HTMLDivElement>(null)
  const previous = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (file) root.current?.querySelector<HTMLButtonElement>('.bl-diff-browser-back button')?.focus()
    else if (previous.current && preview) root.current?.querySelector<HTMLButtonElement>(`[data-file-id="${previous.current}"]`)?.focus({ preventScroll: true })
    previous.current = file?.id ?? null
  }, [file, preview])
  return <div ref={root} className="bl-diff-browser" data-preview={!!file}>
    <div hidden={!!file} className="bl-diff-browser-list"><DiffFileList value={value} selected={preview ? opened?.source === value ? opened.file?.id : undefined : selected} onOpen={file => preview ? setOpened({ source: value, file }) : onOpen(file)} /></div>
    {file && <>{!auto && <div className="bl-diff-browser-back"><Button onClick={() => setOpened({ source: value, file: null })}>← 변경 파일 목록</Button></div>}{auto && single?.preamble ? <CommitMetadata value={single.preamble} /> : null}<CodeDiff key={file.id} value={file.value} filename={file.path} /></>}
  </div>
}
