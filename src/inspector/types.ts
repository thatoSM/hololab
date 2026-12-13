import type { ReactNode } from 'react'

export type Vec3 = [number, number, number]

/** One inspectable part of a device. Content is data so teachers can edit it. */
export interface PartDef {
  id: string
  name: string
  short: string
  long: string
  /** Offset applied when the view is fully exploded, in scene units. */
  explode: Vec3
  /** Part geometry/material, rendered inside a group positioned at the part's rest position. */
  render: (state: { selected: boolean; hovered: boolean }) => ReactNode
  /** Rest position of the part. Defaults to the origin. */
  position?: Vec3
}
