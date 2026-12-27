import React from 'react';

export const BrandMark: React.FC<{ onClick?: () => void; className?: string }> = ({ onClick, className = '' }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 text-left whitespace-nowrap shrink-0 group cursor-pointer ${className}`}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="24" height="24" rx="6" fill="#0F172A" />
        <path d="M7 7.5H13.5C14.8807 7.5 16 8.61929 16 10C16 11.1 15.29 12.04 14.3 12.37C15.56 12.64 16.5 13.76 16.5 15.1C16.5 16.65 15.25 17.9 13.7 17.9H7V7.5Z" fill="#FFFFFF" fillOpacity="0.92" />
        <rect x="9.5" y="9.8" width="3.5" height="1.6" rx="0.8" fill="#4F46E5" />
        <rect x="9.5" y="13.6" width="4.2" height="1.6" rx="0.8" fill="#4F46E5" />
      </svg>
      <span className="font-display font-bold tracking-tight text-slate-900 text-[17px] leading-none">
        BillFlow AI
      </span>
    </button>
  );
};
