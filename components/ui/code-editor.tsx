"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { AlertCircle } from "lucide-react";
import Prism from "prismjs";
import "prismjs/components/prism-javascript";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  onError?: (error: string | null) => void;
  disabled?: boolean;
  minRows?: number;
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

  const highlighted = Prism.highlight(value || " ", Prism.languages.javascript, "javascript");

  const DANGEROUS_PATTERNS = [
    /\bdocument\b/, /\bwindow\b/, /\bglobalThis\b/, /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/, /\blocalStorage\b/, /\bsessionStorage\b/,
    /\bindexedDB\b/, /\bWorker\b/, /\bimportScripts\b/,
    /\beval\s*\(/, /\bFunction\s*\(/, /\bsetTimeout\b/, /\bsetInterval\b/,
    /\blocation\b/, /\bopen\s*\(/, /\bnavigator\b/,
    /\bdocument\.cookie\b/, /\bnew\s+Function\b/,
    /\brequire\b/, /\bimport\b/,
  ];

  const validate = useCallback((code: string) => {
    // DANGEROUS_PATTERNS is defined outside useCallback and is stable
    for (const pattern of DANGEROUS_PATTERNS) {
      if (pattern.test(code)) {
        const msg = `禁止使用危险 API: ${pattern.source}`;
        setError(msg);
        onError?.(msg);
        return;
      }
    }
    try {
      new Function("obj", code);
      setError(null);
      onError?.(null);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "语法错误";
      setError(msg);
      onError?.(msg);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
              dangerouslySetInnerHTML={{ __html: highlighted }}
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
              style={{ color: "transparent", minHeight: `${lineCount * 24 + 8}px` }}
            />
          </div>
        </div>
        <style>{`
          .token.keyword { color: #7c3aed; }
          .token.string { color: #059669; }
          .token.number { color: #d97706; }
          .token.comment { color: #9ca3af; font-style: italic; }
          .token.boolean { color: #7c3aed; }
          .token.function { color: #2563eb; }
          .token.operator { color: #d97706; }
          .token.punctuation { color: #6b7280; }
          .token.property { color: #0891b2; }
          .token.template-string { color: #059669; }
          .token.interpolation { color: #059669; }
          .token.interpolation-punctuation { color: #6b7280; }
          .dark .token.keyword { color: #a78bfa; }
          .dark .token.string { color: #34d399; }
          .dark .token.number { color: #fbbf24; }
          .dark .token.comment { color: #6b7280; }
          .dark .token.boolean { color: #a78bfa; }
          .dark .token.function { color: #60a5fa; }
          .dark .token.operator { color: #fbbf24; }
          .dark .token.punctuation { color: #9ca3af; }
          .dark .token.property { color: #22d3ee; }
          .dark .token.template-string { color: #34d399; }
          .dark .token.interpolation { color: #34d399; }
          .dark .token.interpolation-punctuation { color: #9ca3af; }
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
