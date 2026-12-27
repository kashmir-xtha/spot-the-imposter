import React, { createContext, useCallback, useContext, useMemo, useReducer } from 'react';
import { GamePhase, GameSettings, GameState, Player } from '../types';
import { avatars } from '../data/avatars';
import { ALL_CATEGORIES_ID, categories } from '../data/categories';
import { getEntityPool } from '../data/entities';
import { hintKey, pickHint } from '../data/hints';
import { assignUnique, pickRandom, pickUniqueIndices } from '../utils/random';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 20;
export const MIN_IMPOSTERS = 0;
export const CHAOS_MAX_RATIO = 0.5;
export const RECENT_WORDS_LIMIT = 20;

const allCategoryIds = categories.map((c) => c.id);

function defaultPlayerNames(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
}

/**
 * The top of the Chaos Mode range: floor(50% of players), never less than 1.
 * Exported so screens can display the same range the reducer will actually
 * randomize within.
 */
export function getMaxChaosImposters(playerCount: number): number {
  return Math.max(1, Math.floor(playerCount * CHAOS_MAX_RATIO));
}

/**
 * Resolves how many imposters a game should actually have. In Chaos Mode
 * this is randomized fresh every call (1 up to getMaxChaosImposters), so the
 * exact count is never known ahead of time — not even by the host, since it
 * happens the moment the game starts.
 */
function resolveImposterCount(settings: GameSettings): number {
  if (settings.chaosMode && settings.extremeMode) {
    // Extreme Chaos: anywhere from 0 to ALL players (both ends inclusive).
    return Math.floor(Math.random() * (settings.playerCount + 1));
  }
  if (settings.chaosMode) {
    const max = getMaxChaosImposters(settings.playerCount);
    return Math.floor(Math.random() * max) + 1;
  }
  return clampImposters(settings.imposterCount, settings.playerCount);
}

const initialState: GameState = {
  players: [],
  secretWord: '',
  secretCategoryId: null,
  currentPlayerIndex: 0,
  recentWords: [],
  secretHint: null,
  usedHints: {},
  settings: {
    playerCount: MIN_PLAYERS,
    imposterCount: 1,
    selectedCategoryIds: [ALL_CATEGORIES_ID],
    playerNames: defaultPlayerNames(MIN_PLAYERS),
    chaosMode: false,
    extremeMode: false,
    imposterHint: false,
  },
  phase: 'setup',
};

type Action =
  | { type: 'SET_PLAYER_COUNT'; count: number }
  | { type: 'SET_PLAYER_NAME'; index: number; name: string }
  | { type: 'SET_IMPOSTER_COUNT'; count: number }
  | { type: 'SET_CHAOS_MODE'; enabled: boolean }
  | { type: 'SET_EXTREME_MODE'; enabled: boolean }
  | { type: 'SET_IMPOSTER_HINT'; enabled: boolean }
  | { type: 'TOGGLE_CATEGORY'; id: string }
  | { type: 'SELECT_ALL_CATEGORIES' }
  | { type: 'START_GAME' }
  | { type: 'NEXT_PLAYER' }
  | { type: 'START_DISCUSSION' }
  | { type: 'END_GAME' }
  | { type: 'PLAY_AGAIN' }
  | { type: 'RESET_TO_HOME' };

function clampImposters(imposterCount: number, playerCount: number): number {
  return Math.max(MIN_IMPOSTERS, Math.min(imposterCount, playerCount));
}

function buildPlayers(
  names: string[],
  imposterCount: number,
): { players: Player[]; secretIndexForImposters: number[] } {
  const shuffledAvatars = assignUnique(
    avatars.map((a) => a.id),
    names.length,
  );
  const imposterIndices = pickUniqueIndices(names.length, imposterCount);
  const imposterSet = new Set(imposterIndices);

  const players: Player[] = names.map((name, index) => ({
    id: index,
    name,
    avatarId: shuffledAvatars[index],
    role: imposterSet.has(index) ? 'imposter' : 'player',
    hasRevealed: false,
  }));

  return { players, secretIndexForImposters: imposterIndices };
}

function resolveCategoryIds(selected: string[]): string[] {
  if (selected.length === 0 || selected.includes(ALL_CATEGORIES_ID)) {
    return allCategoryIds;
  }
  return selected;
}

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'SET_PLAYER_COUNT': {
      const playerCount = Math.max(MIN_PLAYERS, Math.min(action.count, MAX_PLAYERS));
      const existingNames = state.settings.playerNames;
      const playerNames = Array.from({ length: playerCount }, (_, i) =>
        existingNames[i] && existingNames[i].trim().length > 0
          ? existingNames[i]
          : `Player ${i + 1}`,
      );
      return {
        ...state,
        settings: {
          ...state.settings,
          playerCount,
          playerNames,
          imposterCount: clampImposters(state.settings.imposterCount, playerCount),
        },
      };
    }
    case 'SET_PLAYER_NAME': {
      const playerNames = [...state.settings.playerNames];
      playerNames[action.index] = action.name;
      return {
        ...state,
        settings: { ...state.settings, playerNames },
      };
    }
    case 'SET_IMPOSTER_COUNT': {
      return {
        ...state,
        settings: {
          ...state.settings,
          imposterCount: clampImposters(action.count, state.settings.playerCount),
        },
      };
    }
    case 'SET_CHAOS_MODE': {
      return {
        ...state,
        settings: { ...state.settings, chaosMode: action.enabled },
      };
    }
    case 'SET_EXTREME_MODE': {
      return {
        ...state,
        settings: { ...state.settings, extremeMode: action.enabled },
      };
    }
    case 'SET_IMPOSTER_HINT': {
      return {
        ...state,
        settings: { ...state.settings, imposterHint: action.enabled },
      };
    }
    case 'TOGGLE_CATEGORY': {
      const { selectedCategoryIds } = state.settings;
      if (action.id === ALL_CATEGORIES_ID) {
        return {
          ...state,
          settings: { ...state.settings, selectedCategoryIds: [ALL_CATEGORIES_ID] },
        };
      }
      const withoutAll = selectedCategoryIds.filter((id) => id !== ALL_CATEGORIES_ID);
      const isSelected = withoutAll.includes(action.id);
      let next = isSelected
        ? withoutAll.filter((id) => id !== action.id)
        : [...withoutAll, action.id];

      // If every individual category ends up selected, collapse to "All".
      if (next.length === allCategoryIds.length) {
        next = [ALL_CATEGORIES_ID];
      }
      if (next.length === 0) {
        next = [];
      }
      return {
        ...state,
        settings: { ...state.settings, selectedCategoryIds: next },
      };
    }
    case 'SELECT_ALL_CATEGORIES': {
      return {
        ...state,
        settings: { ...state.settings, selectedCategoryIds: [ALL_CATEGORIES_ID] },
      };
    }
    case 'START_GAME':
    case 'PLAY_AGAIN': {
      const resolvedCategoryIds = resolveCategoryIds(state.settings.selectedCategoryIds);
      const pool = getEntityPool(resolvedCategoryIds);
      // 1. Memory: skip anything played in the last 20 rounds.
      let candidates = pool.filter((e) => !state.recentWords.includes(e.word));

      // Pool too small (fewer than ~21 words)? Relax gradually: only avoid the
      // most recent word, and if even that leaves nothing, use the whole pool.
      if (candidates.length === 0) {
        const lastWord = state.recentWords[state.recentWords.length - 1];
        candidates = pool.filter((e) => e.word !== lastWord);
      }
      if (candidates.length === 0) candidates = pool;

      // 2. Double draw: pick one, throw it away, then pick again from the rest.
      const discarded = candidates.length > 1 ? pickRandom(candidates) : null;
      const afterDiscard = discarded
        ? candidates.filter((e) => e.word !== discarded.word)
        : candidates;
      const drawFrom = afterDiscard.length > 0 ? afterDiscard : candidates;

      const chosenEntry =
        drawFrom.length > 0
          ? pickRandom(drawFrom)
          : { word: 'Mystery', categoryId: resolvedCategoryIds[0] ?? null };
      const secretWord = chosenEntry.word;
      const secretCategoryId = chosenEntry.categoryId;
      const names =
        state.settings.playerNames.length === state.settings.playerCount
          ? state.settings.playerNames
          : defaultPlayerNames(state.settings.playerCount);
      const { players } = buildPlayers(names, resolveImposterCount(state.settings));
      // Pick ONE hint for the whole round (every imposter gets the same one),
      // avoiding hints this word has already used in earlier rounds.
      let secretHint: string | null = null;
      let usedHints = state.usedHints;
      if (state.settings.imposterHint && secretCategoryId) {
        const key = hintKey(secretCategoryId, secretWord);
        const picked = pickHint(secretCategoryId, secretWord, state.usedHints[key] ?? []);
        secretHint = picked.hint;
        if (picked.hint) {
          usedHints = { ...state.usedHints, [key]: picked.usedForWord };
        }
      }

      return {
        ...state,
        players,
        secretWord,
        secretCategoryId,
        secretHint,
        usedHints,
        currentPlayerIndex: 0,
        recentWords: [...state.recentWords, secretWord].slice(-RECENT_WORDS_LIMIT),
        phase: 'reveal' as GamePhase,
      };
    }
    case 'NEXT_PLAYER': {
      const players = state.players.map((p, idx) =>
        idx === state.currentPlayerIndex ? { ...p, hasRevealed: true } : p,
      );
      const isLast = state.currentPlayerIndex >= players.length - 1;
      return {
        ...state,
        players,
        currentPlayerIndex: isLast ? state.currentPlayerIndex : state.currentPlayerIndex + 1,
      };
    }
    case 'START_DISCUSSION': {
      return { ...state, phase: 'discussion' };
    }
    case 'END_GAME': {
      return { ...state, phase: 'results' };
    }
    case 'RESET_TO_HOME': {
      return {
        ...initialState,
        settings: state.settings,
        recentWords: state.recentWords,
        usedHints: state.usedHints,
      };
    }
    default:
      return state;
  }
}

type GameContextValue = {
  state: GameState;
  setPlayerCount: (count: number) => void;
  setImposterCount: (count: number) => void;
  setChaosMode: (enabled: boolean) => void;
  setExtremeMode: (enabled: boolean) => void;
  setImposterHint: (enabled: boolean) => void;
  toggleCategory: (id: string) => void;
  selectAllCategories: () => void;
  setPlayerName: (index: number, name: string) => void;
  startGame: () => void;
  nextPlayer: () => void;
  startDiscussion: () => void;
  endGame: () => void;
  playAgain: () => void;
  resetToHome: () => void;
  isConfigValid: boolean;
  effectiveCategoryIds: string[];
  categoryLabel: string;
  imposterLabel: string;
};

const GameContext = createContext<GameContextValue | undefined>(undefined);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const setPlayerCount = useCallback((count: number) => {
    dispatch({ type: 'SET_PLAYER_COUNT', count });
  }, []);

  const setImposterCount = useCallback((count: number) => {
    dispatch({ type: 'SET_IMPOSTER_COUNT', count });
  }, []);

  const setChaosMode = useCallback((enabled: boolean) => {
    dispatch({ type: 'SET_CHAOS_MODE', enabled });
  }, []);

  const setExtremeMode = useCallback((enabled: boolean) => {
    dispatch({ type: 'SET_EXTREME_MODE', enabled });
  }, []);

  const setImposterHint = useCallback((enabled: boolean) => {
    dispatch({ type: 'SET_IMPOSTER_HINT', enabled });
  }, []);

  const toggleCategory = useCallback((id: string) => {
    dispatch({ type: 'TOGGLE_CATEGORY', id });
  }, []);

  const selectAllCategories = useCallback(() => {
    dispatch({ type: 'SELECT_ALL_CATEGORIES' });
  }, []);

  const setPlayerName = useCallback((index: number, name: string) => {
    dispatch({ type: 'SET_PLAYER_NAME', index, name });
  }, []);

  const startGame = useCallback(() => {
    dispatch({ type: 'START_GAME' });
  }, []);

  const nextPlayer = useCallback(() => {
    dispatch({ type: 'NEXT_PLAYER' });
  }, []);

  const startDiscussion = useCallback(() => {
    dispatch({ type: 'START_DISCUSSION' });
  }, []);

  const endGame = useCallback(() => {
    dispatch({ type: 'END_GAME' });
  }, []);

  const playAgain = useCallback(() => {
    dispatch({ type: 'PLAY_AGAIN' });
  }, []);

  const resetToHome = useCallback(() => {
    dispatch({ type: 'RESET_TO_HOME' });
  }, []);

  const effectiveCategoryIds = useMemo(
    () => resolveCategoryIds(state.settings.selectedCategoryIds),
    [state.settings.selectedCategoryIds],
  );

  const isConfigValid = useMemo(() => {
    const { playerCount, imposterCount, selectedCategoryIds, chaosMode } = state.settings;
    const imposterValid = chaosMode || (imposterCount >= MIN_IMPOSTERS && imposterCount <= playerCount);
    return playerCount >= MIN_PLAYERS && imposterValid && selectedCategoryIds.length > 0;
  }, [state.settings]);

  const categoryLabel = useMemo(() => {
    const { selectedCategoryIds } = state.settings;
    if (selectedCategoryIds.length === 0) return 'Select categories';
    if (selectedCategoryIds.includes(ALL_CATEGORIES_ID)) return 'All Categories';
    if (selectedCategoryIds.length === 1) {
      const found = categories.find((c) => c.id === selectedCategoryIds[0]);
      return found ? found.label : '1 Category';
    }
    return `${selectedCategoryIds.length} Categories`;
  }, [state.settings]);

  const imposterLabel = useMemo(() => {
    const { chaosMode, extremeMode, imposterCount, playerCount } = state.settings;
    if (chaosMode && extremeMode) return `Extreme Chaos (0–${playerCount})`;
    if (chaosMode) {
      const max = getMaxChaosImposters(playerCount);
      return max > 1 ? `Chaos Mode (1–${max})` : 'Chaos Mode';
    }
    if (imposterCount === 0) return '??? Imposters';
    return `${imposterCount} Imposter${imposterCount > 1 ? 's' : ''}`;
  }, [state.settings]);

  const value: GameContextValue = {
    state,
    setPlayerCount,
    setImposterCount,
    setChaosMode,
    setExtremeMode,
    setImposterHint,
    toggleCategory,
    selectAllCategories,
    setPlayerName,
    startGame,
    nextPlayer,
    startDiscussion,
    endGame,
    playAgain,
    resetToHome,
    isConfigValid,
    effectiveCategoryIds,
    categoryLabel,
    imposterLabel,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return ctx;
}
