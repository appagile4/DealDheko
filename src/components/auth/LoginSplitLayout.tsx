"use client";

import React from "react";

interface LoginSplitLayoutProps {
  children: React.ReactNode;
}

export const LoginSplitLayout: React.FC<LoginSplitLayoutProps> = ({
  children,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-5 min-h-[480px] bg-white">
      {/* Left Blue Panel (Flipkart-style) */}
      <div className="md:col-span-2 bg-[#2874F0] text-white px-7 py-8 sm:px-8 sm:py-10 flex flex-col justify-between relative overflow-hidden">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-blue-100/90 mb-2">
            DealDoko.com
          </span>
          <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight leading-snug">
            Login
          </h2>
          <p className="text-sm sm:text-[15px] text-blue-100/95 mt-3 leading-relaxed font-normal">
            Sign in to post ads, chat with buyers &amp; sellers, and manage your saved deals across Nepal.
          </p>
        </div>

        {/* Bottom Vector Illustration (hidden on very small mobile screens) */}
        <div className="hidden md:flex justify-center items-end pt-8">
          <svg
            viewBox="0 0 240 150"
            className="w-52 h-auto select-none"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Soft dark blue backdrop circle */}
            <circle cx="120" cy="92" r="56" fill="#1D5FD4" opacity="0.65" />

            {/* Sun & Cloud */}
            <circle cx="162" cy="30" r="11" fill="#FFD500" />
            <path
              d="M178 39c0-5-4-9-9-9-1 0-2 .2-3 .6A11 11 0 0 0 146 34c0 .4 0 .8.1 1.2A7 7 0 0 0 148 49h23a7 7 0 0 0 7-10Z"
              fill="#1549A8"
              opacity="0.85"
            />

            {/* Small dark package on left */}
            <rect x="46" y="76" width="22" height="28" rx="2" fill="#1E293B" />
            <path d="M57 81v8m-3-5 3-3 3 3" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

            {/* Red shopping bag */}
            <rect x="38" y="94" width="32" height="32" rx="2" fill="#FF3D47" />
            <path d="M47 94a7 7 0 0 1 14 0" stroke="#CBD5E1" strokeWidth="2.5" />
            <path
              d="M49 113c-1.5-1.5-2.5-2.8-2.5-4.1a2.4 2.4 0 0 1 4.3-1.4l.2.3.2-.3a2.4 2.4 0 0 1 4.3 1.4c0 1.3-1 2.6-2.5 4.1l-2 1.8-2-1.8Z"
              fill="#FFFFFF"
            />

            {/* Laptop */}
            <rect x="74" y="66" width="92" height="58" rx="4" fill="#334155" />
            <rect x="79" y="71" width="82" height="48" rx="2" fill="#E2E8F0" />
            {/* User avatar inside laptop */}
            <circle cx="120" cy="88" r="8" fill="#CBD5E1" />
            <path
              d="M107 109c0-6.5 5.8-11 13-11s13 4.5 13 11"
              fill="#CBD5E1"
            />
            {/* Laptop base */}
            <path d="M62 124h116l-6 5H68l-6-5Z" fill="#FFFFFF" />
            <rect x="108" y="124" width="24" height="2" rx="1" fill="#CBD5E1" />

            {/* Yellow shopping bag on right */}
            <rect x="168" y="90" width="34" height="36" rx="2" fill="#FFE500" />
            <path d="M178 90a7 7 0 0 1 14 0" stroke="#2874F0" strokeWidth="2.5" />
            <circle cx="185" cy="108" r="5" fill="#2874F0" opacity="0.2" />

            {/* Ground line */}
            <rect x="28" y="129" width="184" height="3" rx="1.5" fill="#1549A8" />
          </svg>
        </div>
      </div>

      {/* Right White Panel */}
      <div className="md:col-span-3 px-6 py-8 sm:px-9 sm:py-10 flex flex-col justify-between bg-white">
        {children}
      </div>
    </div>
  );
};

export default LoginSplitLayout;
