import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysUTC,
  analyzeAdherenceNeutral,
  calculatePriorTdee,
  computeDynamicTdee,
  computeMacroTargets,
  computeWeeklyCheckIn,
} from './tdeeEngine.js';
import type { MealLog, UserProfile, WeightEntry } from './types.js';

const baseProfile: UserProfile = {
  id: 'u1',
  name: 'Alex',
  sex: 'male',
  age: 29,
  heightCm: 176,
  activityLevel: 'moderate',
  goalType: 'cut',
  weeklyRatePct: -0.5,
  checkInDay: 0, // Sunday
  proteinPerKg: 1.8,
  currentCalorieBudget: 2100,
  currentProteinTarget: 135,
  currentCarbsTarget: 230,
  currentFatTarget: 65,
  lastCheckInDate: '2026-12-06',
};

describe('Deterministic Dynamic TDEE Engine', () => {
  it('computes Mifflin-St Jeor prior TDEE accurately', () => {
    // 10*75 + 6.25*176 - 5*29 + 5 = 750 + 1100 - 145 + 5 = 1710 BMR * 1.55 = 2650.5 -> 2651
    const prior = calculatePriorTdee(baseProfile, 75);
    assert.equal(prior, 2651);
  });

  it('smooths noisy scale weight into monotonic EWMA trend weight', () => {
    const start = '2026-11-16';
    const weights: WeightEntry[] = [];
    const meals: MealLog[] = [];

    // True weight drops 0.5kg/week (~0.0714 kg/day) with +-0.4kg daily water noise
    for (let i = 0; i < 21; i++) {
      const date = addDaysUTC(start, i);
      const noise = i % 2 === 0 ? 0.35 : -0.35;
      weights.push({ date, weightKg: 75 - i * 0.0714 + noise });
      meals.push({
        id: `m-${i}`,
        date,
        mealType: 'lunch',
        inputMode: 'text',
        rawInput: 'test',
        summary: 'test',
        items: [],
        totalCalories: 2050,
        totalProtein: 140,
        totalCarbs: 220,
        totalFat: 65,
        createdAt: `${date}T12:00:00Z`,
      });
    }

    const summary = computeDynamicTdee(baseProfile, weights, meals, addDaysUTC(start, 20));
    assert.ok(summary.currentTrendWeightKg < 74.2, 'Trend weight should reflect downward loss');
    assert.ok(summary.trendWeightDelta7d < -0.2, '7-day trend delta should be negative');
    assert.ok(summary.confidence >= 0.9, 'Confidence should be high with 21 full days');
    // Eating 2050 and losing ~0.5 kg/wk (~550 kcal/day deficit) => true TDEE ~ 2600
    assert.ok(
      summary.currentDynamicTdee >= 2450 && summary.currentDynamicTdee <= 2750,
      `Expected dynamic TDEE near 2600, got ${summary.currentDynamicTdee}`
    );
  });

  it('adapts dynamic TDEE upward when weight stays flat on higher intake', () => {
    const start = '2026-11-16';
    const weights: WeightEntry[] = [];
    const meals: MealLog[] = [];

    // User eats 2950 kcal/day for 28 days and weight stays completely flat at 75.0 kg
    for (let i = 0; i < 28; i++) {
      const date = addDaysUTC(start, i);
      weights.push({ date, weightKg: 75.0 });
      meals.push({
        id: `m-${i}`,
        date,
        mealType: 'lunch',
        inputMode: 'text',
        rawInput: 'test',
        summary: 'test',
        items: [],
        totalCalories: 2950,
        totalProtein: 150,
        totalCarbs: 380,
        totalFat: 90,
        createdAt: `${date}T12:00:00Z`,
      });
    }

    const summary = computeDynamicTdee(baseProfile, weights, meals, addDaysUTC(start, 27));
    assert.ok(
      summary.currentDynamicTdee > summary.priorTdee + 150,
      `Expected dynamic TDEE (${summary.currentDynamicTdee}) to adapt well above prior (${summary.priorTdee})`
    );
  });

  it('computes safe deterministic weekly check-in budget and macros', () => {
    const start = '2026-11-23';
    const weights: WeightEntry[] = [];
    const meals: MealLog[] = [];
    for (let i = 0; i < 21; i++) {
      const date = addDaysUTC(start, i);
      weights.push({ date, weightKg: 74 - i * 0.05 });
      meals.push({
        id: `m-${i}`,
        date,
        mealType: 'lunch',
        inputMode: 'text',
        rawInput: 'test',
        summary: 'test',
        items: [],
        totalCalories: 2100,
        totalProtein: 135,
        totalCarbs: 230,
        totalFat: 65,
        createdAt: `${date}T12:00:00Z`,
      });
    }

    const today = '2026-12-13'; // Sunday
    const summary = computeDynamicTdee(baseProfile, weights, meals, today);
    const checkIn = computeWeeklyCheckIn(baseProfile, summary, today);

    assert.equal(checkIn.isCheckInDayToday, true);
    assert.ok(checkIn.recommendedBudget >= 1400);
    assert.ok(checkIn.recommendedMacros.protein >= 100);
    assert.ok(checkIn.formulaBreakdown.includes('动态 TDEE'));
  });

  it('provides calm adherence-neutral math when overeating at dinner', () => {
    const insight = analyzeAdherenceNeutral(2780, 2100);
    assert.equal(insight.status, 'high_surplus');
    assert.equal(insight.varianceKcal, 680);
    assert.equal(insight.theoreticalFatDeltaKg, 0.09);
    assert.ok(insight.gentleRebalanceDailyTrim <= 150, 'Trim must be capped to prevent restrict-binge');
    assert.ok(insight.reassurance.includes('几乎没有影响'));
  });

  it('computes sensible macro targets', () => {
    const macros = computeMacroTargets(2000, 72, 1.8);
    assert.equal(macros.protein, 130);
    assert.ok(macros.fat >= 50);
    assert.ok(macros.carbs >= 150);
  });
});
