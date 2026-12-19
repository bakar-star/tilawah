export interface TasbihState { count: number; target: number }
export const TARGETS = [0, 33, 99, 100] as const;

/** One tap. `target` 0 means free-form. Reaching the target is reported once, and counting carries on. */
export function tap(state: TasbihState): { state: TasbihState; reached: boolean } {
  const count = Math.min(state.count + 1, 999_999);
  return { state: { ...state, count }, reached: state.target > 0 && count === state.target };
}
export const undo = (s: TasbihState): TasbihState => ({ ...s, count: Math.max(0, s.count - 1) });
export const reset = (s: TasbihState): TasbihState => ({ ...s, count: 0 });

export function parseTasbih(raw: string | null): TasbihState {
  try {
    const v = JSON.parse(raw ?? "") as Partial<TasbihState>;
    const count = Number.isInteger(v.count) && (v.count as number) >= 0 ? Math.min(v.count as number, 999_999) : 0;
    const target = (TARGETS as readonly number[]).includes(v.target as number) ? (v.target as number) : 0;
    return { count, target };
  } catch { return { count: 0, target: 0 }; }
}
