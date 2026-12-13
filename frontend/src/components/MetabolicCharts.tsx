import { useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TdeeSummary } from '../types';

interface MetabolicChartsProps {
  tdee: TdeeSummary;
  calorieBudget: number;
}

export function MetabolicCharts({ tdee, calorieBudget }: MetabolicChartsProps) {
  const [activeTab, setActiveTab] = useState<'weight' | 'tdee'>('weight');

  const chartData = tdee.series.slice(-28).map((p) => ({
    ...p,
    shortDate: p.date.slice(5), // MM-DD
  }));

  const weights = chartData
    .flatMap((d) => [d.scaleWeightKg, d.trendWeightKg])
    .filter((v): v is number => v !== null);
  const minW = weights.length ? Math.floor((Math.min(...weights) - 0.8) * 10) / 10 : 60;
  const maxW = weights.length ? Math.ceil((Math.max(...weights) + 0.8) * 10) / 10 : 80;

  return (
    <section className="rounded-3xl bg-white border border-[#ECE7DF] p-5 sm:p-6 shadow-[0_2px_16px_rgba(44,42,41,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-semibold text-[#2C2A29]">确定性代谢引擎 · 28 天趋势</h2>
          <p className="text-xs text-[#7A736A] mt-0.5">
            纯数学模型驱动（EWMA 趋势体重 + 14 日滚动能量守恒反推 TDEE），绝不靠大模型瞎猜
          </p>
        </div>

        <div className="inline-flex rounded-2xl bg-[#F5F2EC] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('weight')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'weight'
                ? 'bg-white text-[#2C2A29] shadow-xs'
                : 'text-[#7A736A] hover:text-[#2C2A29]'
            }`}
          >
            趋势体重 vs 称重
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tdee')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'tdee'
                ? 'bg-white text-[#2C2A29] shadow-xs'
                : 'text-[#7A736A] hover:text-[#2C2A29]'
            }`}
          >
            动态 TDEE vs 摄入
          </button>
        </div>
      </div>

      <div className="h-[290px] w-full">
        {activeTab === 'weight' ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 12, bottom: 0, left: -12 }}>
              <defs>
                <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2E6F56" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#2E6F56" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE2" vertical={false} />
              <XAxis
                dataKey="shortDate"
                tick={{ fontSize: 11, fill: '#9C9488' }}
                axisLine={false}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis
                domain={[minW, maxW]}
                tick={{ fontSize: 11, fill: '#9C9488' }}
                axisLine={false}
                tickLine={false}
                unit="kg"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#ECE7DF',
                  borderRadius: '14px',
                  fontSize: '12px',
                  boxShadow: '0 6px 20px rgba(44,42,41,0.08)',
                }}
                formatter={(value: unknown, name: string) => {
                  if (value === null || value === undefined) return ['未记录', name];
                  return [`${value} kg`, name === 'trendWeightKg' ? 'EWMA 趋势体重' : '当日晨重'];
                }}
              />
              <Area
                type="monotone"
                dataKey="trendWeightKg"
                name="trendWeightKg"
                stroke="#2E6F56"
                strokeWidth={2.5}
                fill="url(#trendGrad)"
                dot={false}
                connectNulls
              />
              <Scatter
                dataKey="scaleWeightKg"
                name="scaleWeightKg"
                fill="#C58A3A"
                fillOpacity={0.75}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 12, bottom: 0, left: -8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE2" vertical={false} />
              <XAxis
                dataKey="shortDate"
                tick={{ fontSize: 11, fill: '#9C9488' }}
                axisLine={false}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 11, fill: '#9C9488' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#ECE7DF',
                  borderRadius: '14px',
                  fontSize: '12px',
                  boxShadow: '0 6px 20px rgba(44,42,41,0.08)',
                }}
                formatter={(value: unknown, name: string) => {
                  if (value === null || value === undefined) return ['未记录', name];
                  const label =
                    name === 'dynamicTdee'
                      ? '真实动态 TDEE'
                      : name === 'intakeCalories'
                        ? '当日总摄入'
                        : name;
                  return [`${value} kcal`, label];
                }}
              />
              <ReferenceLine
                y={calorieBudget}
                stroke="#C58A3A"
                strokeDasharray="4 4"
                label={{
                  value: `当前预算 ${calorieBudget}`,
                  position: 'insideTopRight',
                  fill: '#9E6518',
                  fontSize: 11,
                }}
              />
              <Bar
                dataKey="intakeCalories"
                name="intakeCalories"
                fill="#DCE8E2"
                radius={[6, 6, 0, 0]}
                maxBarSize={18}
              />
              <Line
                type="monotone"
                dataKey="dynamicTdee"
                name="dynamicTdee"
                stroke="#2E6F56"
                strokeWidth={2.5}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 mt-3 text-xs text-[#7A736A]">
        {activeTab === 'weight' ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2E6F56]" />
              EWMA 平滑趋势体重（过滤水分/盐分波动）
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#C58A3A]" />
              每日真实称重散点
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2E6F56]" />
              动态 TDEE 真实消耗曲线
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#DCE8E2]" />
              每日记录热量摄入
            </span>
          </>
        )}
      </div>
    </section>
  );
}
