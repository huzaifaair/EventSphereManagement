export async function keepLoaderVisible(startedAt, minimumMs = 450) {
  const remaining = minimumMs - (performance.now() - startedAt);
  if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
}
