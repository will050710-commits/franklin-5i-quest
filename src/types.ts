export type GameStateMode =
  | 'EXPLORE'
  | 'CUTSCENE_CHEST'
  | 'SCROLL_QUIZ'
  | 'REWARD_FEEDBACK'
  | 'MAP_TRANSITION';

export type QuestionType = 'mcq' | 'tf' | 'speaking' | 'grand_quote';

export interface QuestionData {
  id: string;
  mapId: number;
  exerciseLabel: string;
  scrollTitle: string;
  type: QuestionType;
  prompt: string;
  subPrompt?: string;
  options?: string[];
  answerIndex?: number;
  hint: string;
  explanation?: string;
  keywords?: string[];
  modelAnswer?: string;
  kpFirstTry: number;
  kpRetry: number;
}

export interface MapMeta {
  id: number;
  mapKey: string;
  exercise: string;
  titleEn: string;
  titleVi: string;
  shortDesc: string;
  widthTiles: number;
  heightTiles: number;
  chestCount: number;
  bgmKey: 'bgm_adventure' | 'bgm_lab' | 'bgm_boss';
  ambientTheme: 'petals' | 'harbor' | 'autumn' | 'storm' | 'nasa' | 'sunset';
  accentColor: string;
  bgColor: string;
  isBossStage?: boolean;
}

export interface BossQuestion {
  id: string;
  round: number;
  type: 'mcq' | 'short';
  prompt: string;
  subPrompt?: string;
  options?: string[];
  answerIndex?: number;
  acceptedAnswers?: string[];
  quickSuggestions?: string[];
  hint: string;
  explanation: string;
  kpReward: number;
}

export interface ChestEntity {
  id: string;
  questionId: string;
  isGrand: boolean;
  opened: boolean;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  glow: Phaser.GameObjects.Image;
}

export interface QuizResolvedPayload {
  questionId: string;
  kpAwarded: number;
  firstTry: boolean;
  isGrandQuote: boolean;
}

export const GameEvents = {
  STATE_CHANGED: 'game:state-changed',
  MAP_LOADED: 'game:map-loaded',
  LETTERBOX_TOGGLE: 'ui:letterbox-toggle',
  DIM_TOGGLE: 'ui:dim-toggle',
  OPEN_SCROLL_QUIZ: 'ui:open-scroll-quiz',
  QUIZ_RESOLVED: 'game:quiz-resolved',
  KP_UPDATED: 'ui:kp-updated',
  SHOW_FLOATING_KP: 'ui:show-floating-kp',
  SHOW_BANNER: 'ui:show-banner',
  SHOW_CUTIN: 'ui:show-cutin',
  HIDE_CUTIN: 'ui:hide-cutin',
  TOGGLE_MAP_HUB: 'ui:toggle-map-hub',
  JUMP_TO_MAP: 'game:jump-to-map',
  SHOW_VICTORY: 'ui:show-victory',
  RESTART_QUEST: 'game:restart-quest',
} as const;
