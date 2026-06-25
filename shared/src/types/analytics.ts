export interface Analytics {
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  currentStreak: number;
  longestStreak: number;
  averageRuntime: number;
  averageMemory: number;
  languagesUsed: Record<string, number>;
  monthlyProgress: Record<string, number>;
}
