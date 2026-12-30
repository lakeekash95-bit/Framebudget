// All rates use USD (or another common base currency), converted only at display.
export const defaults = Object.freeze({
  duration: 60, clip: 10, secondsPerClip: 50, retryPct: 15,
  parallel: 1, hourly: 1.2, startupMinutes: 13,
  modelGB: 69, downloadMbps: 720, overheadPct: 20,
  bandwidthPerTB: 4, diskGB: 85, storageHourly: 0.024,
  idleDays: 2, fx: 95, currency: 'INR'
});
const fields = Object.keys(defaults).filter(k => k !== 'currency');
export function validate(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Plan must be an object");
  const p = {...defaults};
  for (const key of Object.keys(defaults)) if (Object.hasOwn(raw,key)) p[key] = raw[key];
  for (const k of fields) {
    if (typeof p[k] !== 'number' || !Number.isFinite(p[k]) || p[k] < 0) throw new Error(k + ' must be a finite non-negative number');
  }
  for (const k of ['duration','clip','secondsPerClip','parallel','downloadMbps','fx']) {
    if (p[k] <= 0) throw new Error(k + ' must be greater than zero');
  }
  if (!Number.isSafeInteger(p.parallel) || p.parallel > 1000) throw new Error('Parallel GPUs must be a whole number (1–1000)');
  if (p.retryPct > 1000 || p.overheadPct > 1000) throw new Error('Percentage must not exceed 1000');
  if (typeof p.currency !== 'string' || !/^[A-Z]{3}$/.test(p.currency)) throw new Error('Currency must be a 3-letter code');
  if (p.duration / p.clip > 1000000) throw new Error('Plan exceeds one million clips');
  if (fields.some(k => p[k] > 1e12)) throw new Error('Input exceeds supported numerical range');
  if (p.diskGB < p.modelGB) throw new Error('Disk must fit the model download');
  return p;
}
export function estimate(raw) {
  const p = validate(raw);
  const clips = Math.ceil(p.duration / p.clip);
  const attempts = clips + Math.ceil(clips * p.retryPct / 100);
  const active = Math.min(p.parallel, attempts);
  const batches = Math.ceil(attempts / active);
  const downloadSeconds = p.modelGB * 8000 / p.downloadMbps * (1 + p.overheadPct / 100);
  // Startup time is an estimate in addition to downloading. Set it to zero if included.
  const coldSeconds = p.startupMinutes * 60 + downloadSeconds;
  const renderSeconds = batches * p.secondsPerClip;
  // Conservative bill: all active workers remain rented through the slowest batch.
  const coldGpuHours = (coldSeconds + renderSeconds) / 3600 * active;
  const warmGpuHours = (p.startupMinutes * 60 + renderSeconds) / 3600 * active;
  const downloadCost = p.modelGB * active / 1000 * p.bandwidthPerTB;
  const coldCompute = coldGpuHours * p.hourly;
  const warmCompute = warmGpuHours * p.hourly;
  const coldStorage = coldGpuHours * p.storageHourly;
  const warmStorage = warmGpuHours * p.storageHourly;
  const idleStorage = p.idleDays * 24 * p.storageHourly * active;
  const redownloadCost = Math.max(0, coldCompute + coldStorage + downloadCost - warmCompute - warmStorage);
  const breakEvenHours = p.storageHourly > 0 ? redownloadCost / (p.storageHourly * active) : null;
  const coldTotal = coldCompute + coldStorage + downloadCost;
  const warmTotal = warmCompute + warmStorage;
  return { clips, attempts, active, batches, downloadSeconds, coldSeconds, renderSeconds, coldGpuHours, warmGpuHours,
    coldCompute, coldStorage, downloadCost, idleStorage, warmCompute, warmStorage, coldTotal,
    warmTotal, breakEvenHours, keepAdvantage: redownloadCost - idleStorage,
    totalWithIdle: coldTotal + idleStorage, costPerOutputMinute: coldTotal / (p.duration / 60) };
}
export function compare(raw, offers) {
  if (!Array.isArray(offers) || !offers.length) throw new Error('At least one offer is required');
  return offers.map(offer => {
    const {name, ...override} = offer;
    if (typeof name !== 'string' || !name.trim()) throw new Error('Offer name is required');
    const result = estimate({...raw, ...override});
    return {name, ...result};
  }).sort((a,b) => a.coldTotal - b.coldTotal);
}
