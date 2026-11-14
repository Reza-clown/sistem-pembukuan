import React from 'react';

export default function InputField({
  label,
  required = false,
  darkMode = false,
  rightIcon = null,
  as = 'input',
  className = '',
  ...props
}) {
  const baseStyle = `w-full px-4 py-3 rounded-xl border text-sm outline-none transition-all ${
    rightIcon ? 'pr-11' : ''
  } ${
    darkMode
      ? 'bg-slate-800/90 border-slate-700 text-white placeholder-slate-400 focus:border-[#D9531E]'
      : 'bg-slate-50/70 border-slate-200 text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#D9531E] focus:ring-2 focus:ring-orange-500/15'
  } ${className}`;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={props.id}
          className={`block text-xs font-semibold mb-1.5 ${
            darkMode ? 'text-slate-300' : 'text-slate-700'
          }`}
        >
          {label} {required && <span className="text-[#D9531E]">*</span>}
        </label>
      )}

      <div className="relative">
        {as === 'textarea' ? (
          <textarea className={`${baseStyle} resize-none`} {...props} />
        ) : (
          <input className={baseStyle} {...props} />
        )}

        {rightIcon && (
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center">
            {rightIcon}
          </div>
        )}
      </div>
    </div>
  );
}