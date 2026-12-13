import { useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import type { ActivityLevel, GoalType, Sex, UserProfile } from '../types';

interface SettingsDrawerProps {
  profile: UserProfile;
  onClose: () => void;
  onSave: (patch: Partial<UserProfile>) => Promise<void>;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function SettingsDrawer({ profile, onClose, onSave }: SettingsDrawerProps) {
  const [name, setName] = useState(profile.name);
  const [sex, setSex] = useState<Sex>(profile.sex);
  const [age, setAge] = useState(profile.age);
  const [heightCm, setHeightCm] = useState(profile.heightCm);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [goalType, setGoalType] = useState<GoalType>(profile.goalType);
  const [weeklyRatePct, setWeeklyRatePct] = useState(profile.weeklyRatePct);
  const [checkInDay, setCheckInDay] = useState(profile.checkInDay);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        name,
        sex,
        age,
        heightCm,
        activityLevel,
        goalType,
        weeklyRatePct: goalType === 'maintain' ? 0 : weeklyRatePct,
        checkInDay,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[2px]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white h-full p-6 shadow-2xl overflow-y-auto flex flex-col justify-between"
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between border-b border-[#EFEAE2] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#2C2A29]">代谢档案与目标设置</h2>
              <p className="text-xs text-[#7A736A]">算法引擎将根据你的目标自动校准预算</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#8E867B] hover:bg-[#F5F2EC] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[#7A736A] mb-1">昵称</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-[#2C2A29]"
              />
            </div>
            <div>
              <label className="block text-[#7A736A] mb-1">性别</label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as Sex)}
                className="w-full rounded-xl border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-[#2C2A29]"
              >
                <option value="male">男</option>
                <option value="female">女</option>
              </select>
            </div>
            <div>
              <label className="block text-[#7A736A] mb-1">年龄</label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-[#2C2A29]"
              />
            </div>
            <div>
              <label className="block text-[#7A736A] mb-1">身高 (cm)</label>
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-[#2C2A29]"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="block text-[#7A736A] mb-1.5">日常活动水平（初始先验）</label>
            <select
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
              className="w-full rounded-xl border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-2 text-[#2C2A29]"
            >
              <option value="sedentary">久坐办公（很少运动）</option>
              <option value="light">轻度活动（每周运动 1-2 次）</option>
              <option value="moderate">中度活动（每周运动 3-4 次）</option>
              <option value="active">高频训练（每周运动 5+ 次）</option>
            </select>
          </div>

          <div className="text-xs space-y-2">
            <label className="block text-[#7A736A]">阶段目标</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'cut', label: '减脂', rate: -0.5 },
                { key: 'maintain', label: '维持', rate: 0 },
                { key: 'bulk', label: '增肌', rate: 0.25 },
              ].map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => {
                    setGoalType(g.key as GoalType);
                    setWeeklyRatePct(g.rate);
                  }}
                  className={`py-2.5 rounded-xl font-medium transition-colors cursor-pointer ${
                    goalType === g.key
                      ? 'bg-[#2E6F56] text-white'
                      : 'bg-[#FAF8F5] text-[#5D564E] border border-[#E5DFD5]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          {goalType !== 'maintain' && (
            <div className="text-xs">
              <div className="flex justify-between mb-1">
                <span className="text-[#7A736A]">每周目标变化速率</span>
                <span className="font-semibold text-[#2E6F56]">
                  {weeklyRatePct > 0 ? `+${weeklyRatePct}%` : `${weeklyRatePct}%`} 体重 / 周
                </span>
              </div>
              <input
                type="range"
                min={goalType === 'cut' ? -1.0 : 0.1}
                max={goalType === 'cut' ? -0.2 : 0.5}
                step={0.05}
                value={weeklyRatePct}
                onChange={(e) => setWeeklyRatePct(Number(e.target.value))}
                className="w-full accent-[#2E6F56]"
              />
            </div>
          )}

          <div className="text-xs">
            <label className="block text-[#7A736A] mb-1.5">每周 Check-in Day（固定校准日）</label>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setCheckInDay(idx)}
                  className={`py-2 rounded-xl text-[11px] font-medium cursor-pointer ${
                    checkInDay === idx
                      ? 'bg-[#2E6F56] text-white'
                      : 'bg-[#FAF8F5] text-[#5D564E] border border-[#E5DFD5]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-[#EFEAE2] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs text-[#7A736A] hover:bg-[#F5F2EC] cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2E6F56] hover:bg-[#255B46] text-white text-xs font-medium cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            保存设置
          </button>
        </div>
      </form>
    </div>
  );
}
