# Google AI Lab: Gemini API Proving Ground

**Maintainer:** Isla Ruse Media LLC
**Environment:** Node.js (Linux/WSL)
**Core SDK:** `@google/generative-ai`

## Overview

This repository serves as a minimally durable, production-ready sandbox for testing and validating the core primitives of the Gemini API. It intentionally bypasses high-level frameworks to isolate and verify the architectural boundaries of standard generation, multimodal processing, and autonomous tool calling.

## Prerequisites

1. **Node.js** (v18+ recommended)
2. **API Key:** A valid Gemini API key must be present in a local `.env` file.

```env
# .env
GEMINI_API_KEY="your_api_key_here"
```

---

## Core Primitives (Isolated Tests)

These scripts demonstrate individual capabilities of the API in isolation.

### 1. System Instructions (`system-instruction.js`)

Tests the API-level cognitive boundary by overriding the default RLHF conversational persona with a strict, hypothesis-driven analytical profile.

* **Execution:** `node --env-file=.env system-instruction.js`

### 2. Multimodal Ingestion (`file-analyzer.js`)

Validates the `inlineData` pipeline, successfully reading a local binary file from the Linux filesystem, encoding it to Base64, and passing it to the model for contextual analysis.

* **Execution:** `node --env-file=.env file-analyzer.js`

### 3. Real-Time Streaming (`streaming.js`)

Proves out the persistent HTTP connection via `generateContentStream`, piping raw token chunks directly to `process.stdout` to eliminate TTFT (Time-To-First-Token) latency.

* **Execution:** `node --env-file=.env streaming.js`

### 4. Parallel Function Calling (`function-calling.js`)

Tests the architectural boundary between the probabilistic LLM and deterministic local code. The model successfully requests multiple parallel infrastructure checks, halts generation, waits for local Node execution, and synthesizes the batched results.

* **Execution:** `node --env-file=.env function-calling.js`

---

## Composite Utilities (Agentic Workflows)

These scripts synthesize multiple primitives into functional, real-world CLI tools.

### 1. The Stream Analyzer (`analyzer-cli.js`)

A composite CLI utility that parses command-line arguments, ingests a target local file, applies a strict non-conversational persona, and streams the analysis back to the terminal in real-time.

* **NPM Shortcut:** `npm run analyze -- <file_path> "<prompt>"`
* **Direct Execution:** `node --env-file=.env analyzer-cli.js <file_path> "<prompt>"`

### 2. The Autonomous POI Compiler (`poi-compiler.js`)

The capstone agentic loop. Designed for rigorous OSINT data extraction, this tool ingests unstructured field intelligence, strictly adheres to a predefined JSON schema, and dynamically executes a mock vehicle database lookup to resolve its own intelligence gaps *before* outputting the final compiled profile.

* **Execution:** `node --env-file=.env poi-compiler.js raw-intel.txt`

---

## Architectural Notes

* **Schema Enforcement:** While the API supports `responseSchema` in its `generationConfig`, combining this with function calling triggers a `400 Bad Request` MIME-type conflict. The `poi-compiler.js` resolves this by enforcing the JSON schema exclusively through the `systemInstruction` prompt layer.
* **State Management:** Any script utilizing function calling (Tools) must use `model.startChat()` rather than standard `generateContent()` to maintain the stateful history required for the interruption and data-reinjection loop.
