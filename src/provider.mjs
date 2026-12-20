// Providers expose embed(texts) -> Promise<number[][]>. Never mix models within a session.
export function normalize(vector) {
  if (!Array.isArray(vector) || !vector.length || !vector.every(Number.isFinite))
    throw new Error('Invalid embedding');
  const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  if (!norm || !Number.isFinite(norm)) throw new Error('Invalid embedding norm');
  return vector.map(n => n / norm);
}
export async function vectors(provider, texts) {
  const rows = await provider.embed(texts);
  if (!Array.isArray(rows) || rows.length !== texts.length) throw new Error('Wrong embedding count');
  const result = rows.map(normalize);
  if (result.some(row => row.length !== result[0].length)) throw new Error('Mixed dimensions');
  return result;
}
