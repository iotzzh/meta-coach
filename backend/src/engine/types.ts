export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
export type GoalType = 'cut' | 'maintain' | 'bulk';

export interface UserProfile {
  id: string;
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
  /** Target weekly rate as percentage of body weight (e.g. -0.5 for cut, 0 for maintain, +0.25 for bulk) */
  weeklyRatePct: number;
  /** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
  checkInDay: number;
  /** Protein target in g per kg of trend body weight */
  proteinPerKg: number;
  /** Current active daily calorie budget (updated on weekly check-in) */
  currentCalorieBudget: number;
  currentProteinTarget: number;
  currentCarbsTarget: number;
  currentFatTarget: number;
  lastCheckInDate: string | null;
}

export interface WeightEntry {
  date: string; // YYYY-MM-DD
  weightKg: number;
  note?: string;
}

export interface MealItem {
  name: string;
  portionNote: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: number;
}

export interface MealLog {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  inputMode: 'text' | 'voice' | 'photo' | 'delivery_screenshot';
  rawInput: string;
  summary: string;
  items: MealItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  createdAt: string;
}

export interface DailyMetricPoint {
  date: string;
  scaleWeightKg: number | null;
  trendWeightKg: number | null;
  intakeCalories: number | null;
  dynamicTdee: number;
  rawObservedTdee: number | null;
  confidence: number; // 0 to 1
  calorieBudget: number;
}

export interface TdeeSummary {
  priorTdee: number;
  currentDynamicTdee: number;
  tdeeDelta7d: number;
  currentScaleWeightKg: number | null;
  currentTrendWeightKg: number;
  trendWeightDelta7d: number;
  avgIntake7d: number;
  avgIntake14d: number;
  confidence: number; // 0 to 1
  loggedWeightDays14d: number;
  loggedIntakeDays14d: number;
  series: DailyMetricPoint[];
}

export interface WeeklyCheckInProposal {
  checkInDate: string;
  isCheckInDayToday: boolean;
  daysSinceLastCheckIn: number;
  previousBudget: number;
  recommendedBudget: number;
  budgetDelta: number;
  recommendedMacros: {
    protein: number;
    carbs: number;
    fat: number;
  };
  observedTdee: number;
  trendWeightKg: number;
  trendWeightDelta7d: number;
  targetWeeklyDeltaKg: number;
  confidence: number;
  rationale: string;
  formulaBreakdown: string;
}

export interface AdherenceInsight {
  status: 'on_track' | 'mild_surplus' | 'high_surplus' | 'under_target';
  todayIntake: number;
  dailyBudget: number;
  varianceKcal: number;
  theoreticalFatDeltaKg: number;
  monthlyAvgDailyImpactKcal: number;
  headline: string;
  reassurance: string;
  gentleRebalanceDailyTrim: number;
  rebalanceDays: number;
}
