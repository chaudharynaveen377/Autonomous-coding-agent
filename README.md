# 🤖 Autonomous Coding Agent

An AI-powered agent that takes a plain-language feature spec, writes code, runs real tests, and **iterates automatically until all tests pass** — with zero human intervention.

Powered by **Groq** (free API, no credit card required).

---

## How it works

```
Feature Spec
     │
     ▼
┌─────────────┐
│   Plan &    │
│  decompose  │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  Write code │◄──────────────┐
│  (Llama 3)  │               │
└──────┬──────┘               │
       │                      │ fix failures
       ▼                      │
┌─────────────┐               │
│  Generate   │               │
│    tests    │               │
└──────┬──────┘               │
       │                      │
       ▼                      │
┌─────────────┐    fail  ┌────┴────┐
│  Run tests  │─────────►│Evaluate │
│ (Jest/pytest)│          └─────────┘
└──────┬──────┘
       │ pass
       ▼
  ✅ Ship code
```

The agent runs a loop:
1. **Write** — generates clean code from the spec
2. **Test** — generates meaningful test cases and runs them with Jest or pytest
3. **Evaluate** — if tests fail, feeds failures back as context
4. **Fix** — rewrites with failure details, repeats until pass or max iterations

---

## Prerequisites

- Node.js 18+
- Python 3.8+ *(only needed for Python specs)*
- A free Groq API key → [console.groq.com](https://console.groq.com)

---

## Setup

```bash
# 1. Clone or download this folder
cd autonomous-coding-agent

# 2. Install dependencies
npm install

# 3. Add your Groq API key
cp .env.example .env
# Edit .env and paste your GROQ_API_KEY

# 4. Run it
node index.js
```

---

## Usage

### Interactive mode
```bash
node index.js
# You'll be prompted to enter your spec
```

### Inline spec
```bash
node index.js --spec "Write a function that reverses a string"
```

### From a spec file
```bash
node index.js --spec examples/is-prime.txt --lang javascript
```

### With options
```bash
node index.js \
  --spec examples/stack.txt \
  --lang javascript \
  --iter 4 \
  --out output/stack.js
```

### All flags

| Flag | Short | Default | Description |
|------|-------|---------|-------------|
| `--spec` | `-s` | *(prompt)* | Spec text or path to `.txt` file |
| `--lang` | `-l` | `javascript` | `javascript`, `python`, `typescript` |
| `--iter` | `-i` | `3` | Max retry iterations |
| `--out`  | `-o` | *(stdout)* | Save final code to file |
| `--help` | `-h` | — | Show help |

---

## Example output

```
🤖 Autonomous Coding Agent (powered by Groq)

📝 Spec: Write a isPrime(n) function that handles edge cases
🔧 Language: javascript | Max iterations: 3

━━━ Iteration 1 ━━━
  Results:
  2 passed, 2 failed
  ✓ isPrime(2) returns true
  ✓ isPrime(7) returns true
  ✗ isPrime(1) should return false — expected false, got true
  ✗ isPrime(0) should return false — expected false, got true

━━━ Iteration 2 ━━━
  Results:
  4 passed, 0 failed
  ✓ isPrime(2) returns true
  ✓ isPrime(7) returns true
  ✓ isPrime(1) should return false
  ✓ isPrime(0) should return false

✅ All tests passed in 2 iterations!

── Final code ──

function isPrime(n) {
  if (n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let i = 3; i <= Math.sqrt(n); i += 2) {
    if (n % i === 0) return false;
  }
  return true;
}

module.exports = { isPrime };
```

---

## Project structure

```
autonomous-coding-agent/
├── index.js              # CLI entry point
├── src/
│   ├── agent.js          # Main agent loop
│   ├── llm.js            # Groq API client
│   ├── testRunner.js     # Jest / pytest runner
│   └── utils.js          # Helpers (extract code, parse JSON)
├── examples/
│   ├── is-prime.txt      # Example spec
│   └── stack.txt         # Example spec
├── .env.example          # API key template
├── package.json
└── README.md
```

---

## Switching models

In `src/llm.js`, change the `DEFAULT_MODEL` constant:

```js
// Fast and free options on Groq:
const DEFAULT_MODEL = 'llama3-70b-8192';      // Best quality (default)
const DEFAULT_MODEL = 'llama3-8b-8192';       // Fastest
const DEFAULT_MODEL = 'mixtral-8x7b-32768';   // Longer context
```

All available at [console.groq.com/docs/models](https://console.groq.com/docs/models).

---

## Using a different LLM provider

Swap out `src/llm.js` for any OpenAI-compatible API. The agent only needs:

```js
async function callGroq(messages, system) {
  // Return a string response
}
module.exports = { callGroq };
```

Compatible providers: **OpenRouter**, **Together AI**, **Ollama** (local), **Google Gemini**, **OpenAI**.

---

## Limitations

- JavaScript tests require `npx jest` (downloaded on first run via `npx`)
- Python tests require `pytest` installed (`pip install pytest`)
- The agent writes and evaluates tests in the same LLM call — for production use, consider separating these steps or using a dedicated test framework with stricter sandboxing

---

## License

MIT
