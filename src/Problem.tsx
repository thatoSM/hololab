/** A failure in plain words; the technical text stays behind a click. */
export function Problem({ what, detail }: { what: string; detail?: string | null }) {
  return (
    <details className="problem">
      <summary>{what}: not available right now</summary>
      {detail && <div>{detail}</div>}
    </details>
  )
}
