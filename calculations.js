export function roundTo(value, decimalPlaces = 2) {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** decimalPlaces;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function calculateBitRun(runDepth, pullOutDepth) {
  if (
    runDepth == null || runDepth === "" ||
    pullOutDepth == null || pullOutDepth === ""
  ) return null;
  const run = Number(runDepth);
  const pullOut = Number(pullOutDepth);
  if (!Number.isFinite(run) || !Number.isFinite(pullOut)) return null;
  return roundTo(pullOut - run);
}

export function calculateAverageRop(bitRun, bitHours) {
  if (bitRun == null || bitHours == null) return null;
  const distance = Number(bitRun);
  const hours = Number(bitHours);
  if (!Number.isFinite(distance) || !Number.isFinite(hours) || distance < 0 || hours <= 0) return null;
  return roundTo(distance / hours);
}
