const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

async function runTests({ code, testCode, language }) {
  const lang = language.toLowerCase();

  if (lang === 'javascript' || lang === 'typescript') {
    return runJSTests({ code, testCode });
  } else if (lang === 'python') {
    return runPythonTests({ code, testCode });
  }

  throw new Error(`Unsupported language: ${language}`);
}

function runJSTests({ code, testCode }) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-'));

  try {
    // Write implementation
    fs.writeFileSync(path.join(tmpDir, 'implementation.js'), code);

    // Wrap test code to require the implementation
    const fullTest = `
const {
  ${extractExports(code).join(',\n  ')}
} = require('./implementation');

${testCode}
    `;
    fs.writeFileSync(path.join(tmpDir, 'implementation.test.js'), fullTest);

    // Write minimal package.json for jest
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ name: 'agent-test', version: '1.0.0' })
    );

    // Run jest
    const output = execSync(
      `npx --yes jest --no-coverage --json 2>/dev/null`,
      { cwd: tmpDir, timeout: 30000, encoding: 'utf8' }
    );

    return parseJestOutput(output);
  } catch (err) {
    // Jest exits non-zero on failures; stdout still has JSON
    const output = err.stdout || '';
    if (output.includes('"testResults"')) {
      return parseJestOutput(output);
    }
    return [{ name: 'Test execution error', pass: false, message: (err.stderr || err.message).slice(0, 300) }];
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function runPythonTests({ code, testCode }) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-'));

  try {
    fs.writeFileSync(path.join(tmpDir, 'implementation.py'), code);

    const fullTest = `
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from implementation import *

${testCode}
    `;
    fs.writeFileSync(path.join(tmpDir, 'test_implementation.py'), fullTest);

    const output = execSync(
      `python -m pytest test_implementation.py -v --tb=short 2>&1`,
      { cwd: tmpDir, timeout: 30000, encoding: 'utf8' }
    );

    return parsePytestOutput(output);
  } catch (err) {
    const output = err.stdout || err.stderr || err.message;
    return parsePytestOutput(output);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function parseJestOutput(output) {
  try {
    const json = JSON.parse(output);
    const results = [];
    for (const suite of json.testResults || []) {
      for (const test of suite.testResults || []) {
        results.push({
          name: test.fullName || test.title,
          pass: test.status === 'passed',
          message: test.failureMessages?.[0]?.slice(0, 200) || '',
        });
      }
    }
    return results.length ? results : [{ name: 'No tests found', pass: false, message: '' }];
  } catch {
    return [{ name: 'Could not parse test output', pass: false, message: output.slice(0, 200) }];
  }
}

function parsePytestOutput(output) {
  const results = [];
  const lines = output.split('\n');
  for (const line of lines) {
    const passMatch = line.match(/^(test\S+)\s+PASSED/);
    const failMatch = line.match(/^(test\S+)\s+FAILED/);
    if (passMatch) results.push({ name: passMatch[1], pass: true, message: '' });
    if (failMatch) results.push({ name: failMatch[1], pass: false, message: '' });
  }
  if (!results.length) {
    const hasError = output.includes('ERROR') || output.includes('error');
    return [{ name: 'Test run', pass: !hasError, message: output.slice(0, 200) }];
  }
  return results;
}

// Naive export extractor for JS — finds module.exports assignments
function extractExports(code) {
  const matches = [];
  // module.exports = { fn1, fn2 }
  const objMatch = code.match(/module\.exports\s*=\s*\{([^}]+)\}/);
  if (objMatch) {
    return objMatch[1].split(',').map(s => s.trim().split(':')[0].trim()).filter(Boolean);
  }
  // module.exports.fn = ...
  const propMatches = code.matchAll(/module\.exports\.(\w+)\s*=/g);
  for (const m of propMatches) matches.push(m[1]);
  // function declarations
  const fnMatches = code.matchAll(/^(?:function|const|let|var)\s+(\w+)/gm);
  for (const m of fnMatches) matches.push(m[1]);
  return [...new Set(matches)].slice(0, 10);
}

module.exports = { runTests };
