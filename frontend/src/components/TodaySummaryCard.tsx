import { Trash2, Mic, Camera, ReceiptText, MessageSquareText } from 'lucide-react';
import type { DashboardPayload, InputMode, MealType } from '../types';

interface TodaySummaryCardProps {
  dashboard: DashboardPayload;
  onDeleteMeal: (id: string) => void;
}

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
};

function ModeIcon({ mode }: { mode: InputMode }) {
  switch (mode) {
    case 'voice':
      return <Mic className="w-3 h-3" />;
    case 'photo':
      return <Camera className="w-3 h-3" />;
    case 'delivery_screenshot':
      return <ReceiptText className="w-3 h-3" />;
    default:
      return <MessageSquareText className="w-3 h-3" />;
  }
}

export function TodaySummaryCard({ dashboard, onDeleteMeal }: TodaySummaryCardProps) {
  const { profile, todayTotals, todayMeals } = dashboard;
  const calPct = Math.min(100, Math.round((todayTotals.calories / Math.max(1, profile.currentCalorieBudget)) * 100));
  const isOver = todayTotals.calories > profile.currentCalorieBudget;
  const diff = profile.currentCalorieBudget - todayTotals.calories;

  const macros = [
    {
      label: '蛋白质',
      current: todayTotals.protein,
      target: profile.currentProteinTarget,
      barColor: 'bg-[#2E6F56]',
      bgColor: 'bg-[#EBF3EF]',
    },
    {
      label: '碳水',
      current: todayTotals.carbs,
      target: profile.currentCarbsTarget,
      barColor: 'bg-[#5E7A94]',
      bgColor: 'bg-[#EDF2F7]',
    },
    {
      label: '脂肪',
      current: todayTotals.fat,
      target: profile.currentFatTarget,
      barColor: 'bg-[#C58A3A]',
      bgColor: 'bg-[#FAF1E4]',
    },
  ];

  return (
    <div className="rounded-3xl bg-white border border-[#ECE7DF] p-5 sm:p-6 shadow-[0_2px_16px_rgba(44,42,41,0.03)] flex flex-col justify-between gap-5">
      {/* Calorie Header */}
      <div>
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs font-medium text-[#7A736A]">今日摄入进度</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-bold tracking-tight text-[#2C2A29]">
                {todayTotals.calories}
              </span>
              <span className="text-sm text-[#8E867B]">/ {profile.currentCalorieBudget} kcal</span>
            </div>
          </div>

          <div className="text-right">
            <span
              className={`inline-block text-xs font-medium px-3 py-1 rounded-full ${
                isOver
                  ? 'bg-[#FDF6EA] text-[#9E6518]' // Warm calm amber — NEVER red!
                  : 'bg-[#EBF3EF] text-[#2E6F56]'
              }`}
            >
              {isOver ? `超出 +${Math.abs(diff)} kcal · 保持平和` : `还可摄入 ${diff} kcal`}
            </span>
          </div>
        </div>

        {/* Smooth Progress Bar */}
        <div className="mt-3.5 h-2.5 w-full rounded-full bg-[#F3EFE9] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isOver ? 'bg-[#D49B4B]' : 'bg-[#2E6F56]'
            }`}
            style={{ width: `${calPct}%` }}
          />
        </div>

        {/* Macro Breakdown */}
        <div className="grid grid-cols-3 gap-3 mt-4">
          {macros.map((m) => {
            const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
            return (
              <div key={m.label} className="rounded-2xl bg-[#FAF8F5] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#7A736A]">{m.label}</span>
                  <span className="font-semibold text-[#2C2A29]">
                    {Math.round(m.current)}
                    <span className="font-normal text-[#9C9488]">/{m.target}g</span>
                  </span>
                </div>
                <div className={`mt-2 h-1.5 w-full rounded-full ${m.bgColor} overflow-hidden`}>
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${m.barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Today's Meal List */}
      <div className="border-t border-[#F1ECE4] pt-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-[#5D564E]">今日饮食记录 ({todayMeals.length})</h3>
        </div>

        {todayMeals.length === 0 ? (
          <div className="text-center py-6 text-xs text-[#9C9488]">
            今天还没有记录饮食，在上方说一句话试试吧
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
            {todayMeals.map((meal) => (
              <div
                key={meal.id}
                className="group flex items-center justify-between gap-3 rounded-2xl bg-[#FAF8F5] hover:bg-[#F4F0E9] px-3.5 py-2.5 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white text-[#5D564E] border border-[#E8E2D9]">
                      {MEAL_LABELS[meal.mealType]}
                    </span>
                    <span className="text-xs font-medium text-[#2C2A29] truncate">
                      {meal.summary}
                    </span>
                    <span className="text-[#9C9488]" title={meal.inputMode}>
                      <ModeIcon mode={meal.inputMode} />
                    </span>
                  </div>
                  <div className="text-[11px] text-[#8E867B] mt-1 flex items-center gap-2.5">
                    <span>蛋白 {meal.totalProtein}g</span>
                    <span>碳水 {meal.totalCarbs}g</span>
                    <span>脂肪 {meal.totalFat}g</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold text-[#2C2A29]">
                    {meal.totalCalories} <span className="text-[11px] font-normal text-[#8E867B]">kcal</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteMeal(meal.id)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-[#9C9488] hover:text-[#2C2A29] hover:bg-white transition-all cursor-pointer"
                    title="删除记录"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
