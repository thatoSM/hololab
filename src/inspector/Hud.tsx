import type { PartDef } from './types'

interface Props {
  title: string
  parts: PartDef[]
  selected: PartDef | null
  exploded: boolean
  onToggleExplode: () => void
  onSelect: (id: string | null) => void
}

export function Hud({ title, parts, selected, exploded, onToggleExplode, onSelect }: Props) {
  return (
    <>
      <div className="hud hud-left">
        <h2>{title}</h2>
        <button className="btn" onClick={onToggleExplode}>
          {exploded ? 'ASSEMBLE' : 'EXPLODE'} <kbd>E</kbd>
        </button>
        <ul className="parts">
          {parts.map((p) => (
            <li key={p.id}>
              <button
                className={p.id === selected?.id ? 'active' : ''}
                onClick={() => onSelect(p.id === selected?.id ? null : p.id)}
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>
        <p className="hint">Drag to rotate, scroll to zoom, click a part. Esc clears.</p>
      </div>
      {selected && (
        <div className="hud hud-right">
          <h3>{selected.name}</h3>
          <p className="short">{selected.short}</p>
          <p>{selected.long}</p>
        </div>
      )}
    </>
  )
}
