import type { Workload } from './catalog'
import type { Report } from './engine'

export type Review = { lines: Workload[]; inferred: (keyof Workload)[][] }
export type SavedReport = { id: string; created: string; checked: string; report: Report }
export const bands = ['Under $50', '$50–$999', '$1,000–$9,999', '$10,000+']
export const maxLines = 8
export const maxDescription = 1500
export const limits = { requests: 1_000_000_000, input: 100_000, output: 16_000 }
