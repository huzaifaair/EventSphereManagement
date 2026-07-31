const baseUrl = process.env.LOAD_TEST_URL || "http://127.0.0.1:5000/api";
const requestCount = Math.max(1, Number(process.env.LOAD_TEST_REQUESTS || 200));

const startedAt = performance.now();
const results = await Promise.all(Array.from({ length: requestCount }, async () => {
  const started = performance.now();
  try {
    const response = await fetch(`${baseUrl}/events`);
    await response.arrayBuffer();
    return { ok: response.ok, status: response.status, duration: performance.now() - started };
  } catch (error) {
    return { ok: false, status: 0, duration: performance.now() - started, error: error.message };
  }
}));

const durations = results.map((result) => result.duration).sort((a, b) => a - b);
const percentile = (value) => durations[Math.min(durations.length - 1, Math.ceil(durations.length * value) - 1)];
const failed = results.filter((result) => !result.ok);
const report = {
  requests: requestCount,
  passed: requestCount - failed.length,
  failed: failed.length,
  totalMs: Number((performance.now() - startedAt).toFixed(1)),
  averageMs: Number((durations.reduce((sum, value) => sum + value, 0) / durations.length).toFixed(1)),
  p95Ms: Number(percentile(0.95).toFixed(1)),
  maxMs: Number(durations.at(-1).toFixed(1))
};

console.log(JSON.stringify(report, null, 2));
if (failed.length) process.exitCode = 1;
