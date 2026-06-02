#!/usr/bin/env node
require('dotenv').config();
const fs = require('fs');
const readline = require('readline');
const { runAgent } = require('./src/agent');
const { formatResults } = require('./src/utils');

const args = process.argv.slice(2);
const flags = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--spec' || args[i] === '-s') flags.spec = args[++i];
  if (args[i] === '--lang' || args[i] === '-l') flags.lang = args[++i];
  if (args[i] === '--iter' || args[i] === '-i') flags.maxIter = parseInt(args[++i]);
  if (args[i] === '--out' || args[i] === '-o') flags.out = args[++i];
  if (args[i] === '--help' || args[i] === '-h') {
    console.log(`
Autonomous Coding Agent

Usage:
  node index.js [options]

Options:
  -s, --spec <text|file>   Feature spec text or path to .txt file
  -l, --lang <language>    javascript | python | typescript (default: javascript)
  -i, --iter <n>           Max iterations (default: 3)
  -o, --out <file>         Save final code to file

Examples:
  node index.js --spec "Write a isPrime(n) function" --lang javascript
  node index.js --spec spec.txt --lang python --iter 4 --out result.py
    `);
    process.exit(0);
  }
}

async function getSpec() {
  if (flags.spec) {
    // If it's a file path, read it
    if (fs.existsSync(flags.spec)) return fs.readFileSync(flags.spec, 'utf8').trim();
    return flags.spec.trim();
  }

  // Interactive prompt
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    console.log('\n📋 Enter your feature spec (press Enter twice when done):\n');
    let spec = '';
    let blankCount = 0;
    rl.on('line', line => {
      if (line === '') {
        blankCount++;
        if (blankCount >= 1 && spec.trim()) { rl.close(); resolve(spec.trim()); }
      } else {
        blankCount = 0;
        spec += line + '\n';
      }
    });
  });
}

async function main() {
  console.log('\n🤖 Autonomous Coding Agent (powered by Groq)\n');

  const spec = await getSpec();
  const language = flags.lang || 'javascript';
  const maxIterations = flags.maxIter || 3;

  console.log(`\n📝 Spec: ${spec.slice(0, 80)}${spec.length > 80 ? '…' : ''}`);
  console.log(`🔧 Language: ${language} | Max iterations: ${maxIterations}\n`);

  let finalCode = null;

  await runAgent({
    spec,
    language,
    maxIterations,
    onProgress({ type, iteration, code, results, message, iterations }) {
      switch (type) {
        case 'iteration_start':
          console.log(`\n━━━ Iteration ${iteration} ━━━`);
          break;
        case 'status':
          process.stdout.write(`  ${message}\r`);
          break;
        case 'iteration_done':
          process.stdout.write('                              \r');
          console.log(`  Results:\n${formatResults(results)}`);
          finalCode = code;
          break;
        case 'success':
          console.log(`\n✅ All tests passed in ${iterations} iteration${iterations > 1 ? 's' : ''}!\n`);
          finalCode = code;
          break;
        case 'max_iterations':
          console.log(`\n⚠️  Max iterations reached. Some tests may still be failing.\n`);
          finalCode = code;
          break;
      }
    },
  });

  if (finalCode) {
    if (flags.out) {
      fs.writeFileSync(flags.out, finalCode, 'utf8');
      console.log(`💾 Code saved to: ${flags.out}`);
    } else {
      console.log('\n── Final code ──\n');
      console.log(finalCode);
    }
  }
}

main().catch(err => {
  console.error('\n❌ Error:', err.message);
  process.exit(1);
});
