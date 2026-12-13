import { useState } from 'react';
import { Feather, HeartHandshake, Sparkles } from 'lucide-react';
import type { AdherenceInsight } from '../types';

interface AdherenceBannerProps {
  adherence: AdherenceInsight;
}

/**
 * Adherence-Neutral Emotional Engine (MacroFactor-inspired)
 * Never uses red warning alarms or guilt-tripping language.
 * Calmly contextualizes any surplus in long-term metabolic math.
 */
export function AdherenceBanner({ adherence }: AdherenceBannerProps) {
  const [selectedPlan, setSelectedPlan] = useState<'keep_calm' | 'gentle_spread'>('keep_calm');

  const isSurplus = adherence.status === 'high_surplus' || adherence.status === 'mild_surplus';

  if (!isSurplus) {
    return (
      <div className="rounded-2xl bg-[#EFF5F1] border border-[#DCEAE1] px-4 py-3.5 flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#2E6F56]">
          <Feather className="w-4 h-4" />
        </span>
        <div className="text-xs leading-relaxed">
          <div className="font-semibold text-[#234E3C]">{adherence.headline}</div>
          <p className="text-[#4B6B5C] mt-0.5">{adherence.reassurance}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-[#FDF8EF] border border-[#F1E2C6] p-4 sm:p-5 space-y-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F7E7C8] text-[#9E6518]">
          <HeartHandshake className="w-4 h-4" />
        </span>
        <div className="space-y-1 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#6F4712]">{adherence.headline}</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/80 text-[#9E6518] border border-[#F1E2C6]">
              Adherence-Neutral · 不惩罚机制
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#7E5B2B]">{adherence.reassurance}</p>
        </div>
      </div>

      {/* Calm Quantitative Context */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-2xl bg-white/80 border border-[#F1E2C6]/80 px-3.5 py-2.5">
          <div className="text-[#9C7D50]">单日理论组织波动</div>
          <div className="text-sm font-semibold text-[#6F4712] mt-0.5">
            +{Math.abs(adherence.theoreticalFatDeltaKg).toFixed(2)} kg
          </div>
        </div>
        <div className="rounded-2xl bg-white/80 border border-[#F1E2C6]/80 px-3.5 py-2.5">
          <div className="text-[#9C7D50]">平摊到 30 天均值</div>
          <div className="text-sm font-semibold text-[#6F4712] mt-0.5">
            +{adherence.monthlyAvgDailyImpactKcal} kcal / 天
          </div>
        </div>
        <div className="rounded-2xl bg-white/80 border border-[#F1E2C6]/80 px-3.5 py-2.5">
          <div className="text-[#9C7D50]">长期趋势影响</div>
          <div className="text-sm font-semibold text-[#2E6F56] mt-0.5">几乎无影响</div>
        </div>
      </div>

      {/* Gentle Zero-Guilt Options */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => setSelectedPlan('keep_calm')}
          className={`inline-flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
            selectedPlan === 'keep_calm'
              ? 'bg-[#2E6F56] text-white'
              : 'bg-white text-[#6F4712] border border-[#EAD7B4]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          顺其自然（推荐）：明天照常吃，周日 Check-in 自动消化
        </button>

        {adherence.gentleRebalanceDailyTrim > 0 && (
          <button
            type="button"
            onClick={() => setSelectedPlan('gentle_spread')}
            className={`text-xs px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
              selectedPlan === 'gentle_spread'
                ? 'bg-[#9E6518] text-white'
                : 'bg-white text-[#6F4712] border border-[#EAD7B4]'
            }`}
          >
            温和微调：未来 {adherence.rebalanceDays} 天每天轻减 {adherence.gentleRebalanceDailyTrim} kcal
          </button>
        )}
      </div>
    </div>
  );
}
