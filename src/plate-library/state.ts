import { readPlateLibraryState, writePlateLibraryState } from '../core/plateStorage'
import {
  confirmHold,
  createInitialPlateLibraryState,
  resetPlateLibrary,
  resolveAmbiguousRecord,
  revokeOverLimit,
} from './rules'
import type { PlateLibraryState } from './types'

function nowIso() {
  return new Date().toISOString()
}

export function createPlateLibraryStore() {
  let current: PlateLibraryState = readPlateLibraryState() ?? createInitialPlateLibraryState()

  function commit(next: PlateLibraryState) {
    const error = writePlateLibraryState(next)
    if (!error) current = next
    return error
  }

  return {
    state: () => current,
    confirmHold() {
      return commit(confirmHold(current, nowIso()))
    },
    resolve(recordId: string, frameId: string) {
      return commit(resolveAmbiguousRecord(current, recordId, frameId, nowIso()))
    },
    revoke(frameId: string) {
      return commit(revokeOverLimit(current, frameId, nowIso()))
    },
    reset() {
      return commit(resetPlateLibrary(current, nowIso()))
    },
  }
}

export const plateLibraryStore = createPlateLibraryStore()
