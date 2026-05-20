"use client";

import { useState, useRef, type KeyboardEvent } from "react";
import { Lock } from "lucide-react";

interface Props {
  shortCode: string;
  passwordType: string;
}

export function PasswordGate({ shortCode, passwordType }: Props) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const domain = typeof window !== "undefined" ? window.location.hostname : "";
  const isNumeric = passwordType === "RANDOM_NUMERIC";
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [textPwd, setTextPwd] = useState("");
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  const handleDigitChange = (idx: number, char: string) => {
    if (!/^\d?$/.test(char)) return;
    const next = [...digits];
    next[idx] = char;
    setDigits(next);
    if (char && idx < 5) inputsRef.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0)
      inputsRef.current[idx - 1]?.focus();
    if (e.key === "ArrowLeft" && idx > 0) inputsRef.current[idx - 1]?.focus();
    if (e.key === "ArrowRight" && idx < 5) inputsRef.current[idx + 1]?.focus();
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (!isNumeric) return;
    e.preventDefault();
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    setDigits(text.split(""));
    const focusIdx = Math.min(text.length, 5);
    inputsRef.current[focusIdx]?.focus();
  };

  const verify = async () => {
    setError("");
    const pwd = isNumeric ? digits.join("") : textPwd;
    if (isNumeric && pwd.length !== 6) { setError("请输入完整的 6 位数字密码"); return; }
    if (!isNumeric && !pwd) { setError("请输入密码"); return; }

    setLoading(true);
    try {
      const r = await fetch(`/api/urls/${shortCode}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: pwd, domain }),
      });
      const d = await r.json();
      if (d.ok) {
        window.location.href = d.data.originalUrl;
      } else {
        setError(d.error || "密码错误");
      }
    } catch {
      setError("验证失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md p-8">
      <div className="text-center mb-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
          <Lock size={24} className="text-zinc-700 dark:text-zinc-300" />
        </div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          晴雨短网址 - 链接已加密
        </h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          {isNumeric ? "请输入 6 位数字密码以继续" : "请输入访问密码以继续"}
        </p>
      </div>

      <div className="space-y-5">
        {isNumeric ? (
          <div className="flex justify-center gap-2" onPaste={handlePaste}>
            {Array.from({ length: 6 }).map((_, i) => (
              <input
                key={i}
                ref={(el) => { inputsRef.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digits[i]}
                onChange={(e) => handleDigitChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                className={`h-14 w-11 rounded-lg border-2 text-center text-xl font-mono font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-400 ${
                  digits[i]
                    ? "border-zinc-400 bg-white dark:border-zinc-500 dark:bg-zinc-800 dark:text-zinc-100"
                    : "border-zinc-300 bg-white dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
                }`}
              />
            ))}
          </div>
        ) : (
          <input
            type="password"
            value={textPwd}
            onChange={(e) => setTextPwd(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && verify()}
            placeholder="请输入访问密码"
            className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
            autoFocus
          />
        )}

        {error && (
          <p className="text-center text-sm text-red-500">{error}</p>
        )}

        <button
          onClick={verify}
          disabled={loading}
          className="w-full rounded-xl bg-zinc-900 py-3 text-base font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {loading ? "验证中..." : "验证密码"}
        </button>
      </div>
    </div>
  );
}
