export type InspectionOutcome = 'pass' | 'over-limit' | 'ambiguous'
export type PlateFrameStatus = 'held' | 'available' | 'over-limit'

export type InspectionRecord = {
  id: string
  frameId: string | null
  candidateFrameIds: string[]
  serialEnding: string
  endingVisible: boolean
  wearReading: number
  wearLimit: number
  outcome: InspectionOutcome
  measuredAt: string
  note: string
  superseded: boolean
}

export type PlateFrame = {
  id: string
  name: string
  serialEnding: string
  appearance: string
  previousValidReading: number
}

export type PlateLibraryEvent =
  | { type: 'hold-confirmed'; at: string; note: string }
  | { type: 'ambiguous-resolved'; at: string; recordId: string; frameId: string }
  | { type: 'over-limit-revoked'; at: string; frameId: string; recordId: string; restoredReading: number }
  | { type: 'hold-reset'; at: string }

export type PlateLibraryState = {
  frames: PlateFrame[]
  records: InspectionRecord[]
  holdConfirmed: boolean
  decisionAt: string | null
  events: PlateLibraryEvent[]
}
