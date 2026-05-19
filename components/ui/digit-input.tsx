"use client";

import { useRef, type KeyboardEvent } from "react";

interface DigitInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * 6位数字密码分格输入框
 * 每位一个输入框，输入后自动跳到下一格
 */
export function DigitInput({ length = 6, value, onChange, disabled }: DigitInputProps) {
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(length, "").slice(0, length).split("");

  const handleChange = (idx: number, char: string) => {
    if (!/^\d?$/.test(char)) return; // 只允许数字
    const newDigits = [...digits];
    newDigits[idx] = char;
    const newVal = newDigits.join("").replace(/\s/g, "");
    onChange(newVal);
    // 跳到下一格
    if (char && idx < length - 1) {
      inputsRef.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      inputsRef.current[idx - 1]?.focus();
    }
    if (e.key === "ArrowLeft" && idx > 0) {
      inputsRef.current[idx - 1]?.focus();
    }
    if (e.key === "ArrowRight" && idx < length - 1) {
      inputsRef.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    onChange(text);
    const focusIdx = Math.min(text.length, length - 1);
    inputsRef.current[focusIdx]?.focus();
  };

  return (
    <div className="flex gap-2" onPaste={handlePaste}>
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={el => { inputsRef.current[i] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={digits[i] || ""}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKeyDown(i, e)}
          disabled={disabled}
          className={`h-12 w-10 rounded-md border text-center text-lg font-mono font-bold focus:outline-none focus:ring-2 focus:ring-zinc-400 ${
            digits[i]
              ? "border-zinc-400 bg-white dark:border-zinc-500 dark:bg-zinc-800 dark:text-zinc-100"
              : "border-zinc-300 bg-white dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
          } ${disabled ? "opacity-50" : ""}`}
        />
      ))}
    </div>
  );
}
