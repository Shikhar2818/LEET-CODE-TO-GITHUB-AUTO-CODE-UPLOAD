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
  const text = document.body.innerText;
  const isoMatch = text.match(
    /\b(20\d{2}-\d{2}-\d{2}T[\d:.]+Z?)\b/,
  );
  if (isoMatch) return isoMatch[1];

  const dateMatch = text.match(
    /Submitted[^\n]*?(\w{3}\s+\d{1,2},?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4})/i,
  );
  if (dateMatch) return dateMatch[1];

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
  const langEl = document.querySelector('[class*="lang"], [data-lang]');
  if (langEl?.textContent) return langEl.textContent.trim();

  const codeBlocks = document.querySelectorAll("code");
  for (const block of Array.from(codeBlocks)) {
    const cls = block.className;
    const langMatch = cls.match(/language-(\w+)/);
    if (langMatch) return capitalizeLanguage(langMatch[1]);
  }
  return "Python";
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
  const codeEl =
    document.querySelector(".view-lines") ??
    document.querySelector('[class*="CodeMirror"]') ??
    document.querySelector("pre code") ??
    document.querySelector("code");

  if (codeEl) {
    return codeEl.textContent?.trim() ?? "";
  }

  const scripts = document.querySelectorAll("script");
  for (const script of Array.from(scripts)) {
    const content = script.textContent ?? "";
    if (content.includes("class Solution") || content.includes("def ")) {
      return content.trim();
    }
  }
  return "";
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
