import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import type { MealLog, UserProfile, WeightEntry } from '../engine/types.js';
import { addDaysUTC, formatDateUTC } from '../engine/tdeeEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, '../../meta-coach.db');

export class MetaCoachStore {
  private db: DatabaseSync;

  constructor(dbPath = DB_PATH) {
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
    this.seedIfEmpty();
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS profile (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        sex TEXT NOT NULL,
        age INTEGER NOT NULL,
        height_cm REAL NOT NULL,
        activity_level TEXT NOT NULL,
        goal_type TEXT NOT NULL,
        weekly_rate_pct REAL NOT NULL,
        check_in_day INTEGER NOT NULL,
        protein_per_kg REAL NOT NULL,
        current_calorie_budget INTEGER NOT NULL,
        current_protein_target INTEGER NOT NULL,
        current_carbs_target INTEGER NOT NULL,
        current_fat_target INTEGER NOT NULL,
        last_check_in_date TEXT
      );

      CREATE TABLE IF NOT EXISTS weights (
        date TEXT PRIMARY KEY,
        weight_kg REAL NOT NULL,
        note TEXT
      );

      CREATE TABLE IF NOT EXISTS meals (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        meal_type TEXT NOT NULL,
        input_mode TEXT NOT NULL,
        raw_input TEXT NOT NULL,
        summary TEXT NOT NULL,
        items_json TEXT NOT NULL,
        total_calories INTEGER NOT NULL,
        total_protein REAL NOT NULL,
        total_carbs REAL NOT NULL,
        total_fat REAL NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_meals_date ON meals(date);
    `);
  }

  public getTodayDate(): string {
    return formatDateUTC(new Date());
  }

  private seedIfEmpty() {
    const row = this.db.prepare('SELECT COUNT(*) as cnt FROM profile').get() as { cnt: number };
    if (row.cnt === 0) {
      this.resetDemoData();
    }
  }

  /**
   * Seeds 28 days of realistic, scientifically consistent weight & diet history
   * so dynamic TDEE, EWMA trend weight, and Weekly Check-in work immediately on first launch.
   */
  public resetDemoData() {
    this.db.exec('DELETE FROM profile; DELETE FROM weights; DELETE FROM meals;');

    const today = this.getTodayDate();
    const todayDow = new Date(`${today}T00:00:00Z`).getUTCDay();
    const lastCheckIn = addDaysUTC(today, -7);

    const profile: UserProfile = {
      id: 'default-user',
      name: '林远',
      sex: 'male',
      age: 28,
      heightCm: 176,
      activityLevel: 'moderate',
      goalType: 'cut',
      weeklyRatePct: -0.5,
      checkInDay: todayDow, // Make today Check-in Day in demo so users can try it immediately
      proteinPerKg: 1.8,
      currentCalorieBudget: 2150,
      currentProteinTarget: 132,
      currentCarbsTarget: 245,
      currentFatTarget: 65,
      lastCheckInDate: lastCheckIn,
    };

    this.saveProfile(profile);

    // Simulate 28 days where true TDEE starts ~2620 and gently adapts to ~2540 as user loses ~1.4kg
    // Scale weight has realistic +-0.45kg daily water/sodium noise!
    const noisePattern = [
      0.25, -0.18, 0.42, 0.1, -0.32, -0.05, 0.35,
      -0.22, 0.15, 0.48, -0.12, -0.38, 0.08, 0.28,
      -0.15, 0.32, -0.25, 0.18, 0.44, -0.1, -0.3,
      0.2, -0.14, 0.36, -0.2, 0.12, -0.28, 0.16,
    ];

    const startWeight = 74.8;
    const sampleMeals = [
      {
        mealType: 'breakfast' as const,
        summary: '燕麦牛奶 + 水煮蛋',
        raw: '早饭喝了一杯牛奶燕麦，加两个水煮蛋',
        cal: 480,
        p: 28,
        c: 52,
        f: 16,
      },
      {
        mealType: 'lunch' as const,
        summary: '鸡胸藜麦轻食碗 + 冰美式',
        raw: '中午点了外卖鸡胸肉藜麦轻食碗和一杯冰美式',
        cal: 620,
        p: 44,
        c: 64,
        f: 18,
      },
      {
        mealType: 'dinner' as const,
        summary: '香煎牛排 + 杂粮饭 + 西兰花',
        raw: '晚上煎了块牛排配半碗杂粮饭和西兰花',
        cal: 680,
        p: 46,
        c: 58,
        f: 24,
      },
      {
        mealType: 'snack' as const,
        summary: '无糖酸奶 + 香蕉',
        raw: '练后加餐一杯无糖酸奶和一根香蕉',
        cal: 260,
        p: 15,
        c: 38,
        f: 5,
      },
    ];

    for (let i = 27; i >= 1; i--) {
      const date = addDaysUTC(today, -i);
      const dayIdx = 27 - i;
      // Skip 2 random days of weigh-ins to demonstrate gap-aware EWMA
      if (dayIdx !== 9 && dayIdx !== 19) {
        const trueWeight = startWeight - dayIdx * 0.055;
        const scaleWeight = Math.round((trueWeight + noisePattern[dayIdx]) * 10) / 10;
        this.upsertWeight({ date, weightKg: scaleWeight });
      }

      // Include one realistic social dinner day 5 days ago (+520 kcal) to show smooth recovery
      const isSocialDay = i === 5;
      for (const m of sampleMeals) {
        const variance = ((dayIdx * 37) % 70) - 35;
        const extra = isSocialDay && m.mealType === 'dinner' ? 520 : 0;
        const cal = Math.max(150, m.cal + Math.round(variance / 4) + extra);
        this.addMeal({
          id: crypto.randomUUID(),
          date,
          mealType: m.mealType,
          inputMode: m.mealType === 'lunch' ? 'delivery_screenshot' : 'voice',
          rawInput: isSocialDay && m.mealType === 'dinner' ? '晚上和朋友聚餐吃火锅，开心吃了一顿' : m.raw,
          summary: isSocialDay && m.mealType === 'dinner' ? '聚餐火锅（肉菜+蘸料）' : m.summary,
          items: [
            {
              name: isSocialDay && m.mealType === 'dinner' ? '聚餐火锅' : m.summary,
              portionNote: '1份',
              calories: cal,
              protein: m.p + (extra ? 24 : 0),
              carbs: m.c + (extra ? 28 : 0),
              fat: m.f + (extra ? 32 : 0),
              confidence: 0.9,
            },
          ],
          totalCalories: cal,
          totalProtein: m.p + (extra ? 24 : 0),
          totalCarbs: m.c + (extra ? 28 : 0),
          totalFat: m.f + (extra ? 32 : 0),
          createdAt: `${date}T12:00:00Z`,
        });
      }
    }

    // Today: morning weight + breakfast + lunch so the user can immediately add dinner or test overeating!
    this.upsertWeight({ date: today, weightKg: 73.4, note: '晨起空腹' });
    this.addMeal({
      id: crypto.randomUUID(),
      date: today,
      mealType: 'breakfast',
      inputMode: 'voice',
      rawInput: '早上喝了一杯冰拿铁，吃了一个全麦三明治',
      summary: '拿铁咖啡 + 火腿鸡蛋三明治',
      items: [
        { name: '拿铁咖啡', portionNote: '1杯', calories: 165, protein: 8.5, carbs: 14, fat: 8.2, confidence: 0.92 },
        { name: '火腿鸡蛋三明治', portionNote: '1份', calories: 360, protein: 18, carbs: 38, fat: 14, confidence: 0.9 },
      ],
      totalCalories: 525,
      totalProtein: 26.5,
      totalCarbs: 52,
      totalFat: 22.2,
      createdAt: `${today}T08:30:00Z`,
    });
    this.addMeal({
      id: crypto.randomUUID(),
      date: today,
      mealType: 'lunch',
      inputMode: 'voice',
      rawInput: '中午吃了一碗牛肉面加个卤蛋，面剩了一半',
      summary: '牛肉面（面剩一半）+ 卤蛋',
      items: [
        { name: '牛肉面', portionNote: '1碗 · 主食剩了一半（自动扣减碳水）', calories: 402, protein: 23.9, carbs: 39, fat: 14.5, confidence: 0.91 },
        { name: '卤蛋', portionNote: '1个', calories: 78, protein: 6.5, carbs: 1.2, fat: 5.2, confidence: 0.95 },
      ],
      totalCalories: 480,
      totalProtein: 30.4,
      totalCarbs: 40.2,
      totalFat: 19.7,
      createdAt: `${today}T12:25:00Z`,
    });
  }

  public getProfile(): UserProfile {
    const row = this.db.prepare('SELECT * FROM profile LIMIT 1').get() as Record<string, unknown>;
    return {
      id: String(row.id),
      name: String(row.name),
      sex: row.sex as UserProfile['sex'],
      age: Number(row.age),
      heightCm: Number(row.height_cm),
      activityLevel: row.activity_level as UserProfile['activityLevel'],
      goalType: row.goal_type as UserProfile['goalType'],
      weeklyRatePct: Number(row.weekly_rate_pct),
      checkInDay: Number(row.check_in_day),
      proteinPerKg: Number(row.protein_per_kg),
      currentCalorieBudget: Number(row.current_calorie_budget),
      currentProteinTarget: Number(row.current_protein_target),
      currentCarbsTarget: Number(row.current_carbs_target),
      currentFatTarget: Number(row.current_fat_target),
      lastCheckInDate: row.last_check_in_date ? String(row.last_check_in_date) : null,
    };
  }

  public saveProfile(p: UserProfile) {
    this.db
      .prepare(
        `INSERT INTO profile (
          id, name, sex, age, height_cm, activity_level, goal_type,
          weekly_rate_pct, check_in_day, protein_per_kg,
          current_calorie_budget, current_protein_target, current_carbs_target, current_fat_target,
          last_check_in_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name=excluded.name, sex=excluded.sex, age=excluded.age, height_cm=excluded.height_cm,
          activity_level=excluded.activity_level, goal_type=excluded.goal_type,
          weekly_rate_pct=excluded.weekly_rate_pct, check_in_day=excluded.check_in_day,
          protein_per_kg=excluded.protein_per_kg,
          current_calorie_budget=excluded.current_calorie_budget,
          current_protein_target=excluded.current_protein_target,
          current_carbs_target=excluded.current_carbs_target,
          current_fat_target=excluded.current_fat_target,
          last_check_in_date=excluded.last_check_in_date`
      )
      .run(
        p.id,
        p.name,
        p.sex,
        p.age,
        p.heightCm,
        p.activityLevel,
        p.goalType,
        p.weeklyRatePct,
        p.checkInDay,
        p.proteinPerKg,
        p.currentCalorieBudget,
        p.currentProteinTarget,
        p.currentCarbsTarget,
        p.currentFatTarget,
        p.lastCheckInDate
      );
  }

  public getWeights(): WeightEntry[] {
    const rows = this.db
      .prepare('SELECT date, weight_kg, note FROM weights ORDER BY date ASC')
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      date: String(r.date),
      weightKg: Number(r.weight_kg),
      note: r.note ? String(r.note) : undefined,
    }));
  }

  public upsertWeight(entry: WeightEntry) {
    this.db
      .prepare(
        `INSERT INTO weights (date, weight_kg, note) VALUES (?, ?, ?)
         ON CONFLICT(date) DO UPDATE SET weight_kg=excluded.weight_kg, note=excluded.note`
      )
      .run(entry.date, entry.weightKg, entry.note ?? null);
  }

  public getMeals(date?: string): MealLog[] {
    const stmt = date
      ? this.db.prepare('SELECT * FROM meals WHERE date = ? ORDER BY created_at DESC')
      : this.db.prepare('SELECT * FROM meals ORDER BY date ASC, created_at ASC');
    const rows = (date ? stmt.all(date) : stmt.all()) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      date: String(r.date),
      mealType: r.meal_type as MealLog['mealType'],
      inputMode: r.input_mode as MealLog['inputMode'],
      rawInput: String(r.raw_input),
      summary: String(r.summary),
      items: JSON.parse(String(r.items_json)),
      totalCalories: Number(r.total_calories),
      totalProtein: Number(r.total_protein),
      totalCarbs: Number(r.total_carbs),
      totalFat: Number(r.total_fat),
      createdAt: String(r.created_at),
    }));
  }

  public addMeal(meal: MealLog) {
    this.db
      .prepare(
        `INSERT INTO meals (
          id, date, meal_type, input_mode, raw_input, summary, items_json,
          total_calories, total_protein, total_carbs, total_fat, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        meal.id,
        meal.date,
        meal.mealType,
        meal.inputMode,
        meal.rawInput,
        meal.summary,
        JSON.stringify(meal.items),
        meal.totalCalories,
        meal.totalProtein,
        meal.totalCarbs,
        meal.totalFat,
        meal.createdAt
      );
  }

  public deleteMeal(id: string) {
    this.db.prepare('DELETE FROM meals WHERE id = ?').run(id);
  }
}
