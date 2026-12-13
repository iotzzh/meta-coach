import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { MetaCoachStore } from '../db/store.js';
import {
  analyzeAdherenceNeutral,
  computeDynamicTdee,
  computeWeeklyCheckIn,
} from '../engine/tdeeEngine.js';
import { parseMealWithAI } from '../ai/mealParser.js';

const parseMealSchema = z.object({
  text: z.string().optional(),
  imageBase64: z.string().optional(),
  fileName: z.string().optional(),
  inputMode: z.enum(['text', 'voice', 'photo', 'delivery_screenshot']).default('text'),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
});

const saveMealSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  inputMode: z.enum(['text', 'voice', 'photo', 'delivery_screenshot']),
  rawInput: z.string(),
  summary: z.string(),
  items: z.array(
    z.object({
      name: z.string(),
      portionNote: z.string(),
      calories: z.number().min(0),
      protein: z.number().min(0),
      carbs: z.number().min(0),
      fat: z.number().min(0),
      confidence: z.number().min(0).max(1),
    })
  ),
});

const weightSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  weightKg: z.number().min(30).max(250),
  note: z.string().optional(),
});

const profileUpdateSchema = z.object({
  name: z.string().min(1).max(40).optional(),
  sex: z.enum(['male', 'female']).optional(),
  age: z.number().int().min(14).max(95).optional(),
  heightCm: z.number().min(120).max(230).optional(),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active']).optional(),
  goalType: z.enum(['cut', 'maintain', 'bulk']).optional(),
  weeklyRatePct: z.number().min(-1.25).max(0.75).optional(),
  checkInDay: z.number().int().min(0).max(6).optional(),
  proteinPerKg: z.number().min(1.0).max(2.6).optional(),
});

export function createApiRouter(store: MetaCoachStore): Router {
  const router = Router();

  function buildDashboardPayload() {
    const today = store.getTodayDate();
    const profile = store.getProfile();
    const weights = store.getWeights();
    const allMeals = store.getMeals();
    const todayMeals = allMeals.filter((m) => m.date === today);

    const tdee = computeDynamicTdee(profile, weights, allMeals, today);
    const checkIn = computeWeeklyCheckIn(profile, tdee, today);

    const todayTotals = {
      calories: Math.round(todayMeals.reduce((s, m) => s + m.totalCalories, 0)),
      protein: Math.round(todayMeals.reduce((s, m) => s + m.totalProtein, 0) * 10) / 10,
      carbs: Math.round(todayMeals.reduce((s, m) => s + m.totalCarbs, 0) * 10) / 10,
      fat: Math.round(todayMeals.reduce((s, m) => s + m.totalFat, 0) * 10) / 10,
    };

    const adherence = analyzeAdherenceNeutral(todayTotals.calories, profile.currentCalorieBudget);

    return {
      today,
      aiMode: process.env.OPENAI_API_KEY ? 'llm_vision' : 'local_semantic',
      profile,
      todayTotals,
      todayMeals: [...todayMeals].reverse(),
      tdee,
      checkIn,
      adherence,
    };
  }

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'meta-coach-api' });
  });

  router.get('/dashboard', (_req, res) => {
    res.json(buildDashboardPayload());
  });

  router.post('/meals/parse', async (req, res) => {
    const parsed = parseMealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid meal parse request', details: parsed.error.flatten() });
      return;
    }
    const result = await parseMealWithAI(parsed.data);
    res.json(result);
  });

  router.post('/meals', (req, res) => {
    const parsed = saveMealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid meal log', details: parsed.error.flatten() });
      return;
    }

    const d = parsed.data;
    const date = d.date ?? store.getTodayDate();
    const totalCalories = Math.round(d.items.reduce((s, i) => s + i.calories, 0));
    const totalProtein = Math.round(d.items.reduce((s, i) => s + i.protein, 0) * 10) / 10;
    const totalCarbs = Math.round(d.items.reduce((s, i) => s + i.carbs, 0) * 10) / 10;
    const totalFat = Math.round(d.items.reduce((s, i) => s + i.fat, 0) * 10) / 10;

    store.addMeal({
      id: crypto.randomUUID(),
      date,
      mealType: d.mealType,
      inputMode: d.inputMode,
      rawInput: d.rawInput,
      summary: d.summary,
      items: d.items,
      totalCalories,
      totalProtein,
      totalCarbs,
      totalFat,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json(buildDashboardPayload());
  });

  router.delete('/meals/:id', (req, res) => {
    store.deleteMeal(req.params.id);
    res.json(buildDashboardPayload());
  });

  router.post('/weights', (req, res) => {
    const parsed = weightSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid weight entry', details: parsed.error.flatten() });
      return;
    }
    store.upsertWeight({
      date: parsed.data.date ?? store.getTodayDate(),
      weightKg: Math.round(parsed.data.weightKg * 10) / 10,
      note: parsed.data.note,
    });
    res.status(201).json(buildDashboardPayload());
  });

  router.post('/checkin/apply', (_req, res) => {
    const today = store.getTodayDate();
    const profile = store.getProfile();
    const tdee = computeDynamicTdee(profile, store.getWeights(), store.getMeals(), today);
    const proposal = computeWeeklyCheckIn(profile, tdee, today);

    store.saveProfile({
      ...profile,
      currentCalorieBudget: proposal.recommendedBudget,
      currentProteinTarget: proposal.recommendedMacros.protein,
      currentCarbsTarget: proposal.recommendedMacros.carbs,
      currentFatTarget: proposal.recommendedMacros.fat,
      lastCheckInDate: today,
    });

    res.json(buildDashboardPayload());
  });

  router.put('/profile', (req, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile update', details: parsed.error.flatten() });
      return;
    }

    const current = store.getProfile();
    const updated = { ...current, ...parsed.data };
    store.saveProfile(updated);
    res.json(buildDashboardPayload());
  });

  router.post('/demo/reset', (_req, res) => {
    store.resetDemoData();
    res.json(buildDashboardPayload());
  });

  return router;
}
