import { useState } from 'react';
import { CalendarCheck2, Check, Loader2, Sparkles, X } from 'lucide-react';
import type { WeeklyCheckInProposal } from '../types';

interface CheckInModalProps {
  proposal: WeeklyCheckInProposal;
  onClose: () => void;
  onApply: () => Promise<void>;
}

export function CheckInModal({ proposal, onClose, onApply }: CheckInModalProps) {
  const [applying, setApplying] = useState(false);

  async function handleAccept() {
    setApplying(true);
    try {
      await onApply();
      onClose();
    } finally {
      setApplying(false);
    }
  }

  const deltaLabel =
    proposal.budgetDelta > 0
      ? `+${proposal.budgetDelta} kcal`
      : proposal.budgetDelta < 0
        ? `${proposal.budgetDelta} kcal`
        : '保持不变';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-[#ECE7DF] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#2E6F56]">
              <CalendarCheck2 className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#2C2A29]">每周 Check-in 预算校准</h2>
              <p className="text-xs text-[#7A736A]">
                确定性数学模型 · 算法置信度 {Math.round(proposal.confidence * 100)}%
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#8E867B] hover:bg-[#F5F2EC] hover:text-[#2C2A29] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Budget Comparison */}
        <div className="rounded-2xl bg-[#FAF8F5] border border-[#ECE7DF] p-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-[11px] text-[#8E867B]">上周每日预算</div>
              <div className="text-lg font-semibold text-[#5D564E] mt-1">
                {proposal.previousBudget}
                <span className="text-xs font-normal"> kcal</span>
              </div>
            </div>
            <div className="flex flex-col items-center justify-center">
              <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#EBF3EF] text-[#2E6F56]">
                {deltaLabel}
              </span>
            </div>
            <div>
              <div className="text-[11px] text-[#2E6F56] font-medium">下周推荐预算</div>
              <div className="text-2xl font-bold text-[#2E6F56] mt-0.5">
                {proposal.recommendedBudget}
                <span className="text-xs font-normal"> kcal</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#EAE3D8] grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-white py-2 px-2">
              <span className="text-[#8E867B] block text-[11px]">蛋白质</span>
              <strong className="text-[#2E6F56]">{proposal.recommendedMacros.protein}g</strong>
            </div>
            <div className="rounded-xl bg-white py-2 px-2">
              <span className="text-[#8E867B] block text-[11px]">碳水</span>
              <strong className="text-[#5E7A94]">{proposal.recommendedMacros.carbs}g</strong>
            </div>
            <div className="rounded-xl bg-white py-2 px-2">
              <span className="text-[#8E867B] block text-[11px]">脂肪</span>
              <strong className="text-[#B57A2E]">{proposal.recommendedMacros.fat}g</strong>
            </div>
          </div>
        </div>

        {/* Transparent Math */}
        <div className="space-y-2.5">
          <div className="rounded-2xl bg-[#EFF5F1] border border-[#DCEAE1] p-3.5 text-xs leading-relaxed text-[#234E3C]">
            <div className="flex items-center gap-1.5 font-semibold mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              私教解读
            </div>
            {proposal.rationale}
          </div>

          <div className="rounded-xl bg-[#FAF8F5] px-3.5 py-2.5 text-[11px] text-[#7A736A] font-mono">
            公式：{proposal.formulaBreakdown}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs text-[#7A736A] hover:bg-[#F5F2EC] cursor-pointer"
          >
            稍后再说
          </button>
          <button
            type="button"
            disabled={applying}
            onClick={() => void handleAccept()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2E6F56] hover:bg-[#255B46] text-white text-xs font-medium transition-colors cursor-pointer"
          >
            {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            接受下周新预算
          </button>
        </div>
      </div>
    </div>
  );
}
