export function onlineExamDeadline(
  startedAt: Date,
  closeAt: Date | null | undefined,
  durationMinutes: number | null | undefined,
): Date {
  if (!durationMinutes || durationMinutes < 1) return new Date(startedAt);
  const durationDeadline = new Date(startedAt.getTime() + durationMinutes * 60_000);
  if (!closeAt) return durationDeadline;
  return new Date(Math.min(closeAt.getTime(), durationDeadline.getTime()));
}
