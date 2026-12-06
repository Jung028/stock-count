export function daysLeft(onHandQty: number, averageDailyUse: number | undefined): number | null {
  if (averageDailyUse === undefined || averageDailyUse === 0) return null;
  return onHandQty / averageDailyUse;
}
