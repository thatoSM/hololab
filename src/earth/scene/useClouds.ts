export interface Clouds {
  image: CanvasImageSource | null
  /** Plain words saying how old the clouds are. */
  label: string
}

export function useClouds(on: boolean): Clouds {
  return { image: null, label: on ? "Clouds: stock picture, not today's" : 'Clouds off' }
}
