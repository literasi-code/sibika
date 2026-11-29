export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="10" fill="#14284d" />
      <path d="M11 26c3 3 15 3 18-2s-4-7-9-8-9-3-6-7 13-3 15 0" fill="none" stroke="#7dd3fc" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="29" cy="27.5" r="3" fill="#10b981" />
    </svg>
  );
}
