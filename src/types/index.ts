export type PlayerRole = 'player' | 'imposter';

export type Player = {
  id: number;
  name: string;
  avatarId: string;
  role: PlayerRole;
  hasRevealed: boolean;
};

export type CategoryId = string;

export type Category = {
  id: CategoryId;
  label: string;
  icon: string;
  group: CategoryGroup;
};

export type CategoryGroup =
  | 'Sports'
  | 'Entertainment'
  | 'People & Society'
  | 'Nature & Animals'
  | 'Lifestyle';

export type GameSettings = {
  playerCount: number;
  imposterCount: number;
  selectedCategoryIds: CategoryId[];
  playerNames: string[];
  /**
   * When true, the imposter count is randomized fresh at the start of every
   * game (1 up to floor(50% of players)) instead of using `imposterCount`.
   * Nobody knows the no. of imposters.
   */
  chaosMode: boolean;
    /**
   * Only applies while chaosMode is on. When true, the imposter count is
   * randomized from 0 up to ALL players (instead of 1 to 50%).
   */
  extremeMode: boolean;
  /** When true, imposters also see a hint word (see data/hints.ts). */
  imposterHint: boolean;
};

export type GamePhase =
  | 'setup'
  | 'reveal'
  | 'discussion'
  | 'results';

export type GameState = {
  players: Player[];
  secretWord: string;
  secretCategoryId: CategoryId | null;
  currentPlayerIndex: number;
  recentWords: string[];
  secretHint: string | null;
  usedHints: Record<string, string[]>;
  settings: GameSettings;
  phase: GamePhase;
};

export type Avatar = {
  id: string;
  emoji: string;
  label: string;
  color: string;
};
