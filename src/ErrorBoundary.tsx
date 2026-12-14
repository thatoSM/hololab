import { Component, type ReactNode } from 'react'

/** Keeps a WebGL or texture failure from leaving a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="hud" style={{ position: 'absolute', top: 60, left: 12, maxWidth: 420 }}>
        <h3>3D VIEW FAILED TO START</h3>
        <p>{this.state.error.message}</p>
        <p className="hint">Usually WebGL is disabled or unsupported. Try a current Chrome, Edge, Firefox or Safari, enable hardware acceleration, and reload.</p>
        <button className="btn" onClick={() => location.reload()}>RELOAD</button>
      </div>
    )
  }
}
