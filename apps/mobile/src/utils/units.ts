export type WeightUnit = 'kg' | 'lb';

const KG_TO_LB = 2.2046226218;

export function kgToDisplay(kg: number, unit: WeightUnit): number {
  if (!Number.isFinite(kg)) return 0;
  if (unit === 'lb') return Math.round(kg * KG_TO_LB * 2) / 2;
  return Math.round(kg * 100) / 100;
}

export function displayToKg(value: number, unit: WeightUnit): number {
  if (!Number.isFinite(value)) return 0;
  if (unit === 'lb') return Math.round((value / KG_TO_LB) * 100) / 100;
  return Math.round(value * 100) / 100;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  const val = kgToDisplay(kg, unit);
  const rounded = Number.isInteger(val) ? String(val) : val.toFixed(1);
  return `${rounded} ${unit}`;
}

export function formatVolume(volumeKg: number, unit: WeightUnit): string {
  const val = Math.round(unit === 'lb' ? volumeKg * KG_TO_LB : volumeKg);
  return `${val.toLocaleString('en-IN')} ${unit}`;
}

export function estimate1RM(weight: number, reps: number): number {
  if (!Number.isFinite(weight) || weight <= 0) return 0;
  const r = Math.max(1, Math.round(reps || 1));
  if (r === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + r / 30) * 10) / 10;
}
