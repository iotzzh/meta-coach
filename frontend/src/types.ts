export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
export type GoalType = 'cut' | 'maintain' | 'bulk';
export type InputMode = 'text' | 'voice' | 'photo' | 'delivery_screenshot';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface UserProfile {
  id: string;
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
  weeklyRatePct: number;
  checkInDay: number;
  proteinPerKg: number;
  currentCalorieBudget: number;
  currentProteinTarget: number;
  currentCarbsTarget: number;
  currentFatTarget: number;
  lastCheckInDate: string | null;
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
  date: string;
  mealType: MealType;
  inputMode: InputMode;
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
  confidence: number;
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
  confidence: number;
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

export interface DashboardPayload {
  today: string;
  aiMode: 'llm_vision' | 'local_semantic';
  profile: UserProfile;
  todayTotals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  todayMeals: MealLog[];
  tdee: TdeeSummary;
  checkIn: WeeklyCheckInProposal;
  adherence: AdherenceInsight;
}

export interface ParsedMealResult {
  mealType: MealType;
  summary: string;
  items: MealItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  parserSource: 'llm_vision' | 'local_semantic';
  coachNote: string;
}
