"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { AlertCircle } from "lucide-react";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  onError?: (error: string | null) => void;
  disabled?: boolean;
  minRows?: number;
}

const JS_KEYWORDS = new Set([
  "return", "var", "let", "const", "if", "else", "for", "while", "do", "switch",
  "case", "break", "continue", "function", "true", "false", "null", "undefined",
  "new", "typeof", "instanceof", "try", "catch", "finally", "throw", "in", "of",
  "class", "extends", "import", "export", "default", "from", "async", "await",
  "this", "delete", "void", "yield",
]);

function highlightJs(code: string): string {
  const lines = code.split("\n");
  return lines.map(line => {
    let html = "";
    let i = 0;
    while (i < line.length) {
      if (line[i] === "/" && line[i + 1] === "/") {
        html += `<span class="code-comment">${escapeHtml(line.slice(i))}</span>`;
        break;
      }
      if (line[i] === "'" || line[i] === '"' || line[i] === "`") {
        const quote = line[i];
        let j = i + 1;
        while (j < line.length) {
          if (line[j] === "\\") j += 2;
          else if (line[j] === quote) { j++; break; }
          else j++;
        }
        html += `<span class="code-string">${escapeHtml(line.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      if (/\d/.test(line[i]) && (i === 0 || /[\s,=(\+\-*/%!<>&|^~?:;{]/.test(line[i - 1]))) {
        let j = i;
        while (j < line.length && /[\d.eExXoObB]/.test(line[j])) j++;
        if (j > i) {
          html += `<span class="code-number">${escapeHtml(line.slice(i, j))}</span>`;
          i = j;
          continue;
        }
      }
      if (/[a-zA-Z_$]/.test(line[i])) {
        let j = i;
        while (j < line.length && /[a-zA-Z0-9_$]/.test(line[j])) j++;
        const word = line.slice(i, j);
        if (JS_KEYWORDS.has(word)) {
          html += `<span class="code-keyword">${word}</span>`;
        } else if (word === "obj") {
          html += `<span class="code-obj">${word}</span>`;
        } else {
          html += escapeHtml(word);
        }
        i = j;
        continue;
      }
      html += escapeHtml(line[i]);
      i++;
    }
    return html;
  }).join("\n");
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function CodeEditor({ value, onChange, onError, disabled, minRows = 10 }: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const lineNumRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [visibleLines, setVisibleLines] = useState(minRows);

  const lines = value.split("\n");
  const lineCount = Math.max(lines.length, minRows);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const observer = new ResizeObserver(() => {
      const lineHeight = 24;
      const h = ta.clientHeight;
      const estimated = Math.ceil(h / lineHeight);
      setVisibleLines(Math.max(estimated, lineCount));
    });
    observer.observe(ta);
    return () => observer.disconnect();
  }, [lineCount]);

  const validate = useCallback((code: string) => {
    try {
      new Function("obj", code);
      setError(null);
      onError?.(null);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "语法错误";
      setError(msg);
      onError?.(msg);
    }
  }, [onError]);

  const handleChange = (val: string) => {
    onChange(val);
    validate(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const ta = textareaRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const newVal = value.slice(0, start) + "  " + value.slice(end);
      onChange(newVal);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 2;
      });
    }
  };

  const handleScroll = () => {
    if (textareaRef.current && preRef.current) {
      preRef.current.scrollTop = textareaRef.current.scrollTop;
      preRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
    if (textareaRef.current && lineNumRef.current) {
      lineNumRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="overflow-hidden rounded-md border border-zinc-300 dark:border-zinc-600">
        <div className="grid grid-cols-[auto_1fr]">
          <div
            ref={lineNumRef}
            className="overflow-hidden border-r border-zinc-300 bg-zinc-50 px-2 text-right font-mono text-xs leading-6 text-zinc-400 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-500"
            style={{ minWidth: "2.5rem", paddingTop: "4px", paddingBottom: "4px" }}
            aria-hidden="true"
          >
            {Array.from({ length: Math.max(visibleLines, lineCount) }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
          <div className="relative">
            <pre
              ref={preRef}
              className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre-wrap break-all bg-white px-3 py-1 font-mono text-sm leading-6 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: highlightJs(value) || " " }}
            />
            <textarea
              ref={textareaRef}
              value={value}
              onChange={e => handleChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onScroll={handleScroll}
              className="relative block w-full resize-y border-0 bg-transparent px-3 py-1 font-mono text-sm leading-6 text-transparent caret-zinc-900 outline-none focus:ring-0 dark:caret-zinc-100"
              spellCheck={false}
              disabled={disabled}
              rows={lineCount}
              style={{ color: "transparent" }}
            />
          </div>
        </div>
        <style>{`
          .code-keyword { color: #7c3aed; }
          .code-string { color: #059669; }
          .code-number { color: #d97706; }
          .code-comment { color: #9ca3af; font-style: italic; }
          .code-obj { color: #2563eb; font-weight: 600; }
          .dark .code-keyword { color: #a78bfa; }
          .dark .code-string { color: #34d399; }
          .dark .code-number { color: #fbbf24; }
          .dark .code-comment { color: #6b7280; }
          .dark .code-obj { color: #60a5fa; }
        `}</style>
      </div>
      {error && (
        <p className="flex items-center gap-1 text-xs text-red-500">
          <AlertCircle size={12} />{error}
        </p>
      )}
    </div>
  );
}
