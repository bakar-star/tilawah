/** Calendar date in the device's current time zone (not UTC). */
export function localDateKey(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function localPeriodKey(schedule: string, date = new Date()): string {
  if (schedule !== "friday") return localDateKey(date);
  const friday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  friday.setDate(friday.getDate() - ((friday.getDay() + 2) % 7));
  return `fri-${localDateKey(friday)}`;
}
