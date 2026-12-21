"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, AlertCircle } from "lucide-react";
import { useAppDispatch } from "@/store";
import { sendPhoneOtpUnified } from "@/store/slices/authSlice";

interface PhoneAuthFormProps {
  onBack?: () => void;
  onOtpSent: (phone: string, exists: boolean) => void;
}

export const PhoneAuthForm: React.FC<PhoneAuthFormProps> = ({
  onBack,
  onOtpSent,
}) => {
  const dispatch = useAppDispatch();
  const countryCode = "+977"; // Nepal only
  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanDigits = phoneNumber.replace(/\D/g, "");
  const isReady = cleanDigits.length >= 8 && cleanDigits.length <= 11;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!cleanDigits) {
      setError("Please enter your phone number.");
      return;
    }

    if (cleanDigits.length < 8 || cleanDigits.length > 11) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    const fullPhone = `${countryCode}${cleanDigits}`;

    try {
      setLoading(true);
      const action = await dispatch(sendPhoneOtpUnified({ phone: fullPhone }));

      if (sendPhoneOtpUnified.fulfilled.match(action)) {
        onOtpSent(fullPhone, Boolean(action.payload.exists));
      } else {
        setError(
          (action.payload as string) ||
            "Failed to send verification code. Please check your number."
        );
      }
    } catch (err: any) {
      setError(err.message || "Failed to send SMS verification code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col justify-between h-full text-slate-800">
      <div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors mb-4 w-fit focus:outline-none"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        )}

        {/* Header */}
        <div className="mb-5">
          <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
            Welcome Back
          </h3>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-1">
            Enter your mobile number to receive a 6-digit SMS verification code.
          </p>
        </div>

        {/* Error alert */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2 text-xs text-red-700 animate-fadeIn">
            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
            <span className="leading-snug">{error}</span>
          </div>
        )}

        {/* Phone Number Input (Nepal +977 only) */}
        <div className="flex items-center rounded-md border border-slate-300 focus-within:border-[#2874F0] focus-within:ring-1 focus-within:ring-[#2874F0] bg-white overflow-hidden transition-colors">
          <div className="px-3.5 py-3 text-sm font-semibold text-slate-800 select-none flex items-center gap-1.5 border-r border-slate-200 bg-slate-50/70">
            <span aria-hidden="true">🇳🇵</span>
            <span>+977</span>
          </div>
          <input
            id="auth-phone-input"
            type="tel"
            autoFocus
            inputMode="numeric"
            value={phoneNumber}
            onChange={(e) => {
              setPhoneNumber(e.target.value);
              if (error) setError(null);
            }}
            placeholder="98XXXXXXXX"
            className="w-full px-3.5 py-3 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
          />
        </div>

        {/* Legal Terms */}
        <p className="mt-5 text-[11px] sm:text-xs text-slate-500 leading-relaxed">
          By continuing, you agree to DealDoko&apos;s{" "}
          <Link
            href="/terms"
            target="_blank"
            className="text-[#2874F0] hover:underline font-medium"
          >
            Terms &amp; Conditions
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy"
            target="_blank"
            className="text-[#2874F0] hover:underline font-medium"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      {/* Continue Button */}
      <div className="mt-10 pt-4">
        <button
          type="submit"
          disabled={loading}
          className={`w-full flex items-center justify-center gap-2 px-4 py-3 font-semibold rounded-sm transition-all duration-150 text-sm focus:outline-none ${
            isReady && !loading
              ? "bg-[#FB641B] hover:bg-[#e55a16] text-white shadow-sm cursor-pointer"
              : "bg-[#C2C2C2] hover:bg-[#b5b5b5] text-white cursor-pointer"
          } disabled:opacity-70 disabled:cursor-not-allowed`}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Sending OTP...</span>
            </>
          ) : (
            <span>Continue</span>
          )}
        </button>
      </div>
    </form>
  );
};

export default PhoneAuthForm;
