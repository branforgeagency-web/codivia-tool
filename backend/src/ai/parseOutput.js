// The AI's answer as data: JSON when it is JSON (also inside ```json fences), else null (text only).
const parseOutput = (text) => {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const fenced = raw.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const body = fenced ? fenced[1] : raw;
  if (!/^[[{]/.test(body)) return null;
  try {
    const data = JSON.parse(body);
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
};

module.exports = { parseOutput };
