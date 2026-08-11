// Selbst gestaltete Kürzel + Farben statt gescrapter Vereinslogos (Urheberrecht).
export interface OpponentInfo {
  short: string;
  color: string;
}

const OPPONENTS: Record<string, OpponentInfo> = {
  'ZSC Lions': { short: 'ZSC', color: '#1d4ed8' },
  'Lausanne HC': { short: 'LHC', color: '#dc2626' },
  'EV Zug': { short: 'EVZ', color: '#2563eb' },
  'HC Lugano': { short: 'LUG', color: '#0f172a' },
  'EHC Kloten': { short: 'EHC', color: '#ca8a04' },
  'SCRJ Lakers': { short: 'SCRJ', color: '#15803d' },
  'SC Bern': { short: 'SCB', color: '#eab308' },
  'HC Davos': { short: 'HCD', color: '#1e3a8a' },
  'Fribourg-Gotteron': { short: 'FR', color: '#b91c1c' },
  'EHC Biel': { short: 'EHCB', color: '#27272a' },
  'HC Ambri-Piotta': { short: 'HCAP', color: '#1e40af' },
  'HC Ajoie': { short: 'HCA', color: '#e11d48' },
  'Geneve-Servette HC': { short: 'GSHC', color: '#b45309' },
};

const FALLBACK: OpponentInfo = { short: '???', color: '#6b7280' };

export function getOpponentInfo(opponent: string): OpponentInfo {
  return OPPONENTS[opponent] ?? { ...FALLBACK, short: opponent.slice(0, 3).toUpperCase() };
}
