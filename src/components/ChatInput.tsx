'use client';

import { useState, useRef, useEffect } from 'react';
import { AGENTS } from '@/lib/agents';

interface ChatInputProps {
  placeholder: string;
  dmTarget?: string | null;
  onSend: (text: string) => void;
  onClearDm: () => void;
  disabled?: boolean;
}

export default function ChatInput({ placeholder, dmTarget, onSend, onClearDm, disabled }: ChatInputProps) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [dmTarget, placeholder]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
  };

  const dmAgent = dmTarget ? AGENTS[dmTarget] : null;

  return (
    <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-[480px] z-10">
      {/* DM context bar */}
      {dmAgent && (
        <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1.5 pl-1">
          <span>Replying to</span>
          <span className="font-semibold" style={{ color: dmAgent.color }}>{dmAgent.name}</span>
          <span className="cursor-pointer text-sm text-gray-400 hover:text-gray-700" onClick={onClearDm}>&times;</span>
        </div>
      )}

      <div className="flex gap-2 items-center">
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder={placeholder}
          disabled={disabled}
          className="
            flex-1 bg-white border-[1.5px] border-gray-200 rounded-3xl
            px-5 py-2.5 text-[13px] text-gray-800 outline-none
            shadow-sm transition-all
            focus:border-blue-400 focus:shadow-md
            placeholder:text-gray-400
            disabled:opacity-50
          "
        />
        <button
          onClick={handleSend}
          disabled={disabled || !text.trim()}
          className="
            w-11 h-11 rounded-full bg-blue-500 text-white text-lg
            flex items-center justify-center
            shadow-md shadow-blue-200 transition-all
            hover:bg-blue-600 hover:scale-105
            disabled:opacity-40 disabled:hover:scale-100
          "
        >
          &#10148;
        </button>
      </div>
    </div>
  );
}
