import type {
  ActivityLevel,
  AdherenceInsight,
  DailyMetricPoint,
  MealLog,
  TdeeSummary,
  UserProfile,
  WeeklyCheckInProposal,
  WeightEntry,
} from './types.js';

/**
 * Deterministic Dynamic TDEE & Trend Weight Algorithm Engine
 *
 * Core principle:
 * - LLMs parse unstructured human food inputs (text/voice/photo/screenshot).
 * - Pure deterministic mathematics calculates trend weight, true dynamic TDEE,
 *   and weekly budget adjustments. NEVER let an LLM guess metabolic math.
 */

export const KCAL_PER_KG_TISSUE = 7700;
export const EWMA_ALPHA_DAILY = 0.15;
export const TDEE_WINDOW_DAYS = 14;
export const TDEE_SMOOTHING_ALPHA = 0.14;
export const MAX_DAILY_TDEE_DRIFT = 25; // kcal/day clamp against water-weight noise

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.25,
  light: 1.4,
  moderate: 1.55,
  active: 1.72,
};

/** Parse YYYY-MM-DD into UTC midnight Date to avoid timezone drift */
export function parseDateUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDateUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDaysUTC(dateStr: string, days: number): string {
  const dt = parseDateUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateUTC(dt);
}

export function diffDaysUTC(startStr: string, endStr: string): number {
  const a = parseDateUTC(startStr).getTime();
  const b = parseDateUTC(endStr).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Mifflin-St Jeor equation for initial prior TDEE before enough weigh-in & intake
 * observations accumulate.
 */
export function calculatePriorTdee(profile: UserProfile, referenceWeightKg: number): number {
  const bmr =
    profile.sex === 'male'
      ? 10 * referenceWeightKg + 6.25 * profile.heightCm - 5 * profile.age + 5
      : 10 * referenceWeightKg + 6.25 * profile.heightCm - 5 * profile.age - 161;
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[profile.activityLevel]);
}

/**
 * Compute daily macro targets deterministically from calorie budget and trend weight.
 */
export function computeMacroTargets(
  calorieBudget: number,
  trendWeightKg: number,
  proteinPerKg: number
): { protein: number; carbs: number; fat: number } {
  const protein = Math.round(clamp(trendWeightKg * proteinPerKg, 60, 260));
  const proteinKcal = protein * 4;

  // Hormonal health fat floor: at least 0.7g/kg or 25% of calories
  const minFatGrams = Math.round(trendWeightKg * 0.7);
  const pctFatGrams = Math.round((calorieBudget * 0.25) / 9);
  const fat = Math.max(minFatGrams, pctFatGrams, 35);
  const fatKcal = fat * 9;

  const remainingKcal = Math.max(calorieBudget - proteinKcal - fatKcal, 200);
  const carbs = Math.round(remainingKcal / 4);

  return { protein, carbs, fat };
}

/**
 * Core Engine: Computes EWMA trend weight series and dynamic rolling energy-balance TDEE.
 *
 * Mathematical model:
 * 1. Trend Weight (EWMA with gap-aware decay):
 *    T_t = alpha_gap * W_t + (1 - alpha_gap) * T_{t-1}
 *    where alpha_gap = 1 - (1 - alpha)^gapDays
 *
 * 2. Rolling Energy Balance over window W (up to 14 days):
 *    RawTDEE_t = MeanIntake(t-W..t) - ((T_t - T_{t-W}) * 7700) / W
 *
 * 3. Bayesian-style Confidence Blending + Damped EMA:
 *    confidence = 0.5 * (weightDays14d / 10) + 0.5 * (intakeDays14d / 12), clamped [0, 1]
 *    TargetTDEE_t = (1 - confidence) * PriorTDEE + confidence * RawTDEE_t
 *    DynamicTDEE_t = DynamicTDEE_{t-1} + clamp(alpha_tdee * (TargetTDEE_t - DynamicTDEE_{t-1}), -25, +25)
 */
export function computeDynamicTdee(
  profile: UserProfile,
  weights: WeightEntry[],
  meals: MealLog[],
  todayDate: string
): TdeeSummary {
  const sortedWeights = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const weightMap = new Map<string, number>();
  for (const w of sortedWeights) {
    weightMap.set(w.date, w.weightKg);
  }

  // Aggregate daily calorie intake
  const intakeMap = new Map<string, number>();
  for (const meal of meals) {
    intakeMap.set(meal.date, (intakeMap.get(meal.date) ?? 0) + meal.totalCalories);
  }

  // Determine timeline span (at least 14 days ending today, or from earliest entry)
  const allDates = [
    ...sortedWeights.map((w) => w.date),
    ...meals.map((m) => m.date),
    addDaysUTC(todayDate, -13),
  ].sort();
  const startDate = allDates[0] <= todayDate ? allDates[0] : todayDate;
  const totalDays = Math.max(1, diffDaysUTC(startDate, todayDate) + 1);

  const initialWeight = sortedWeights[0]?.weightKg ?? 70;
  const priorTdee = calculatePriorTdee(profile, initialWeight);

  const series: DailyMetricPoint[] = [];
  let trendWeight: number | null = null;
  let daysSinceLastWeighIn = 0;
  let dynamicTdee = priorTdee;

  for (let i = 0; i < totalDays; i++) {
    const date = addDaysUTC(startDate, i);
    const scaleWeight = weightMap.get(date) ?? null;
    const intake = intakeMap.has(date) ? Math.round(intakeMap.get(date)!) : null;

    // 1. Update EWMA Trend Weight
    if (scaleWeight !== null) {
      if (trendWeight === null) {
        trendWeight = scaleWeight;
      } else {
        const gap = Math.max(1, daysSinceLastWeighIn + 1);
        const gapAlpha = 1 - Math.pow(1 - EWMA_ALPHA_DAILY, gap);
        trendWeight = gapAlpha * scaleWeight + (1 - gapAlpha) * trendWeight;
      }
      daysSinceLastWeighIn = 0;
    } else if (trendWeight !== null) {
      daysSinceLastWeighIn += 1;
    }

    // 2. Rolling Energy Balance Window
    const windowSize = Math.min(TDEE_WINDOW_DAYS, i);
    let rawObservedTdee: number | null = null;

    // Count data completeness in last 14 days (including today)
    const lookbackStart = Math.max(0, i - (TDEE_WINDOW_DAYS - 1));
    let weightDaysInWindow = 0;
    let intakeDaysInWindow = 0;
    let intakeSum = 0;

    for (let j = lookbackStart; j <= i; j++) {
      const d = addDaysUTC(startDate, j);
      if (weightMap.has(d)) weightDaysInWindow++;
      if (intakeMap.has(d)) {
        intakeDaysInWindow++;
        intakeSum += intakeMap.get(d)!;
      }
    }

    // Confidence grows smoothly as user logs >= 5 days up to 14 days
    const weightScore = clamp(weightDaysInWindow / 10, 0, 1);
    const intakeScore = clamp(intakeDaysInWindow / 12, 0, 1);
    const confidence = round2(0.5 * weightScore + 0.5 * intakeScore);

    if (windowSize >= 5 && trendWeight !== null && intakeDaysInWindow >= 4) {
      const prevPoint = series[i - windowSize];
      if (prevPoint && prevPoint.trendWeightKg !== null) {
        const avgIntake = intakeSum / intakeDaysInWindow;
        const deltaTrendKg = trendWeight - prevPoint.trendWeightKg;
        const energyBalanceOffset = (deltaTrendKg * KCAL_PER_KG_TISSUE) / windowSize;
        const candidateRaw = avgIntake - energyBalanceOffset;

        // Clamp implausible physiological spikes (e.g. sudden travel water retention)
        rawObservedTdee = Math.round(clamp(candidateRaw, priorTdee * 0.55, priorTdee * 1.65));

        const blendedTarget = (1 - confidence) * priorTdee + confidence * rawObservedTdee;
        const rawStep = TDEE_SMOOTHING_ALPHA * (blendedTarget - dynamicTdee);
        const clampedStep = clamp(rawStep, -MAX_DAILY_TDEE_DRIFT, MAX_DAILY_TDEE_DRIFT);
        dynamicTdee = dynamicTdee + clampedStep;
      }
    }

    series.push({
      date,
      scaleWeightKg: scaleWeight !== null ? round2(scaleWeight) : null,
      trendWeightKg: trendWeight !== null ? round2(trendWeight) : null,
      intakeCalories: intake,
      dynamicTdee: Math.round(dynamicTdee),
      rawObservedTdee,
      confidence,
      calorieBudget: profile.currentCalorieBudget,
    });
  }

  const latest = series[series.length - 1];
  const point7dAgo = series[Math.max(0, series.length - 8)];

  const currentTrendWeightKg = latest.trendWeightKg ?? initialWeight;
  const prevTrendWeight7d = point7dAgo.trendWeightKg ?? currentTrendWeightKg;
  const trendWeightDelta7d = round2(currentTrendWeightKg - prevTrendWeight7d);
  const tdeeDelta7d = latest.dynamicTdee - point7dAgo.dynamicTdee;

  // Compute 7-day and 14-day averages
  const last7 = series.slice(-7);
  const last14 = series.slice(-14);

  const intakes7 = last7.filter((p) => p.intakeCalories !== null).map((p) => p.intakeCalories!);
  const intakes14 = last14.filter((p) => p.intakeCalories !== null).map((p) => p.intakeCalories!);

  const avgIntake7d = intakes7.length
    ? Math.round(intakes7.reduce((s, v) => s + v, 0) / intakes7.length)
    : 0;
  const avgIntake14d = intakes14.length
    ? Math.round(intakes14.reduce((s, v) => s + v, 0) / intakes14.length)
    : 0;

  const loggedWeightDays14d = last14.filter((p) => p.scaleWeightKg !== null).length;
  const loggedIntakeDays14d = intakes14.length;

  const lastKnownScaleWeight =
    [...series].reverse().find((p) => p.scaleWeightKg !== null)?.scaleWeightKg ?? null;

  return {
    priorTdee,
    currentDynamicTdee: latest.dynamicTdee,
    tdeeDelta7d,
    currentScaleWeightKg: lastKnownScaleWeight,
    currentTrendWeightKg,
    trendWeightDelta7d,
    avgIntake7d,
    avgIntake14d,
    confidence: latest.confidence,
    loggedWeightDays14d,
    loggedIntakeDays14d,
    series,
  };
}

/**
 * Weekly Check-in Engine:
 * Runs on Check-in Day (or on-demand preview) to compute next week's calorie & macro budget
 * from deterministic dynamic TDEE and goal rate.
 */
export function computeWeeklyCheckIn(
  profile: UserProfile,
  summary: TdeeSummary,
  todayDate: string
): WeeklyCheckInProposal {
  const dayOfWeek = parseDateUTC(todayDate).getUTCDay();
  const isCheckInDayToday = dayOfWeek === profile.checkInDay;
  const daysSinceLastCheckIn = profile.lastCheckInDate
    ? Math.max(0, diffDaysUTC(profile.lastCheckInDate, todayDate))
    : 7;

  // Target weekly weight change in kg
  const effectiveWeeklyRatePct =
    profile.goalType === 'maintain' ? 0 : profile.weeklyRatePct;
  const targetWeeklyDeltaKg = round2((summary.currentTrendWeightKg * effectiveWeeklyRatePct) / 100);
  const dailyEnergyDelta = Math.round((targetWeeklyDeltaKg * KCAL_PER_KG_TISSUE) / 7);

  // Safety floors & ceilings
  const minSafeCalories = profile.sex === 'female' ? 1200 : 1400;
  const maxSafeCalories = summary.currentDynamicTdee + 700;

  const rawRecommended = summary.currentDynamicTdee + dailyEnergyDelta;
  const recommendedBudget = Math.round(clamp(rawRecommended, minSafeCalories, maxSafeCalories));
  const budgetDelta = recommendedBudget - profile.currentCalorieBudget;

  const recommendedMacros = computeMacroTargets(
    recommendedBudget,
    summary.currentTrendWeightKg,
    profile.proteinPerKg
  );

  const goalLabel =
    profile.goalType === 'cut' ? '减脂' : profile.goalType === 'bulk' ? '增肌' : '维持体重';
  const signDelta = budgetDelta >= 0 ? `+${budgetDelta}` : `${budgetDelta}`;
  const signWeight = summary.trendWeightDelta7d >= 0 ? `+${summary.trendWeightDelta7d}` : `${summary.trendWeightDelta7d}`;

  let rationale: string;
  if (Math.abs(budgetDelta) <= 25) {
    rationale = `过去 7 天你的趋势体重变化 ${signWeight} kg，动态 TDEE 稳定在 ${summary.currentDynamicTdee} kcal。当前预算与你的真实代谢高度匹配，下周保持节奏即可。`;
  } else if (budgetDelta > 0) {
    rationale = `系统监测到你的真实动态 TDEE 已回升至 ${summary.currentDynamicTdee} kcal（趋势体重 7 日变化 ${signWeight} kg）。为匹配「${goalLabel}」目标，下周为你上调 ${signDelta} kcal 预算，吃得更舒心也能稳步达成目标。`;
  } else {
    rationale = `结合过去 14 天的能量守恒反推，你当前的真实动态 TDEE 为 ${summary.currentDynamicTdee} kcal（趋势体重 7 日变化 ${signWeight} kg）。为贴合「${goalLabel}」进度，下周温和微调 ${signDelta} kcal，无需极端节食。`;
  }

  const formulaBreakdown = `动态 TDEE (${summary.currentDynamicTdee} kcal) ${dailyEnergyDelta >= 0 ? '+' : '-'} 目标每日差额 (${Math.abs(dailyEnergyDelta)} kcal) = ${recommendedBudget} kcal/天`;

  return {
    checkInDate: todayDate,
    isCheckInDayToday,
    daysSinceLastCheckIn,
    previousBudget: profile.currentCalorieBudget,
    recommendedBudget,
    budgetDelta,
    recommendedMacros,
    observedTdee: summary.currentDynamicTdee,
    trendWeightKg: summary.currentTrendWeightKg,
    trendWeightDelta7d: summary.trendWeightDelta7d,
    targetWeeklyDeltaKg,
    confidence: summary.confidence,
    rationale,
    formulaBreakdown,
  };
}

/**
 * Adherence-Neutral Emotional Engine (MacroFactor-inspired):
 * Zero red alarms, zero guilt, pure calm perspective + optional gentle rebalancing.
 */
export function analyzeAdherenceNeutral(
  todayIntake: number,
  dailyBudget: number
): AdherenceInsight {
  const varianceKcal = Math.round(todayIntake - dailyBudget);
  const theoreticalFatDeltaKg = round2(varianceKcal / KCAL_PER_KG_TISSUE);
  const monthlyAvgDailyImpactKcal = Math.round(varianceKcal / 30);

  if (varianceKcal <= 80 && varianceKcal >= -200) {
    return {
      status: 'on_track',
      todayIntake,
      dailyBudget,
      varianceKcal,
      theoreticalFatDeltaKg,
      monthlyAvgDailyImpactKcal,
      headline: '节奏很稳，代谢引擎持续校准中',
      reassurance:
        '你今天的记录非常完整。无论摄入略高或略低，诚实记录本身就是让动态 TDEE 算法越来越准的关键。',
      gentleRebalanceDailyTrim: 0,
      rebalanceDays: 0,
    };
  }

  if (varianceKcal < -200) {
    return {
      status: 'under_target',
      todayIntake,
      dailyBudget,
      varianceKcal,
      theoreticalFatDeltaKg,
      monthlyAvgDailyImpactKcal,
      headline: `今日还有 ${Math.abs(varianceKcal)} kcal 余裕`,
      reassurance:
        '如果还没吃晚饭，可以放心补充优质蛋白和碳水；如果今天确实不饿，也不必强迫自己凑数，算法会自然平滑长期均值。',
      gentleRebalanceDailyTrim: 0,
      rebalanceDays: 0,
    };
  }

  // Surplus cases: calm, warm, zero punishment!
  const isHighSurplus = varianceKcal > 400;
  const rebalanceDays = 3;
  // Cap gentle trim at 150 kcal/day to prevent restrict-binge cycles
  const gentleRebalanceDailyTrim = Math.min(150, Math.round(varianceKcal / rebalanceDays));

  return {
    status: isHighSurplus ? 'high_surplus' : 'mild_surplus',
    todayIntake,
    dailyBudget,
    varianceKcal,
    theoreticalFatDeltaKg,
    monthlyAvgDailyImpactKcal,
    headline: isHighSurplus
      ? `今日享受了一顿丰盛的餐食（+${varianceKcal} kcal），完全不必焦虑`
      : `今日略高于预算 +${varianceKcal} kcal，属于正常生活波动`,
    reassurance: `按能量守恒换算，今天的盈余理论上仅相当于 +${Math.abs(theoreticalFatDeltaKg).toFixed(2)} kg 组织波动，平摊到 30 天里每天不过 +${monthlyAvgDailyImpactKcal} kcal——对你的长期趋势几乎没有影响。明天照常生活，或选择温和微调即可。`,
    gentleRebalanceDailyTrim,
    rebalanceDays,
  };
}
