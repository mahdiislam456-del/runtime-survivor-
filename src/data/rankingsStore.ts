// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/data/rankingsStore.ts
// =============================================================================
// Persistent mock data store for Global Survivor Rankings
export interface RankingEntry {
  id: string;
  rank?: number;
  playerName: string;
  callsign: string;
  score: number;
  waveReached: number;
  patchesDeployed: number;
  primaryLanguage: 'Python 3' | 'JavaScript' | 'C++';
  bestComplexity: string;
  avgLatencyMs: number;
  timestamp: string;
  isCurrentPlayer?: boolean;
}

const STORAGE_KEY = 'runtime_survivor_global_rankings_v1';
const PLAYER_ID_KEY = 'runtime_survivor_player_id_v1';

const INITIAL_RANKINGS: RankingEntry[] = [
  {
    id: 'pilot_01',
    playerName: 'Ada Lovelace',
    callsign: 'ANALYTICAL_01',
    score: 34500,
    waveReached: 5,
    patchesDeployed: 18,
    primaryLanguage: 'Python 3',
    bestComplexity: 'O(log N)',
    avgLatencyMs: 1.4,
    timestamp: '2 hours ago'
  },
  {
    id: 'pilot_02',
    playerName: 'Edsger Dijkstra',
    callsign: 'SHORTEST_PATH',
    score: 29800,
    waveReached: 5,
    patchesDeployed: 15,
    primaryLanguage: 'C++',
    bestComplexity: 'O(N log N)',
    avgLatencyMs: 0.8,
    timestamp: '5 hours ago'
  },
  {
    id: 'pilot_03',
    playerName: 'Donald Knuth',
    callsign: 'TAOCP_MASTER',
    score: 26200,
    waveReached: 5,
    patchesDeployed: 14,
    primaryLanguage: 'Python 3',
    bestComplexity: 'O(1)',
    avgLatencyMs: 2.1,
    timestamp: '1 day ago'
  },
  {
    id: 'pilot_04',
    playerName: 'Grace Hopper',
    callsign: 'NANO_SECOND',
    score: 22400,
    waveReached: 4,
    patchesDeployed: 12,
    primaryLanguage: 'JavaScript',
    bestComplexity: 'O(N)',
    avgLatencyMs: 4.8,
    timestamp: '1 day ago'
  },
  {
    id: 'pilot_05',
    playerName: 'Tony Hoare',
    callsign: 'QUICK_PIVOT',
    score: 18900,
    waveReached: 4,
    patchesDeployed: 10,
    primaryLanguage: 'C++',
    bestComplexity: 'O(N log N)',
    avgLatencyMs: 1.1,
    timestamp: '2 days ago'
  },
  {
    id: 'pilot_06',
    playerName: 'Claude Shannon',
    callsign: 'ENTROPY_ZERO',
    score: 15400,
    waveReached: 3,
    patchesDeployed: 8,
    primaryLanguage: 'Python 3',
    bestComplexity: 'O(N)',
    avgLatencyMs: 6.2,
    timestamp: '3 days ago'
  },
  {
    id: 'pilot_07',
    playerName: 'Richard Karp',
    callsign: 'NP_COMPLETE',
    score: 11200,
    waveReached: 3,
    patchesDeployed: 6,
    primaryLanguage: 'JavaScript',
    bestComplexity: 'O(N log N)',
    avgLatencyMs: 8.9,
    timestamp: '4 days ago'
  },
  {
    id: 'pilot_08',
    playerName: 'Alan Turing',
    callsign: 'ENIGMA_CORE',
    score: 8500,
    waveReached: 2,
    patchesDeployed: 4,
    primaryLanguage: 'Python 3',
    bestComplexity: 'O(log N)',
    avgLatencyMs: 3.5,
    timestamp: '5 days ago'
  }
];

class RankingsStore {
  private getStoredEntries(): RankingEntry[] {
    if (typeof window === 'undefined') return INITIAL_RANKINGS;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_RANKINGS));
        return INITIAL_RANKINGS;
      }
      return JSON.parse(raw);
    } catch {
      return INITIAL_RANKINGS;
    }
  }

  private saveEntries(entries: RankingEntry[]) {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // storage quota or private browsing
    }
  }

  public getPlayerId(): string {
    if (typeof window === 'undefined') return 'current_player';
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      id = 'gladiator_' + Math.random().toString(36).substring(2, 8);
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  }

  public getRankings(filterLanguage?: string, filterWave?: number): RankingEntry[] {
    const list = this.getStoredEntries();
    const playerId = this.getPlayerId();

    let filtered = list.map((item) => ({
      ...item,
      isCurrentPlayer: item.id === playerId
    }));

    if (filterLanguage && filterLanguage !== 'all') {
      filtered = filtered.filter(
        (item) => item.primaryLanguage.toLowerCase().includes(filterLanguage.toLowerCase())
      );
    }

    if (filterWave && filterWave > 0) {
      filtered = filtered.filter((item) => item.waveReached >= filterWave);
    }

    // Sort by score descending
    filtered.sort((a, b) => b.score - a.score);

    // Assign 1-based ranks
    return filtered.map((entry, idx) => ({
      ...entry,
      rank: idx + 1
    }));
  }

  public submitPlayerRun(data: {
    playerName?: string;
    callsign?: string;
    score: number;
    waveReached: number;
    patchesDeployed: number;
    primaryLanguage?: string;
    bestComplexity?: string;
    avgLatencyMs?: number;
  }): { entry: RankingEntry; rank: number; isNewPersonalBest: boolean } {
    const entries = this.getStoredEntries();
    const playerId = this.getPlayerId();

    const existingIdx = entries.findIndex((e) => e.id === playerId);
    let isNewPersonalBest = false;

    let lang: 'Python 3' | 'JavaScript' | 'C++' = 'Python 3';
    if (data.primaryLanguage?.includes('script') || data.primaryLanguage === 'js') {
      lang = 'JavaScript';
    } else if (data.primaryLanguage?.includes('c++') || data.primaryLanguage === 'cpp') {
      lang = 'C++';
    }

    const newEntry: RankingEntry = {
      id: playerId,
      playerName: data.playerName?.trim() || 'You (Pilot)',
      callsign: data.callsign?.trim() || 'NEO_GLADIATOR',
      score: data.score,
      waveReached: data.waveReached,
      patchesDeployed: data.patchesDeployed,
      primaryLanguage: lang,
      bestComplexity: data.bestComplexity || 'O(N log N)',
      avgLatencyMs: data.avgLatencyMs ? Math.round(data.avgLatencyMs * 10) / 10 : 2.5,
      timestamp: 'Just now',
      isCurrentPlayer: true
    };

    if (existingIdx >= 0) {
      if (data.score >= entries[existingIdx].score) {
        entries[existingIdx] = newEntry;
        isNewPersonalBest = true;
      } else {
        // Keep personal best score, but update patches if higher
        entries[existingIdx].patchesDeployed = Math.max(
          entries[existingIdx].patchesDeployed,
          data.patchesDeployed
        );
      }
    } else {
      entries.push(newEntry);
      isNewPersonalBest = true;
    }

    this.saveEntries(entries);

    // Calculate updated rank
    const sorted = this.getRankings();
    const rank = sorted.findIndex((e) => e.id === playerId) + 1;

    return {
      entry: newEntry,
      rank: rank > 0 ? rank : sorted.length,
      isNewPersonalBest
    };
  }

  public resetToFactory() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  }
}

export const rankingsStore = new RankingsStore();
