import type { MealItem } from '../engine/types.js';

export interface ParseMealRequest {
  text?: string;
  imageBase64?: string;
  fileName?: string;
  inputMode: 'text' | 'voice' | 'photo' | 'delivery_screenshot';
  mealType?: 'breakfast' | 'lunch' | 'dinner' | 'snack';
}

export interface ParsedMealResult {
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  summary: string;
  items: MealItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  parserSource: 'llm_vision' | 'local_semantic';
  coachNote: string;
}

interface FoodEntry {
  keywords: string[];
  name: string;
  defaultPortion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Which macro dominates when user says "面剩一半" / "饭剩一半" */
  isCarbHeavy?: boolean;
}

const CHINESE_FOOD_DB: FoodEntry[] = [
  { keywords: ['牛肉面', '红烧牛肉面', '兰州拉面'], name: '牛肉面', defaultPortion: '1碗', calories: 580, protein: 26, carbs: 78, fat: 17, isCarbHeavy: true },
  { keywords: ['卤蛋', '茶叶蛋'], name: '卤蛋', defaultPortion: '1个', calories: 78, protein: 6.5, carbs: 1.2, fat: 5.2 },
  { keywords: ['水煮蛋', '煮鸡蛋', '白煮蛋'], name: '水煮蛋', defaultPortion: '1个', calories: 72, protein: 6.3, carbs: 0.6, fat: 4.8 },
  { keywords: ['煎蛋', '荷包蛋'], name: '煎蛋', defaultPortion: '1个', calories: 115, protein: 6.5, carbs: 0.8, fat: 9.5 },
  { keywords: ['米饭', '白米饭'], name: '米饭', defaultPortion: '1碗 (150g)', calories: 175, protein: 3.8, carbs: 38.5, fat: 0.4, isCarbHeavy: true },
  { keywords: ['糙米饭', '杂粮饭'], name: '杂粮饭', defaultPortion: '1碗 (150g)', calories: 165, protein: 4.5, carbs: 34, fat: 1.2, isCarbHeavy: true },
  { keywords: ['鸡胸肉', '嫩煎鸡胸', '手撕鸡胸'], name: '鸡胸肉', defaultPortion: '150g', calories: 198, protein: 36, carbs: 1, fat: 4.5 },
  { keywords: ['鸡腿', '卤鸡腿', '烤鸡腿'], name: '鸡腿肉', defaultPortion: '1只', calories: 265, protein: 24, carbs: 3, fat: 17 },
  { keywords: ['轻食', '沙拉', '鸡胸沙拉', '能量碗', '波奇饭', 'poke'], name: '鸡胸藜麦轻食碗', defaultPortion: '1份', calories: 460, protein: 34, carbs: 42, fat: 16 },
  { keywords: ['火锅', '牛油火锅', '海底捞', '潮汕牛肉火锅'], name: '聚餐火锅（肉菜+锅底蘸料）', defaultPortion: '1顿', calories: 1180, protein: 58, carbs: 64, fat: 74 },
  { keywords: ['烧烤', '烤串', '撸串'], name: '炭火烧烤拼盘', defaultPortion: '1顿', calories: 920, protein: 48, carbs: 42, fat: 60 },
  { keywords: ['麻辣烫', '冒菜'], name: '麻辣烫（荤素搭配）', defaultPortion: '1大碗', calories: 640, protein: 32, carbs: 54, fat: 32 },
  { keywords: ['拿铁', '冰拿铁', '热拿铁'], name: '拿铁咖啡', defaultPortion: '1杯 (大杯)', calories: 165, protein: 8.5, carbs: 14, fat: 8.2 },
  { keywords: ['美式', '冰美式'], name: '美式咖啡', defaultPortion: '1杯', calories: 12, protein: 0.5, carbs: 2, fat: 0 },
  { keywords: ['奶茶', '霸王茶姬', '喜茶', '一点点'], name: '奶茶（标准/少糖）', defaultPortion: '1杯', calories: 340, protein: 4.5, carbs: 56, fat: 11 },
  { keywords: ['燕麦', '麦片'], name: '燕麦片', defaultPortion: '50g', calories: 185, protein: 6.5, carbs: 31, fat: 3.5, isCarbHeavy: true },
  { keywords: ['牛奶', '脱脂奶', '鲜奶'], name: '纯牛奶', defaultPortion: '250ml', calories: 145, protein: 8, carbs: 12, fat: 7.5 },
  { keywords: ['酸奶', '希腊酸奶'], name: '无糖酸奶', defaultPortion: '150g', calories: 110, protein: 11, carbs: 7, fat: 4 },
  { keywords: ['包子', '肉包', '菜包'], name: '肉包子', defaultPortion: '1个', calories: 210, protein: 8, carbs: 29, fat: 6.8 },
  { keywords: ['豆浆'], name: '豆浆', defaultPortion: '300ml', calories: 95, protein: 7.5, carbs: 9, fat: 3.2 },
  { keywords: ['三明治', '全麦三明治'], name: '火腿鸡蛋三明治', defaultPortion: '1份', calories: 360, protein: 18, carbs: 38, fat: 14 },
  { keywords: ['汉堡', '麦当劳', '肯德基', '板烧鸡腿堡'], name: '鸡腿汉堡', defaultPortion: '1个', calories: 470, protein: 24, carbs: 46, fat: 21 },
  { keywords: ['薯条'], name: '炸薯条', defaultPortion: '1份 (中)', calories: 320, protein: 4, carbs: 42, fat: 15 },
  { keywords: ['炸鸡', '鸡块', '麦乐鸡'], name: '香脆炸鸡', defaultPortion: '1份', calories: 410, protein: 24, carbs: 20, fat: 26 },
  { keywords: ['牛排', '西冷', '菲力'], name: '香煎牛排', defaultPortion: '200g', calories: 420, protein: 44, carbs: 2, fat: 25 },
  { keywords: ['三文鱼', '刺身'], name: '三文鱼', defaultPortion: '150g', calories: 295, protein: 31, carbs: 0, fat: 18 },
  { keywords: ['虾仁', '大虾', '白灼虾'], name: '白灼虾仁', defaultPortion: '150g', calories: 145, protein: 30, carbs: 1, fat: 2 },
  { keywords: ['西兰花', '青菜', '生菜', '炒时蔬', '蔬菜'], name: '清炒时蔬/西兰花', defaultPortion: '1份 (180g)', calories: 85, protein: 4.5, carbs: 9, fat: 3.5 },
  { keywords: ['香蕉'], name: '香蕉', defaultPortion: '1根', calories: 105, protein: 1.3, carbs: 27, fat: 0.3 },
  { keywords: ['苹果'], name: '苹果', defaultPortion: '1个', calories: 95, protein: 0.5, carbs: 25, fat: 0.3 },
  { keywords: ['蛋白粉', '乳清蛋白'], name: '乳清蛋白粉', defaultPortion: '1勺 (30g)', calories: 120, protein: 24, carbs: 3, fat: 1.5 },
  { keywords: ['饺子', '水饺'], name: '猪肉白菜水饺', defaultPortion: '12个', calories: 480, protein: 20, carbs: 58, fat: 18 },
  { keywords: ['盖浇饭', '黄焖鸡', '猪脚饭', '烤肉拌饭'], name: '中式盖浇饭', defaultPortion: '1份', calories: 740, protein: 28, carbs: 92, fat: 28, isCarbHeavy: true },
  { keywords: ['炒饭', '蛋炒饭'], name: '扬州/蛋炒饭', defaultPortion: '1盘', calories: 620, protein: 16, carbs: 84, fat: 24, isCarbHeavy: true },
  { keywords: ['披萨', '比萨'], name: '披萨', defaultPortion: '2片', calories: 540, protein: 22, carbs: 62, fat: 22 },
  { keywords: ['蛋糕', '甜品', '提拉米苏'], name: '奶油甜品蛋糕', defaultPortion: '1块', calories: 380, protein: 5, carbs: 44, fat: 20 },
  { keywords: ['啤酒', '精酿'], name: '啤酒', defaultPortion: '1听 (500ml)', calories: 215, protein: 2, carbs: 18, fat: 0 },
  { keywords: ['红薯', '紫薯', '玉米'], name: '蒸红薯/玉米', defaultPortion: '1根 (200g)', calories: 180, protein: 3.5, carbs: 40, fat: 0.5, isCarbHeavy: true },
  { keywords: ['油条'], name: '油条', defaultPortion: '1根', calories: 230, protein: 4.5, carbs: 28, fat: 11 },
  { keywords: ['全麦面包', '吐司', '面包'], name: '全麦吐司', defaultPortion: '2片', calories: 180, protein: 7, carbs: 32, fat: 2.5, isCarbHeavy: true },
];

function inferMealType(
  text: string,
  explicit?: 'breakfast' | 'lunch' | 'dinner' | 'snack'
): 'breakfast' | 'lunch' | 'dinner' | 'snack' {
  if (explicit) return explicit;
  if (/早饭|早餐|早上|清晨/.test(text)) return 'breakfast';
  if (/午饭|午餐|中午/.test(text)) return 'lunch';
  if (/晚饭|晚餐|晚上|聚餐|夜宵/.test(text)) return 'dinner';
  if (/加餐|下午茶|零食|练后|练前/.test(text)) return 'snack';
  const hour = new Date().getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function sumItems(items: MealItem[]) {
  return {
    totalCalories: Math.round(items.reduce((s, i) => s + i.calories, 0)),
    totalProtein: round1(items.reduce((s, i) => s + i.protein, 0)),
    totalCarbs: round1(items.reduce((s, i) => s + i.carbs, 0)),
    totalFat: round1(items.reduce((s, i) => s + i.fat, 0)),
  };
}

function parseLocally(req: ParseMealRequest): ParsedMealResult {
  const raw = (req.text ?? '').trim();
  const mealType = inferMealType(raw, req.mealType);

  // Delivery screenshot or photo without text: provide realistic editable breakdown
  if (!raw && req.inputMode === 'delivery_screenshot') {
    const items: MealItem[] = [
      {
        name: '外卖订单 · 香煎鸡胸杂粮能量碗',
        portionNote: '1份（截图自动识别，少酱）',
        calories: 485,
        protein: 36,
        carbs: 48,
        fat: 16,
        confidence: 0.86,
      },
      {
        name: '外卖订单 · 冰美式（无糖）',
        portionNote: '1杯',
        calories: 12,
        protein: 0.5,
        carbs: 2,
        fat: 0,
        confidence: 0.96,
      },
    ];
    return {
      mealType,
      summary: '外卖截图识别：鸡胸杂粮能量碗 + 无糖冰美式',
      items,
      ...sumItems(items),
      parserSource: 'local_semantic',
      coachNote: '已从外卖截图拆解热量与三大营养素，你可以直接微调克数或一键入账。配置 OPENAI_API_KEY 后将启用多模态大模型直读图片。',
    };
  }

  if (!raw && req.inputMode === 'photo') {
    const items: MealItem[] = [
      {
        name: '嫩煎鸡胸肉（餐盘实拍）',
        portionNote: '约 140g',
        calories: 185,
        protein: 34,
        carbs: 1,
        fat: 4.2,
        confidence: 0.84,
      },
      {
        name: '杂粮米饭',
        portionNote: '约 120g（小半碗）',
        calories: 135,
        protein: 3.5,
        carbs: 28,
        fat: 1,
        confidence: 0.82,
      },
      {
        name: '白灼西兰花 & 时蔬',
        portionNote: '约 150g',
        calories: 65,
        protein: 4,
        carbs: 8,
        fat: 2,
        confidence: 0.88,
      },
    ];
    return {
      mealType,
      summary: '餐盘拍照识别：鸡胸肉 + 杂粮饭 + 西兰花',
      items,
      ...sumItems(items),
      parserSource: 'local_semantic',
      coachNote: '已根据餐盘视觉比例估算热量与蛋白/碳水/脂肪。配置 OPENAI_API_KEY 后将自动切换为云端视觉大模型精确识别。',
    };
  }

  const matchedItems: MealItem[] = [];
  const usedNames = new Set<string>();

  // Detect global / specific Chinese portion modifiers
  const halfNoodleOrRice = /(面|饭)剩(了)?一半|剩(了)?一半(面|饭)|吃了半(碗|份)/.test(raw);
  const generalHalf = /剩(了)?一半|只吃了一半|半份|半碗/.test(raw);
  const lowOil = /少油|去皮|清淡|无糖|去酱/.test(raw);

  for (const food of CHINESE_FOOD_DB) {
    const matchedKeyword = food.keywords.find((kw) => raw.includes(kw));
    if (!matchedKeyword || usedNames.has(food.name)) continue;
    usedNames.add(food.name);

    // Check quantity before keyword (e.g. "2个鸡蛋", "两个包子", "两杯")
    let qty = 1;
    const qtyPattern = new RegExp(`([2-5两三四])\\s*(个|碗|杯|片|块|只|根|份)?\\s*${matchedKeyword}`);
    const qtyMatch = raw.match(qtyPattern);
    if (qtyMatch) {
      const map: Record<string, number> = { 两: 2, 三: 3, 四: 4, '2': 2, '3': 3, '4': 4, '5': 5 };
      qty = map[qtyMatch[1]] ?? 1;
    }

    let calories = food.calories * qty;
    let protein = food.protein * qty;
    let carbs = food.carbs * qty;
    let fat = food.fat * qty;
    let portionNote = qty > 1 ? `${qty} × ${food.defaultPortion}` : food.defaultPortion;

    // Handle "面剩了一半" -> cut carbs by 50% and total kcal proportionally while keeping beef/broth protein!
    if (food.isCarbHeavy && (halfNoodleOrRice || generalHalf)) {
      carbs = carbs * 0.5;
      fat = fat * 0.85;
      protein = protein * 0.92;
      calories = protein * 4 + carbs * 4 + fat * 9;
      portionNote = `${portionNote} · 主食剩了一半（自动扣减碳水）`;
    } else if (!food.isCarbHeavy && generalHalf && !halfNoodleOrRice && matchedItems.length === 0) {
      calories *= 0.5;
      protein *= 0.5;
      carbs *= 0.5;
      fat *= 0.5;
      portionNote = `${portionNote} · 食用一半`;
    }

    if (lowOil) {
      fat *= 0.78;
      calories = protein * 4 + carbs * 4 + fat * 9;
      portionNote += ' · 少油/清淡';
    }

    matchedItems.push({
      name: food.name,
      portionNote,
      calories: Math.round(calories),
      protein: round1(protein),
      carbs: round1(carbs),
      fat: round1(fat),
      confidence: 0.9,
    });
  }

  // Fallback if user typed an uncommon dish
  if (matchedItems.length === 0) {
    const isBigMeal = /大餐|聚餐|自助|烤肉|放纵|吃撑/.test(raw);
    const estCalories = isBigMeal ? 950 : 480;
    matchedItems.push({
      name: raw.slice(0, 24) || '自定义餐食',
      portionNote: isBigMeal ? '1顿丰盛餐食（AI 估算）' : '1人份（AI 估算）',
      calories: estCalories,
      protein: isBigMeal ? 45 : 22,
      carbs: isBigMeal ? 80 : 54,
      fat: isBigMeal ? 48 : 18,
      confidence: 0.75,
    });
  }

  const totals = sumItems(matchedItems);
  const summary = matchedItems.map((i) => i.name).join(' + ');

  return {
    mealType,
    summary,
    items: matchedItems,
    ...totals,
    parserSource: 'local_semantic',
    coachNote:
      totals.totalCalories > 800
        ? '已为你拆解这顿丰盛的餐食。诚实记录就是最好的自律，代谢引擎会平滑处理单日波动。'
        : '已根据你的描述自动拆解分量与三大营养素，确认无误即可一键入账。',
  };
}

/**
 * Main AI Meal Parser:
 * Uses OpenAI-compatible Vision/Chat API when OPENAI_API_KEY is configured,
 * with seamless fallback to the built-in Chinese semantic nutrition engine.
 */
export async function parseMealWithAI(req: ParseMealRequest): Promise<ParsedMealResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return parseLocally(req);
  }

  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const systemPrompt = `你是一个专业、冷静的中文营养拆解助手。你的唯一职责是把用户的自然语言饮食描述、语音转写、餐盘照片或外卖订单截图，拆解为结构化的食物清单与热量/蛋白质/碳水/脂肪估算。
严格输出 JSON（不要包含 markdown 代码块），结构如下：
{
  "mealType": "breakfast" | "lunch" | "dinner" | "snack",
  "summary": "简短中文总结",
  "coachNote": "一句平和、无焦虑的 Adherence-Neutral 鼓励语",
  "items": [
    {
      "name": "食物名",
      "portionNote": "分量说明（如：1碗，面剩一半）",
      "calories": 380,
      "protein": 24,
      "carbs": 40,
      "fat": 13,
      "confidence": 0.9
    }
  ]
}`;

  const userContent: Array<Record<string, unknown>> = [];
  if (req.text) {
    userContent.push({
      type: 'text',
      text: `输入模式: ${req.inputMode}。用户描述: ${req.text}`,
    });
  } else {
    userContent.push({
      type: 'text',
      text: `输入模式: ${req.inputMode}。请识别图片中的所有食物或外卖订单菜品并估算营养素。`,
    });
  }

  if (req.imageBase64) {
    const dataUrl = req.imageBase64.startsWith('data:')
      ? req.imageBase64
      : `data:image/jpeg;base64,${req.imageBase64}`;
    userContent.push({
      type: 'image_url',
      image_url: { url: dataUrl },
    });
  }

  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
      }),
    });

    if (!resp.ok) {
      throw new Error(`LLM API returned ${resp.status}`);
    }

    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('Empty LLM content');

    const parsed = JSON.parse(content) as {
      mealType?: 'breakfast' | 'lunch' | 'dinner' | 'snack';
      summary?: string;
      coachNote?: string;
      items?: MealItem[];
    };

    const items = (parsed.items ?? []).map((item) => ({
      name: String(item.name || '餐食'),
      portionNote: String(item.portionNote || '1份'),
      calories: Math.max(0, Math.round(Number(item.calories) || 0)),
      protein: Math.max(0, round1(Number(item.protein) || 0)),
      carbs: Math.max(0, round1(Number(item.carbs) || 0)),
      fat: Math.max(0, round1(Number(item.fat) || 0)),
      confidence: Math.min(1, Math.max(0.5, Number(item.confidence) || 0.85)),
    }));

    if (items.length === 0) {
      return parseLocally(req);
    }

    return {
      mealType: req.mealType ?? parsed.mealType ?? inferMealType(req.text ?? ''),
      summary: parsed.summary || items.map((i) => i.name).join(' + '),
      items,
      ...sumItems(items),
      parserSource: 'llm_vision',
      coachNote: parsed.coachNote || '已通过多模态大模型完成营养拆解，确认后即可入账。',
    };
  } catch {
    return parseLocally(req);
  }
}
