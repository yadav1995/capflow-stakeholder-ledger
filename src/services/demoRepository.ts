import { CapTableState } from '../types/capTable';
import { createSeedState, STORAGE_KEY } from '../data/seedData';

export function loadDemoState(): CapTableState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveDemoState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<CapTableState>;
    if (!parsed || !parsed.company || !Array.isArray(parsed.stakeholders)) {
      const seed = createSeedState();
      saveDemoState(seed);
      return seed;
    }
    return {
      ...createSeedState(),
      ...parsed,
      unsupportedRecords: Array.isArray(parsed.unsupportedRecords)
        ? parsed.unsupportedRecords
        : [],
      importBatches: Array.isArray(parsed.importBatches) ? parsed.importBatches : [],
      auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : [],
    };
  } catch {
    return createSeedState();
  }
}

export function saveDemoState(state: CapTableState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function resetDemoState(): CapTableState {
  const seed = createSeedState();
  saveDemoState(seed);
  return seed;
}

const VIEW_PREF_KEY = 'capflow-ledger-view-pref-v1';

export function loadViewPreference(): 'basic' | 'fully_diluted' {
  try {
    const val = window.localStorage.getItem(VIEW_PREF_KEY);
    return val === 'fully_diluted' ? 'fully_diluted' : 'basic';
  } catch {
    return 'basic';
  }
}

export function saveViewPreference(view: 'basic' | 'fully_diluted'): void {
  try {
    window.localStorage.setItem(VIEW_PREF_KEY, view);
  } catch {
    // Ignore
  }
}
