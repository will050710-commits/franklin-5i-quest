import { MAPS_META } from '../data/mapsMeta';
import questionsData from '../data/questions_unit5i.json';
import type { QuestionData } from '../types';

const ALL_QUESTIONS = questionsData as QuestionData[];

class GameStateStore {
  public currentMapId = 1;
  public totalKP = 0;
  public combo = 0;
  public maxCombo = 0;
  public firstTryCount = 0;
  public retryCount = 0;
  public isMuted = false;
  public bossBestCorrect = 0;
  public bossDefeated = false;

  private openedChests = new Set<string>();
  private unlockedPortals = new Set<number>();

  public reset(): void {
    this.currentMapId = 1;
    this.totalKP = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.firstTryCount = 0;
    this.retryCount = 0;
    this.bossBestCorrect = 0;
    this.bossDefeated = false;
    this.openedChests.clear();
    this.unlockedPortals.clear();
  }

  public recordBossResult(correctCount: number, kpAwarded: number, defeated: boolean): void {
    if (correctCount > this.bossBestCorrect) {
      this.bossBestCorrect = correctCount;
    }
    if (defeated) {
      this.bossDefeated = true;
    }
    this.totalKP += kpAwarded;
  }

  public getQuestionById(id: string): QuestionData | undefined {
    return ALL_QUESTIONS.find((q) => q.id === id);
  }

  public getQuestionsForMap(mapId: number): QuestionData[] {
    return ALL_QUESTIONS.filter((q) => q.mapId === mapId);
  }

  public isChestOpened(questionId: string): boolean {
    return this.openedChests.has(questionId);
  }

  public markChestOpened(questionId: string, kpAwarded: number, firstTry: boolean): void {
    if (!this.openedChests.has(questionId)) {
      this.openedChests.add(questionId);
      this.totalKP += kpAwarded;
      if (firstTry) {
        this.combo += 1;
        this.firstTryCount += 1;
        if (this.combo > this.maxCombo) {
          this.maxCombo = this.combo;
        }
      } else {
        this.combo = 0;
        this.retryCount += 1;
      }
    }
  }

  public resetComboOnWrong(): void {
    this.combo = 0;
  }

  public getMapOpenedCount(mapId: number): number {
    if (mapId === 6) {
      return this.bossBestCorrect;
    }
    const mapQuestions = this.getQuestionsForMap(mapId);
    return mapQuestions.filter((q) => this.openedChests.has(q.id)).length;
  }

  public getMapTotalCount(mapId: number): number {
    const meta = MAPS_META.find((m) => m.id === mapId);
    return meta ? meta.chestCount : this.getQuestionsForMap(mapId).length;
  }

  public isMapComplete(mapId: number): boolean {
    if (mapId === 6) {
      return this.bossDefeated;
    }
    return this.getMapOpenedCount(mapId) >= this.getMapTotalCount(mapId);
  }

  public hasPortalAnimated(mapId: number): boolean {
    return this.unlockedPortals.has(mapId);
  }

  public markPortalAnimated(mapId: number): void {
    this.unlockedPortals.add(mapId);
  }

  public getTotalOpenedChests(): number {
    const worldChests = Array.from(this.openedChests).filter((id) => !id.startsWith('m6_')).length;
    return worldChests + this.bossBestCorrect;
  }

  public getTotalChests(): number {
    const worldTotal = ALL_QUESTIONS.filter((q) => q.mapId !== 6).length;
    return worldTotal + 5;
  }
}

export const gameState = new GameStateStore();
