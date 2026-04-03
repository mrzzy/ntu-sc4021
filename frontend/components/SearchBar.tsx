"use client";

import { useState, type FormEvent } from "react";
import { Search, Bot, Loader2 } from "lucide-react";

interface SearchBarProps {
  onSearch: (query: string) => void;
  isLoading: boolean;
}

export default function SearchBar({ onSearch, isLoading }: SearchBarProps) {
  const [value, setValue] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed) onSearch(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl">
      <div className="relative w-full">
        {/* Search icon on the left */}
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />

        {/* Input */}
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Search opinions..."
          disabled={isLoading}
          className="w-full pl-10 pr-36 py-3 rounded-full border border-gray-200
                     bg-white text-gray-900 placeholder-gray-400 text-sm shadow-sm
                     focus:outline-none focus:ring-2 focus:ring-violet-400
                     disabled:opacity-60"
        />

        {/* Search button */}
        <button
          type="submit"
          disabled={isLoading || !value.trim()}
          className="absolute right-1.5 top-1/2 -translate-y-1/2
                     flex items-center gap-1.5 px-4 py-1.5 rounded-full
                     bg-violet-600 text-white text-sm font-medium
                     hover:bg-violet-700 disabled:opacity-50
                     disabled:cursor-not-allowed transition-colors"
        >
          {isLoading
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <Bot className="w-3.5 h-3.5" />
          }
          {isLoading ? "Searching…" : "Search"}
        </button>
      </div>
    </form>
  );
}