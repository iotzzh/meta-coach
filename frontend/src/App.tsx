import { useEffect, useState } from 'react';
import {
  Activity,
  CalendarCheck2,
  Flame,
  Loader2,
  RotateCcw,
  Scale,
  Settings,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { api } from './api/client';
import type { DashboardPayload, UserProfile } from './types';
import { QuickLogBar } from './components/QuickLogBar';
import { AdherenceBanner } from './components/AdherenceBanner';
import { TodaySummaryCard } from './components/TodaySummaryCard';
import { MetabolicCharts } from './components/MetabolicCharts';
import { CheckInModal } from './components/CheckInModal';
import { SettingsDrawer } from './components/SettingsDrawer';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export default function App() {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [weightInput, setWeightInput] = useState('');
  const [savingWeight, setSavingWeight] = useState(false);
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function loadDashboard() {
    try {
      const data = await api.getDashboard();
      setDashboard(data);
      if (data.tdee.currentScaleWeightKg) {
        setWeightInput(String(data.tdee.currentScaleWeightKg));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  async function handleLogWeight(e: React.FormEvent) {
    e.preventDefault();
    const val = Number(weightInput);
    if (!val || val < 30 || val > 250) return;
    setSavingWeight(true);
    try {
      const updated = await api.logWeight(val, '晨起称重');
      setDashboard(updated);
      notify(`已记录今日体重 ${val.toFixed(1)} kg，趋势曲线已更新`);
    } finally {
      setSavingWeight(false);
    }
  }

  async function handleDeleteMeal(id: string) {
    const updated = await api.deleteMeal(id);
    setDashboard(updated);
    notify('已移除该条饮食记录');
  }

  async function handleApplyCheckIn() {
    const updated = await api.applyCheckIn();
    setDashboard(updated);
    notify(`下周预算已更新为 ${updated.profile.currentCalorieBudget} kcal/天`);
  }

  async function handleUpdateProfile(patch: Partial<UserProfile>) {
    const updated = await api.updateProfile(patch);
    setDashboard(updated);
    notify('代谢档案已更新');
  }

  async function handleResetDemo() {
    const updated = await api.resetDemo();
    setDashboard(updated);
    if (updated.tdee.currentScaleWeightKg) {
      setWeightInput(String(updated.tdee.currentScaleWeightKg));
    }
    notify('已重置 28 天演示数据');
  }

  if (loading || !dashboard) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[#7A736A] gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-[#2E6F56]" />
        正在启动动态 TDEE 算法引擎...
      </div>
    );
  }

  const { profile, tdee, checkIn, adherence } = dashboard;
  const tdeeUp = tdee.tdeeDelta7d >= 0;
  const weightDown = tdee.trendWeightDelta7d <= 0;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C2A29] pb-16">
      {/* Top Minimalist Navbar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/85 backdrop-blur-md border-b border-[#ECE7DF]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-2xl bg-[#2E6F56] text-white flex items-center justify-center shadow-xs">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-[#2C2A29]">MetaCoach</h1>
                <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#EBF3EF] text-[#2E6F56]">
                  AI 代谢私教
                </span>
              </div>
              <p className="text-[11px] text-[#8E867B] hidden sm:block">
                极简 AI 饮食管家 · 确定性动态 TDEE 引擎
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCheckIn(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-[#EBF3EF] hover:bg-[#DCECE4] text-[#234E3C] transition-colors cursor-pointer"
            >
              <CalendarCheck2 className="w-3.5 h-3.5" />
              <span>
                {checkIn.isCheckInDayToday
                  ? '今日 Check-in 校准'
                  : `每${WEEKDAYS[profile.checkInDay]} Check-in`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleResetDemo()}
              title="重置 28 天演示数据"
              className="p-2 rounded-full text-[#7A736A] hover:bg-[#EFEAE2] hover:text-[#2C2A29] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              title="目标与档案设置"
              className="p-2 rounded-full text-[#7A736A] hover:bg-[#EFEAE2] hover:text-[#2C2A29] transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        {/* 1. Zero-Friction AI Quick Log Hero */}
        <QuickLogBar
          onSaved={(updated) => {
            setDashboard(updated);
            notify('饮食已入账，动态代谢引擎已同步');
          }}
        />

        {/* 2. Adherence-Neutral Emotional Value Banner */}
        <AdherenceBanner adherence={adherence} />

        {/* 3. Today's Summary + Hardcore Metabolic Telemetry */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7">
            <TodaySummaryCard dashboard={dashboard} onDeleteMeal={(id) => void handleDeleteMeal(id)} />
          </div>

          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Dynamic TDEE Card */}
            <div className="rounded-3xl bg-white border border-[#ECE7DF] p-5 shadow-[0_2px_16px_rgba(44,42,41,0.03)]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A736A]">
                  <Flame className="w-4 h-4 text-[#C58A3A]" />
                  真实动态 TDEE（每日总消耗）
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#F5F2EC] text-[#5D564E]">
                  <ShieldCheck className="w-3 h-3 text-[#2E6F56]" />
                  置信度 {Math.round(tdee.confidence * 100)}%
                </span>
              </div>

              <div className="flex items-baseline gap-2.5 mt-2.5">
                <span className="text-3xl font-bold tracking-tight text-[#2C2A29]">
                  {tdee.currentDynamicTdee}
                </span>
                <span className="text-sm text-[#8E867B]">kcal / 天</span>
                <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-[#2E6F56] bg-[#EBF3EF] px-2.5 py-0.5 rounded-full">
                  {tdeeUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  7日 {tdeeUp ? `+${tdee.tdeeDelta7d}` : tdee.tdeeDelta7d} kcal
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-4 text-xs">
                <div className="rounded-2xl bg-[#FAF8F5] px-3 py-2">
                  <span className="text-[#8E867B] block text-[11px]">14日均摄入</span>
                  <strong className="text-[#2C2A29]">{tdee.avgIntake14d} kcal</strong>
                </div>
                <div className="rounded-2xl bg-[#FAF8F5] px-3 py-2">
                  <span className="text-[#8E867B] block text-[11px]">公式初始先验</span>
                  <strong className="text-[#5D564E]">{tdee.priorTdee} kcal</strong>
                </div>
              </div>
            </div>

            {/* EWMA Trend Weight + 1-Second Morning Weight Logger */}
            <div className="rounded-3xl bg-white border border-[#ECE7DF] p-5 shadow-[0_2px_16px_rgba(44,42,41,0.03)] flex-1 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A736A]">
                    <Scale className="w-4 h-4 text-[#2E6F56]" />
                    EWMA 趋势体重
                  </span>
                  <span className="text-[11px] text-[#8E867B]">
                    近14天记录 {tdee.loggedWeightDays14d}/14 天
                  </span>
                </div>

                <div className="flex items-baseline gap-2.5 mt-2.5">
                  <span className="text-3xl font-bold tracking-tight text-[#2C2A29]">
                    {tdee.currentTrendWeightKg.toFixed(1)}
                  </span>
                  <span className="text-sm text-[#8E867B]">kg</span>
                  <span className="ml-auto text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#F5F2EC] text-[#5D564E]">
                    7日变化 {weightDown ? '' : '+'}
                    {tdee.trendWeightDelta7d.toFixed(2)} kg
                  </span>
                </div>

                {tdee.currentScaleWeightKg && (
                  <p className="text-[11px] text-[#8E867B] mt-1.5">
                    最近晨起称重 {tdee.currentScaleWeightKg.toFixed(1)} kg（趋势线已自动过滤日常水分波动）
                  </p>
                )}
              </div>

              <form onSubmit={handleLogWeight} className="flex items-center gap-2 pt-2 border-t border-[#F1ECE4]">
                <input
                  type="number"
                  step="0.1"
                  min="30"
                  max="250"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  placeholder="今日晨重 (kg)"
                  className="flex-1 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5] px-3 py-2 text-sm text-[#2C2A29] focus:outline-none focus:border-[#2E6F56]"
                />
                <button
                  type="submit"
                  disabled={savingWeight}
                  className="px-4 py-2 rounded-xl bg-[#2C2A29] hover:bg-[#1E1C1B] text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                >
                  {savingWeight ? '记录中...' : '记体重'}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* 4. Deterministic Metabolic Charts */}
        <MetabolicCharts tdee={tdee} calorieBudget={profile.currentCalorieBudget} />
      </main>

      {/* Weekly Check-in Modal */}
      {showCheckIn && (
        <CheckInModal
          proposal={checkIn}
          onClose={() => setShowCheckIn(false)}
          onApply={handleApplyCheckIn}
        />
      )}

      {/* Profile Settings Drawer */}
      {showSettings && (
        <SettingsDrawer
          profile={profile}
          onClose={() => setShowSettings(false)}
          onSave={handleUpdateProfile}
        />
      )}

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#2C2A29] text-white text-xs px-4 py-2.5 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
