import type { DashboardPayload, InputMode, MealItem, MealType, ParsedMealResult, UserProfile } from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getDashboard: () => request<DashboardPayload>('/api/dashboard'),

  parseMeal: (payload: {
    text?: string;
    imageBase64?: string;
    fileName?: string;
    inputMode: InputMode;
    mealType?: MealType;
  }) =>
    request<ParsedMealResult>('/api/meals/parse', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveMeal: (payload: {
    mealType: MealType;
    inputMode: InputMode;
    rawInput: string;
    summary: string;
    items: MealItem[];
  }) =>
    request<DashboardPayload>('/api/meals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteMeal: (id: string) =>
    request<DashboardPayload>(`/api/meals/${id}`, {
      method: 'DELETE',
    }),

  logWeight: (weightKg: number, note?: string) =>
    request<DashboardPayload>('/api/weights', {
      method: 'POST',
      body: JSON.stringify({ weightKg, note }),
    }),

  applyCheckIn: () =>
    request<DashboardPayload>('/api/checkin/apply', {
      method: 'POST',
    }),

  updateProfile: (patch: Partial<UserProfile>) =>
    request<DashboardPayload>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  resetDemo: () =>
    request<DashboardPayload>('/api/demo/reset', {
      method: 'POST',
    }),
};
