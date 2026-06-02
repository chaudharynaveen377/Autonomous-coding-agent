function extractCode(text) {
  // Try fenced code block first
  const fenced = text.match(/```(?:\w+)?\n([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  return text.trim();
}

function extractJSON(text) {
  const fenced = text.match(/```(?:json)?\n?([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  try {
    return JSON.parse(raw.trim());
  } catch {
    // Try to find an array in the text
    const arrMatch = raw.match(/(\[[\s\S]*\])/);
    if (arrMatch) {
      try { return JSON.parse(arrMatch[1]); } catch { /* ignore */ }
    }
    return null;
  }
}

function formatResults(results) {
  const pass = results.filter(t => t.pass).length;
  const fail = results.filter(t => !t.pass).length;
  const lines = results.map(t => `  ${t.pass ? '✓' : '✗'} ${t.name}${t.message ? ` — ${t.message}` : ''}`);
  return [`${pass} passed, ${fail} failed`, ...lines].join('\n');
}

module.exports = { extractCode, extractJSON, formatResults };
