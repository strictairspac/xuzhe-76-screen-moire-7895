import type { InspectionRecord, PlateFrame, PlateFrameStatus, PlateLibraryState } from './types'

export const wearLimit = 0.18

export const initialFrames: PlateFrame[] = [
  {
    id: 'CYAN-3',
    name: '青版实物框 · 刻号末位 3',
    serialEnding: '3',
    appearance: '青版，外观与另一框相同',
    previousValidReading: 0.11,
  },
  {
    id: 'CYAN-8',
    name: '青版实物框 · 刻号末位 8',
    serialEnding: '8',
    appearance: '青版，外观与另一框相同',
    previousValidReading: 0.12,
  },
]

export const initialRecords: InspectionRecord[] = [
  {
    id: 'QC-3-PREV',
    frameId: 'CYAN-3',
    candidateFrameIds: ['CYAN-3'],
    serialEnding: '3',
    endingVisible: true,
    wearReading: 0.11,
    wearLimit,
    outcome: 'pass',
    measuredAt: '2026-12-06T09:20:00+08:00',
    note: '上一次离线巡检，读数合格。',
    superseded: false,
  },
  {
    id: 'QC-8-PREV',
    frameId: 'CYAN-8',
    candidateFrameIds: ['CYAN-8'],
    serialEnding: '8',
    endingVisible: true,
    wearReading: 0.12,
    wearLimit,
    outcome: 'pass',
    measuredAt: '2026-12-06T09:35:00+08:00',
    note: '上一次离线巡检，读数合格。',
    superseded: false,
  },
  {
    id: 'QC-LATE-AMBIGUOUS',
    frameId: null,
    candidateFrameIds: ['CYAN-3', 'CYAN-8'],
    serialEnding: '?（疑似 3 或 8）',
    endingVisible: false,
    wearReading: 0.23,
    wearLimit,
    outcome: 'ambiguous',
    measuredAt: '2026-12-07T21:40:00+08:00',
    note: '晚到离线巡检单；刻号末位模糊，两框外观相同且均能对上，读数已超磨损线。',
    superseded: false,
  },
]

export function createInitialPlateLibraryState(): PlateLibraryState {
  return {
    frames: structuredClone(initialFrames),
    records: structuredClone(initialRecords),
    holdConfirmed: false,
    decisionAt: null,
    events: [],
  }
}

export function frameRecords(state: PlateLibraryState, frameId: string) {
  return state.records.filter(record => record.frameId === frameId)
}

export function candidateRecords(state: PlateLibraryState, frameId: string) {
  return state.records.filter(record => record.frameId === null && record.candidateFrameIds.includes(frameId) && !record.superseded)
}

export function effectiveReading(state: PlateLibraryState, frameId: string) {
  const current = frameRecords(state, frameId).filter(record => !record.superseded).at(-1)
  if (!current) return state.frames.find(frame => frame.id === frameId)?.previousValidReading
  return current.wearReading
}

export function frameStatus(state: PlateLibraryState, frameId: string): PlateFrameStatus {
  const current = frameRecords(state, frameId).filter(record => !record.superseded).at(-1)
  if (current?.outcome === 'over-limit') return 'over-limit'
  if (candidateRecords(state, frameId).length) return 'held'
  return 'available'
}

export function statusLabel(status: PlateFrameStatus) {
  const labels: Record<PlateFrameStatus, string> = {
    held: '停备待认号',
    available: '上次读数合格',
    'over-limit': '超磨损线停用',
  }
  return labels[status]
}

export function statusTone(status: PlateFrameStatus) {
  return status === 'available' ? 'good' : status === 'over-limit' ? 'warn' : 'neutral'
}

export function confirmHold(state: PlateLibraryState, at: string): PlateLibraryState {
  if (!state.records.some(record => record.outcome === 'ambiguous' && !record.superseded)) return state
  const action = { type: 'hold-confirmed', at, note: '两框同时停备，明早辨清刻号后再归单。' } as const
  return { ...state, holdConfirmed: true, decisionAt: at, events: [action, ...state.events] }
}

export function resolveAmbiguousRecord(state: PlateLibraryState, recordId: string, frameId: string, at: string): PlateLibraryState {
  const record = state.records.find(item => item.id === recordId && item.outcome === 'ambiguous' && !item.superseded)
  if (!record || !record.candidateFrameIds.includes(frameId)) return state
  const resolved: InspectionRecord = {
    ...record,
    frameId,
    candidateFrameIds: [frameId],
    endingVisible: true,
    serialEnding: state.frames.find(frame => frame.id === frameId)?.serialEnding ?? record.serialEnding,
    outcome: 'over-limit',
    note: `明早刻号辨认为末位${state.frames.find(frame => frame.id === frameId)?.serialEnding ?? ''}；超线记录只归入该实物框。`,
  }
  const action = { type: 'ambiguous-resolved', at, recordId, frameId } as const
  return {
    ...state,
    holdConfirmed: false,
    decisionAt: at,
    records: state.records.map(item => item.id === recordId ? resolved : item),
    events: [action, ...state.events],
  }
}

export function revokeOverLimit(state: PlateLibraryState, frameId: string, at: string): PlateLibraryState {
  const frame = state.frames.find(item => item.id === frameId)
  const record = frameRecords(state, frameId).filter(item => !item.superseded && item.outcome === 'over-limit').at(-1)
  if (!frame || !record) return state
  const action = {
    type: 'over-limit-revoked',
    at,
    frameId,
    recordId: record.id,
    restoredReading: frame.previousValidReading,
  } as const
  return {
    ...state,
    records: state.records.map(item => item.id === record.id
      ? {
          ...item,
          superseded: true,
          note: `${item.note} 该记录已撤销为误测，不参与备版判定。`,
        }
      : item),
    events: [action, ...state.events],
  }
}

export function resetPlateLibrary(state: PlateLibraryState, at: string): PlateLibraryState {
  const action = { type: 'hold-reset', at } as const
  return { ...createInitialPlateLibraryState(), events: [action, ...state.events] }
}
