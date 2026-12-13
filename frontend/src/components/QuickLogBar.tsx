import { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Mic,
  MicOff,
  ReceiptText,
  Sparkles,
  X,
  Loader2,
  Plus,
} from 'lucide-react';
import { api } from '../api/client';
import type { DashboardPayload, InputMode, MealItem, MealType, ParsedMealResult } from '../types';

interface QuickLogBarProps {
  onSaved: (dashboard: DashboardPayload) => void;
}

const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
};

const QUICK_EXAMPLES: Array<{ label: string; text?: string; mode: InputMode }> = [
  {
    label: '🍜 牛肉面加卤蛋，面剩了一半',
    text: '中午吃了一碗牛肉面加个卤蛋，面剩了一半',
    mode: 'voice',
  },
  {
    label: '🥗 丢一张外卖轻食截图',
    mode: 'delivery_screenshot',
  },
  {
    label: '🍲 晚上聚餐吃火锅喝听啤酒（体验不惩罚机制）',
    text: '晚上聚餐吃了一顿火锅，还喝了一听啤酒',
    mode: 'text',
  },
];

export function QuickLogBar({ onSaved }: QuickLogBarProps) {
  const [text, setText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeMode, setActiveMode] = useState<InputMode>('text');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedMealResult | null>(null);
  const [items, setItems] = useState<MealItem[]>([]);
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [error, setError] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const screenshotInputRef = useRef<HTMLInputElement>(null);

  async function runParse(opts: { text?: string; imageBase64?: string; mode: InputMode }) {
    setError(null);
    setIsParsing(true);
    setActiveMode(opts.mode);
    try {
      const res = await api.parseMeal({
        text: opts.text,
        imageBase64: opts.imageBase64,
        inputMode: opts.mode,
      });
      setParsed(res);
      setItems(res.items);
      setMealType(res.mealType);
    } catch (e) {
      setError(e instanceof Error ? e.message : '解析失败，请重试');
    } finally {
      setIsParsing(false);
    }
  }

  function handleVoice() {
    const SpeechRecognition =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      // Graceful fallback for browsers without Web Speech API
      const demoVoice = '中午吃了一碗牛肉面加个卤蛋，面剩了一半';
      setText(demoVoice);
      void runParse({ text: demoVoice, mode: 'voice' });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition = new (SpeechRecognition as any)();
    recognition.lang = 'zh-CN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setIsListening(true);
    recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = event.results[0][0].transcript;
      setText(transcript);
      setIsListening(false);
      void runParse({ text: transcript, mode: 'voice' });
    };
    recognition.onerror = () => {
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognition.start();
  }

  function handleFileSelected(file: File | undefined, mode: 'photo' | 'delivery_screenshot') {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setPreviewImage(dataUrl);
      void runParse({ text: text.trim() || undefined, imageBase64: dataUrl, mode });
    };
    reader.readAsDataURL(file);
  }

  function updateItemField(idx: number, field: keyof MealItem, value: string) {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'name' || field === 'portionNote') {
          return { ...item, [field]: value };
        }
        const num = Math.max(0, Number(value) || 0);
        return { ...item, [field]: num };
      })
    );
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleConfirmSave() {
    if (!parsed || items.length === 0) return;
    setIsSaving(true);
    try {
      const updated = await api.saveMeal({
        mealType,
        inputMode: activeMode,
        rawInput: text.trim() || parsed.summary,
        summary: items.map((i) => i.name).join(' + '),
        items,
      });
      onSaved(updated);
      setParsed(null);
      setItems([]);
      setText('');
      setPreviewImage(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setIsSaving(false);
    }
  }

  const totalCalories = Math.round(items.reduce((s, i) => s + i.calories, 0));
  const totalProtein = Math.round(items.reduce((s, i) => s + i.protein, 0) * 10) / 10;
  const totalCarbs = Math.round(items.reduce((s, i) => s + i.carbs, 0) * 10) / 10;
  const totalFat = Math.round(items.reduce((s, i) => s + i.fat, 0) * 10) / 10;

  return (
    <section className="rounded-3xl bg-white border border-[#ECE7DF] p-5 sm:p-6 shadow-[0_2px_16px_rgba(44,42,41,0.03)]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#EBF3EF] text-[#2E6F56]">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[#2C2A29]">一句话 / 拍照 / 外卖截图记一餐</h2>
            <p className="text-xs text-[#7A736A]">不用搜菜、不用称重，AI 自动拆解热量与三大营养素</p>
          </div>
        </div>
      </div>

      {/* Main Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          void runParse({ text: text.trim(), mode: 'text' });
        }}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <div className="relative flex-1 flex items-center rounded-2xl bg-[#FAF8F5] border border-[#E5DFD5] focus-within:border-[#2E6F56] focus-within:bg-white transition-colors px-3.5 py-2.5">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="例如：中午吃了一碗牛肉面加个卤蛋，面剩了一半..."
            className="w-full bg-transparent text-sm text-[#2C2A29] placeholder:text-[#A39B90] focus:outline-none"
          />
          <div className="flex items-center gap-1 ml-2 shrink-0">
            <button
              type="button"
              onClick={handleVoice}
              title="语音输入"
              className={`p-2 rounded-xl transition-colors ${
                isListening
                  ? 'bg-[#FDF6EA] text-[#C5832B] animate-pulse'
                  : 'text-[#7A736A] hover:bg-[#ECE7DF]/70 hover:text-[#2C2A29]'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              title="拍餐盘照片"
              className="p-2 rounded-xl text-[#7A736A] hover:bg-[#ECE7DF]/70 hover:text-[#2C2A29] transition-colors"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => screenshotInputRef.current?.click()}
              title="上传外卖订单截图"
              className="p-2 rounded-xl text-[#7A736A] hover:bg-[#ECE7DF]/70 hover:text-[#2C2A29] transition-colors"
            >
              <ReceiptText className="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isParsing || !text.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E6F56] px-5 py-3 text-sm font-medium text-white hover:bg-[#255B46] disabled:opacity-45 transition-colors cursor-pointer shrink-0"
        >
          {isParsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {isParsing ? 'AI 拆解中...' : 'AI 拆解'}
        </button>

        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFileSelected(e.target.files?.[0], 'photo')}
        />
        <input
          ref={screenshotInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFileSelected(e.target.files?.[0], 'delivery_screenshot')}
        />
      </form>

      {/* Quick Demo Chips */}
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <span className="text-xs text-[#9C9488]">快速体验：</span>
        {QUICK_EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            disabled={isParsing}
            onClick={() => {
              if (ex.text) setText(ex.text);
              void runParse({ text: ex.text, mode: ex.mode });
            }}
            className="text-xs rounded-full bg-[#F5F2EC] hover:bg-[#EBF3EF] hover:text-[#2E6F56] text-[#5D564E] px-3 py-1.5 transition-colors cursor-pointer"
          >
            {ex.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="mt-3 text-xs text-[#B5721E] bg-[#FDF6EA] rounded-xl px-3 py-2">{error}</p>
      )}

      {/* Parsed Editable Breakdown Card */}
      {parsed && (
        <div className="mt-4 rounded-2xl bg-[#FAF8F5] border border-[#E5DFD5] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {previewImage && (
                <img
                  src={previewImage}
                  alt="meal preview"
                  className="w-10 h-10 rounded-xl object-cover border border-[#E5DFD5]"
                />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#2C2A29]">AI 营养拆解预览</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#EBF3EF] text-[#2E6F56]">
                    {parsed.parserSource === 'llm_vision' ? '多模态大模型' : '本地语义引擎'}
                  </span>
                </div>
                <p className="text-xs text-[#7A736A] mt-0.5">{parsed.coachNote}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((mt) => (
                <button
                  key={mt}
                  type="button"
                  onClick={() => setMealType(mt)}
                  className={`text-xs px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                    mealType === mt
                      ? 'bg-[#2E6F56] text-white'
                      : 'bg-white text-[#6D665E] border border-[#E5DFD5]'
                  }`}
                >
                  {MEAL_TYPE_LABELS[mt]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {items.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="grid grid-cols-12 gap-2 items-center bg-white rounded-xl border border-[#ECE7DF] p-2.5 text-xs"
              >
                <div className="col-span-12 sm:col-span-4">
                  <input
                    value={item.name}
                    onChange={(e) => updateItemField(idx, 'name', e.target.value)}
                    className="w-full font-medium text-[#2C2A29] bg-transparent focus:outline-none"
                  />
                  <div className="text-[11px] text-[#8E867B] truncate">{item.portionNote}</div>
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className="text-[10px] text-[#9C9488] block">热量 kcal</label>
                  <input
                    type="number"
                    value={item.calories}
                    onChange={(e) => updateItemField(idx, 'calories', e.target.value)}
                    className="w-full font-semibold text-[#2C2A29] bg-[#FAF8F5] rounded-lg px-2 py-1"
                  />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className="text-[10px] text-[#9C9488] block">蛋白 g</label>
                  <input
                    type="number"
                    value={item.protein}
                    onChange={(e) => updateItemField(idx, 'protein', e.target.value)}
                    className="w-full text-[#2E6F56] font-medium bg-[#FAF8F5] rounded-lg px-2 py-1"
                  />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className="text-[10px] text-[#9C9488] block">碳水 g</label>
                  <input
                    type="number"
                    value={item.carbs}
                    onChange={(e) => updateItemField(idx, 'carbs', e.target.value)}
                    className="w-full text-[#5E6D82] font-medium bg-[#FAF8F5] rounded-lg px-2 py-1"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-[10px] text-[#9C9488] block">脂肪 g</label>
                  <input
                    type="number"
                    value={item.fat}
                    onChange={(e) => updateItemField(idx, 'fat', e.target.value)}
                    className="w-full text-[#B57A2E] font-medium bg-[#FAF8F5] rounded-lg px-2 py-1"
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="p-1 text-[#A39B90] hover:text-[#2C2A29] cursor-pointer"
                    title="移除此项"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-4 text-xs text-[#5D564E]">
              <span>
                合计 <strong className="text-sm text-[#2C2A29]">{totalCalories}</strong> kcal
              </span>
              <span>蛋白 {totalProtein}g</span>
              <span>碳水 {totalCarbs}g</span>
              <span>脂肪 {totalFat}g</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setParsed(null);
                  setItems([]);
                  setPreviewImage(null);
                }}
                className="px-3.5 py-2 rounded-xl text-xs text-[#7A736A] hover:bg-[#ECE7DF] transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={isSaving || items.length === 0}
                onClick={() => void handleConfirmSave()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E6F56] hover:bg-[#255B46] text-white text-xs font-medium transition-colors cursor-pointer"
              >
                {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                确认入账
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export { Plus };
