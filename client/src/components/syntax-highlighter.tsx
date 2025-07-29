import { useMemo } from "react";

interface SyntaxHighlighterProps {
  text: string;
  type: 'input' | 'output';
  className?: string;
}

export function SyntaxHighlighter({ text, type, className = "" }: SyntaxHighlighterProps) {
  const highlightedText = useMemo(() => {
    if (!text) return "";

    let highlighted = text;

    if (type === 'input') {
      // Highlight sensitive patterns in input text
      highlighted = highlighted
        // Environment variables (key=value)
        .replace(/^([A-Z_]+)(\s*=\s*)([^'\s"][^\s]*|"[^"]*"|'[^']*')$/gm, 
          '<span class="text-blue-600 dark:text-blue-400 font-medium">$1</span><span class="text-gray-500 dark:text-gray-400">$2</span><span class="text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-1 rounded">$3</span>')
        // IP addresses
        .replace(/\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/g, 
          '<span class="text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20 px-1 rounded font-mono">$1</span>')
        // Email addresses
        .replace(/\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g, 
          '<span class="text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-1 rounded">$1</span>')
        // JSON keys
        .replace(/"([^"]+)"\s*:\s*"([^"]*)"/g, 
          '"<span class="text-blue-600 dark:text-blue-400 font-medium">$1</span>": "<span class="text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-1 rounded">$2</span>"')
        // Server names and hostnames
        .replace(/\b([a-zA-Z0-9-]+(?:ser|server|host)[a-zA-Z0-9-]*|(?:prod|staging|dev|test)[_-]?(?:db|app|web|api)[_-]?[0-9]*)\b/gi, 
          '<span class="text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 px-1 rounded">$1</span>')
        // Comments
        .replace(/^(\s*#.*$)/gm, 
          '<span class="text-gray-500 dark:text-gray-400 italic">$1</span>');
    } else {
      // Highlight replacements in output text
      highlighted = highlighted
        // Redacted items
        .replace(/(\*\*\*REDACTED\*\*\*)/g, 
          '<span class="text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/30 px-2 py-0.5 rounded font-bold">$1</span>')
        // User replacements
        .replace(/\b(user\d+)\b/g, 
          '<span class="text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/30 px-1.5 py-0.5 rounded font-medium">$1</span>')
        // Server replacements
        .replace(/\b(server\d+)\b/g, 
          '<span class="text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-900/30 px-1.5 py-0.5 rounded font-medium">$1</span>')
        // IP replacements
        .replace(/\b(ip_\d+)\b/g, 
          '<span class="text-purple-600 dark:text-purple-400 bg-purple-100 dark:bg-purple-900/30 px-1.5 py-0.5 rounded font-medium">$1</span>')
        // Environment variable keys (preserved)
        .replace(/^([A-Z_]+)(\s*=\s*)/gm, 
          '<span class="text-slate-700 dark:text-slate-300 font-medium">$1</span><span class="text-gray-500 dark:text-gray-400">$2</span>')
        // JSON keys (preserved)
        .replace(/"([^"]+)"\s*:\s*/g, 
          '"<span class="text-slate-700 dark:text-slate-300 font-medium">$1</span>": ')
        // Comments
        .replace(/^(\s*#.*$)/gm, 
          '<span class="text-gray-500 dark:text-gray-400 italic">$1</span>');
    }

    return highlighted;
  }, [text, type]);

  return (
    <div 
      className={`font-mono text-sm leading-relaxed whitespace-pre-wrap ${className}`}
      dangerouslySetInnerHTML={{ __html: highlightedText }}
    />
  );
}