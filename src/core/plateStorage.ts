import type { InspectionOutcome, PlateLibraryEvent, PlateLibraryState } from '../plate-library/types'

const key = 'xuzhe-76-screen-moire:plate-library:v1'
const outcomes: InspectionOutcome[] = ['pass', 'over-limit', 'ambiguous']

function isRecord(value: unknown) {
  const record = value as Record<string, unknown>
  return typeof record.id === 'string'
    && (typeof record.frameId === 'string' || record.frameId === null)
    && Array.isArray(record.candidateFrameIds)
    && typeof record.serialEnding === 'string'
    && typeof record.endingVisible === 'boolean'
    && typeof record.wearReading === 'number'
    && typeof record.wearLimit === 'number'
    && outcomes.includes(record.outcome as InspectionOutcome)
    && typeof record.measuredAt === 'string'
    && typeof record.note === 'string'
    && typeof record.superseded === 'boolean'
}

function validState(data: unknown): data is PlateLibraryState {
  const state = data as PlateLibraryState
  return Array.isArray(state.frames)
    && state.frames.every(frame => typeof frame.id === 'string' && typeof frame.name === 'string')
    && Array.isArray(state.records)
    && state.records.every(isRecord)
    && typeof state.holdConfirmed === 'boolean'
    && (state.decisionAt === null || typeof state.decisionAt === 'string')
    && Array.isArray(state.events)
    && state.events.every((event: PlateLibraryEvent) => typeof event.type === 'string' && typeof event.at === 'string')
}

export function readPlateLibraryState(): PlateLibraryState | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    return validState(data) ? data : undefined
  } catch {
    return undefined
  }
}

export function writePlateLibraryState(state: PlateLibraryState) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存版库决定，请释放存储空间后重试。'
  }
}
