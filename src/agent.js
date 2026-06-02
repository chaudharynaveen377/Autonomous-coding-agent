const { callGroq } = require('./llm');
const { runTests } = require('./testRunner');
const { extractCode, extractJSON } = require('./utils');

async function runAgent({ spec, language = 'javascript', maxIterations = 3, onProgress }) {
  let previousCode = null;
  let previousFailures = null;
  const history = [];

  for (let i = 0; i < maxIterations; i++) {
    onProgress?.({ type: 'iteration_start', iteration: i + 1 });

    // Step 1: Write or fix code
    onProgress?.({ type: 'status', message: 'Writing code...' });
    const code = await writeCode({ spec, language, previousCode, previousFailures });

    // Step 2: Generate tests
    onProgress?.({ type: 'status', message: 'Generating tests...' });
    const testCode = await writeTests({ spec, code, language });

    // Step 3: Run tests
    onProgress?.({ type: 'status', message: 'Running tests...' });
    const results = await runTests({ code, testCode, language });

    history.push({ iteration: i + 1, code, testCode, results });
    onProgress?.({ type: 'iteration_done', iteration: i + 1, code, results });

    const allPass = results.every(t => t.pass);
    if (allPass) {
      onProgress?.({ type: 'success', iterations: i + 1, code });
      return { success: true, code, iterations: i + 1, history };
    }

    previousCode = code;
    previousFailures = results
      .filter(t => !t.pass)
      .map(t => `- ${t.name}: ${t.message || 'failed'}`)
      .join('\n');
  }

  const lastCode = history[history.length - 1]?.code;
  onProgress?.({ type: 'max_iterations', code: lastCode });
  return { success: false, code: lastCode, iterations: maxIterations, history };
}

async function writeCode({ spec, language, previousCode, previousFailures }) {
  const system = `You are an expert ${language} developer. Write clean, correct, well-commented code. Reply with ONLY the code block, no explanation.`;

  let prompt;
  if (!previousCode) {
    prompt = `Feature spec:\n${spec}\n\nWrite the ${language} implementation.`;
  } else {
    prompt = `Feature spec:\n${spec}\n\nPrevious code had these test failures:\n${previousFailures}\n\nPrevious code:\n\`\`\`\n${previousCode}\n\`\`\`\n\nFix the issues and return the corrected implementation.`;
  }

  const reply = await callGroq([{ role: 'user', content: prompt }], system);
  return extractCode(reply);
}

async function writeTests({ spec, code, language }) {
  const system = `You are a rigorous test engineer. Write thorough unit tests.
For JavaScript/TypeScript: use Jest syntax (describe/it/expect).
For Python: use pytest syntax.
Return ONLY the test code block, no explanation.`;

  const prompt = `Spec:\n${spec}\n\nCode to test:\n\`\`\`\n${code}\n\`\`\`\n\nWrite 6-8 meaningful test cases covering happy path, edge cases, and error handling.`;

  const reply = await callGroq([{ role: 'user', content: prompt }], system);
  return extractCode(reply);
}

module.exports = { runAgent };
