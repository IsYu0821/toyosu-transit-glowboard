export function departureAdvice(minutes: number): string | null {
  if (minutes < 5) {
    return "諦めてください";
  }
  if (minutes < 10) {
    return "走ってください";
  }
  if (minutes < 15) {
    return "今すぐに出発してください";
  }
  return null;
}
