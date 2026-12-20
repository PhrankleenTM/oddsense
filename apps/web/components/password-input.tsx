"use client";

import { cn } from "@/lib/utils";
import { useState } from "react";

export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  required,
  minLength,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
        placeholder={placeholder}
        className="h-11 w-full rounded-sm border border-line bg-bg px-3 pr-11 text-base"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        title={visible ? "Hide password" : "Show password"}
        className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-sm text-muted transition-colors hover:text-text"
      >
        <span aria-hidden className="relative block h-4 w-4 overflow-hidden">
          <span
            className={cn(
              "absolute inset-y-0 left-0 w-1/2 rounded-l-[2px] border-r border-bg bg-current transition-transform duration-300 ease-out",
              visible && "-translate-x-full",
            )}
          />
          <span
            className={cn(
              "absolute inset-y-0 right-0 w-1/2 rounded-r-[2px] border-l border-bg bg-current transition-transform duration-300 ease-out",
              visible && "translate-x-full",
            )}
          />
          <span
            className={cn(
              "absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-accent transition-opacity duration-300",
              visible ? "opacity-100" : "opacity-0",
            )}
          />
        </span>
      </button>
    </div>
  );
}
