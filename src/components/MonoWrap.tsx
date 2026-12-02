import { Fragment } from 'react'
import { allowsWrapAfter, isHexLine, wrapSegments } from '../lib/softBreak'

function nodes(text: string) {
  const segs = wrapSegments(text)
  if (segs.length <= 1) return text
  return segs.map((s, i) => (
    <Fragment key={i}>
      {s}
      {allowsWrapAfter(s, segs[i + 1]) && <wbr />}
    </Fragment>
  ))
}

/** Inserts wrap opportunities in ordinary text (finding titles, details, URLs in prose). */
export function WrapText({ text, className }: { text: string; className?: string }) {
  return className ? <span className={className}>{nodes(text)}</span> : <>{nodes(text)}</>
}

/** Same, with the mono-wrap class for hosts, hex and addresses. */
export function MonoWrap({ text, className }: { text: string; className?: string }) {
  if (isHexLine(text)) {
    return <span className={['mono-scroll', className].filter(Boolean).join(' ')}>{text}</span>
  }
  return <span className={['mono-wrap', className].filter(Boolean).join(' ')}>{nodes(text)}</span>
}
