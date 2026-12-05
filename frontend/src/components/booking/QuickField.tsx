import React from 'react';
import { AlertCircle } from 'lucide-react';

/** Input/select classes for the quick booking form; red border when the field has an error. */
export const inputCls = (error?: string) =>
  `w-full px-4 py-3 rounded-xl bg-[#1c1c1f] border ${
    error ? 'border-red-500/80 focus:ring-red-500' : 'border-white/10 focus:border-[#ff5500]'
  } text-white text-sm placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-[#ff5500] transition-colors`;

interface Props {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  error?: string;
  children: React.ReactNode;
}

/** Label + control + error message for one quick booking field. */
export const QuickField: React.FC<Props> = ({ id, label, icon: Icon, error, children }) => (
  <div>
    <label
      htmlFor={id}
      className="text-xs font-tech font-bold uppercase tracking-wider text-neutral-300 mb-2 flex items-center gap-1.5"
    >
      <Icon className="w-3.5 h-3.5 text-[#ff5500]" />
      {label}
    </label>
    {children}
    {error && (
      <p className="text-xs text-red-400 mt-1 flex items-center gap-1" role="alert">
        <AlertCircle className="w-3 h-3" /> {error}
      </p>
    )}
  </div>
);
