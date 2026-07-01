import type { Submission } from "@leetsync/shared";
import type { ExtensionMessage } from "../shared/messages";

const ACCEPTED_PATTERNS = [
  /accepted/i,
  /success/i,
];

export class SubmissionDetector {
  private observer: MutationObserver | null = null;
  private onAccepted: (() => void) | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private lastDetectedAt = 0;

  start(onAccepted: () => void): void {
    this.onAccepted = onAccepted;
    this.observer = new MutationObserver(() => this.checkForAccepted());
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    this.checkForAccepted();
  }

  stop(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
  }

  private checkForAccepted(): void {
    if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) {
      this.stop();
      return;
    }
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      const now = Date.now();
      if (now - this.lastDetectedAt < 3000) return;

      const text = document.body.innerText;
      const hasAccepted = ACCEPTED_PATTERNS.some((p) => p.test(text));
      const submissionElements = document.querySelectorAll(
        '[data-e2e-locator="submission-result"], [class*="accepted"], [class*="Accepted"]',
      );

      if (hasAccepted && submissionElements.length > 0) {
        this.lastDetectedAt = now;
        this.onAccepted?.();
      }
    }, 300);
  }
}

export function extractSubmission(): Submission | null {
  try {
    const url = window.location.href;
    const problemMatch = url.match(/\/problems\/([^/]+)/);
    if (!problemMatch) return null;

    const slug = problemMatch[1];
    const titleEl =
      document.querySelector('[data-cy="question-title"]') ??
      document.querySelector(".text-title-large") ??
      document.querySelector("h1");
    const title = titleEl?.textContent?.trim() ?? slug.replace(/-/g, " ");

    const difficultyEl =
      document.querySelector('[diff]') ??
      document.querySelector('[class*="difficulty"]');
    const difficultyText = difficultyEl?.textContent?.trim() ?? "Medium";
    const difficulty = normalizeDifficulty(difficultyText);

    const problemNumber = extractProblemNumber();
    const language = extractLanguage();
    const { runtime, memory } = extractStats();
    const sourceCode = extractSourceCode();
    const tags = extractTags();

    if (!sourceCode) return null;

    return {
      problemNumber,
      title,
      difficulty,
      language,
      runtime,
      memory,
      submissionTime: extractSubmissionTime(),
      url: `https://leetcode.com/problems/${slug}/`,
      sourceCode,
      tags,
    };
  } catch {
    return null;
  }
}

function extractSubmissionTime(): string {
  return new Date().toISOString();
}

function normalizeDifficulty(text: string): "Easy" | "Medium" | "Hard" {
  const lower = text.toLowerCase();
  if (lower.includes("easy")) return "Easy";
  if (lower.includes("hard")) return "Hard";
  return "Medium";
}

function extractProblemNumber(): number {
  const meta = document.querySelector('[class*="question-title"]');
  const text = meta?.textContent ?? document.title;
  const match = text.match(/(\d+)\./);
  return match ? parseInt(match[1], 10) : 0;
}

function extractLanguage(): string {
  const selectors = [
    '[data-cy="lang-select"]',
    '[class*="LanguageTag"]',
    '[class*="language-tag"]',
    'button[aria-label*="Language"]',
  ];

  for (const selector of selectors) {
    const el = document.querySelector(selector);
    const text = el?.textContent?.trim();
    if (text) return normalizeLanguage(text);
  }

  const langEl = document.querySelector("[data-lang]");
  if (langEl?.textContent) return normalizeLanguage(langEl.textContent.trim());

  const codeBlocks = document.querySelectorAll("code");
  for (const block of Array.from(codeBlocks)) {
    const cls = block.className;
    const langMatch = cls.match(/language-(\w+)/);
    if (langMatch) return capitalizeLanguage(langMatch[1]);
  }
  return "Python";
}

function normalizeLanguage(raw: string): string {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return "Python";
  const lower = cleaned.toLowerCase();
  if (lower.includes("python")) return "Python";
  if (lower.includes("java") && !lower.includes("javascript")) return "Java";
  if (lower.includes("javascript")) return "JavaScript";
  if (lower.includes("typescript")) return "TypeScript";
  if (lower.includes("c++") || lower === "cpp") return "C++";
  if (lower.includes("golang") || lower === "go") return "Go";
  return cleaned.slice(0, 64);
}

function capitalizeLanguage(lang: string): string {
  const map: Record<string, string> = {
    python: "Python",
    python3: "Python",
    cpp: "C++",
    java: "Java",
    javascript: "JavaScript",
    typescript: "TypeScript",
    golang: "Go",
    rust: "Rust",
    csharp: "C#",
    kotlin: "Kotlin",
    swift: "Swift",
  };
  return map[lang.toLowerCase()] ?? lang;
}

function extractStats(): { runtime: string; memory: string } {
  const text = document.body.innerText;
  const runtimeMatch = text.match(/Runtime:\s*([^\n]+)/i);
  const memoryMatch = text.match(/Memory:\s*([^\n]+)/i);
  return {
    runtime: runtimeMatch?.[1]?.trim() ?? "N/A",
    memory: memoryMatch?.[1]?.trim() ?? "N/A",
  };
}

function extractSourceCode(): string {
  const candidates: string[] = [];

  const fromMonacoApi = extractFromMonacoApi();
  if (fromMonacoApi) candidates.push(fromMonacoApi);

  const fromMonacoLines = extractFromMonacoViewLines();
  if (fromMonacoLines) candidates.push(fromMonacoLines);

  const fromCodeMirror = extractFromCodeMirror();
  if (fromCodeMirror) candidates.push(fromCodeMirror);

  const preCode = document.querySelector("pre code");
  if (preCode?.textContent) {
    candidates.push(normalizeExtractedCode(preCode.textContent));
  }

  if (candidates.length > 0) {
    return candidates.sort((a, b) => b.length - a.length)[0];
  }

  const codeEl = document.querySelector("code");
  if (codeEl?.textContent) {
    return normalizeExtractedCode(codeEl.textContent);
  }

  const scripts = document.querySelectorAll("script");
  for (const script of Array.from(scripts)) {
    const content = script.textContent ?? "";
    if (content.includes("class Solution") || content.includes("def ")) {
      return normalizeExtractedCode(content);
    }
  }
  return "";
}

function extractFromMonacoApi(): string | null {
  try {
    const monaco = (window as Window & { monaco?: { editor?: { getEditors?: () => Array<{ getValue: () => string }> } } }).monaco;
    const editors = monaco?.editor?.getEditors?.();
    if (!editors?.length) return null;

    let best = "";
    for (const editor of editors) {
      const value = editor.getValue()?.trim();
      if (value && value.length > best.length) {
        best = normalizeExtractedCode(value);
      }
    }
    return best || null;
  } catch {
    return null;
  }
}

function extractFromMonacoViewLines(): string | null {
  const editors = document.querySelectorAll(".monaco-editor");
  let best = "";

  for (const editor of Array.from(editors)) {
    const lineElements = editor.querySelectorAll(".view-lines .view-line");
    if (lineElements.length === 0) continue;

    const lines = Array.from(lineElements).map((line) => extractMonacoLineText(line as HTMLElement));
    const code = normalizeExtractedCode(lines.join("\n"));
    if (code.length > best.length) best = code;
  }

  if (best) return best;

  const fallbackLines = document.querySelectorAll(".view-lines .view-line");
  if (fallbackLines.length === 0) return null;

  const lines = Array.from(fallbackLines).map((line) => extractMonacoLineText(line as HTMLElement));
  const code = normalizeExtractedCode(lines.join("\n"));
  return code || null;
}

function extractMonacoLineText(lineEl: HTMLElement): string {
  // Monaco renders each token in nested spans; textContent per line keeps indentation.
  return (lineEl.textContent ?? "").replace(/\u00a0/g, " ").replace(/\u200b/g, "");
}

function extractFromCodeMirror(): string | null {
  const codeMirrorEl = document.querySelector(".CodeMirror") as HTMLElement & {
    CodeMirror?: { getValue: () => string };
  };
  const value = codeMirrorEl?.CodeMirror?.getValue()?.trim();
  return value ? normalizeExtractedCode(value) : null;
}

function normalizeExtractedCode(raw: string): string {
  return raw.replace(/\r\n/g, "\n").replace(/\u00a0/g, " ").replace(/\u200b/g, "").trimEnd();
}

function extractTags(): string[] {
  const tagEls = document.querySelectorAll('[class*="topic-tag"], a[href*="/tag/"]');
  return Array.from(tagEls)
    .map((el) => el.textContent?.trim())
    .filter((t): t is string => Boolean(t))
    .slice(0, 10);
}

export function sendToBackground(message: ExtensionMessage): void {
  try {
    if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) {
      console.warn("[LeetSync] Extension context is invalidated. Please refresh the page.");
      return;
    }
    chrome.runtime.sendMessage(message).catch((err) => {
      if (err && err.message && err.message.includes("Extension context invalidated")) {
        console.warn("[LeetSync] Extension context is invalidated. Please refresh the page.");
      } else {
        console.error("[LeetSync] Error sending message to background:", err);
      }
    });
  } catch (err: any) {
    if (err && err.message && err.message.includes("Extension context invalidated")) {
      console.warn("[LeetSync] Extension context is invalidated. Please refresh the page.");
    } else {
      console.error("[LeetSync] Failed to send message to background:", err);
    }
  }
}
