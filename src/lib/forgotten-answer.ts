// A device-local cutoff prevents account history from restoring forgotten answers.
export function isForgottenAnswer(createdAt: string, forgottenAt: string | null): boolean {
  if (!forgottenAt) return false;
  return Date.parse(createdAt) <= Date.parse(forgottenAt);
}