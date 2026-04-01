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
    <form onSubmit={handleSubmit} className="w-full max-w-2xl flex flex-col items-center gap-3">
      {/* Search input */}
      <div className="relative w-full">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Search opinions..."
          disabled={isLoading}
          className="w-full pl-10 pr-4 py-3 rounded-full border border-gray-200
                     bg-white text-gray-900 placeholder-gray-400 text-sm shadow-sm
                     focus:outline-none focus:ring-2 focus:ring-violet-400
                     disabled:opacity-60"
        />
      </div>

      {/* Search button */}
      <button
        type="submit"
        disabled={isLoading || !value.trim()}
        className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-violet-600
                   text-white text-sm font-medium shadow-sm hover:bg-violet-700
                   disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Bot className="w-4 h-4" />
        )}
        {isLoading ? "Searching…" : "Search"}
      </button>
    </form>
  );
}