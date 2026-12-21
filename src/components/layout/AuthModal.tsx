"use client";

import React, { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  clearAuthError,
  clearAuthSuccess,
} from "@/store/slices/authSlice";
import {
  AuthBottomSheet,
  LoginSplitLayout,
  PhoneAuthForm,
  PhoneOTPVerification,
} from "@/components/auth";
import { CheckCircle2 } from "lucide-react";

export type AuthModalView = "phone-input" | "phone-otp" | "success";

export function AuthModal({ required = false }: { required?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthModalOpen, closeAuthModal } = useMarketplace();
  const dispatch = useAppDispatch();
  const { user, successMessage } = useAppSelector((state) => state.auth);

  const [view, setView] = useState<AuthModalView>("phone-input");
  const [targetPhone, setTargetPhone] = useState("");
  const isOpen = required || isAuthModalOpen;

  // Close handler: redirects to home if currently on /login or /register page
  const handleClose = () => {
    closeAuthModal();
    if (pathname === "/login" || pathname === "/register") {
      router.push("/");
    }
  };

  // Reset to initial phone-input view when modal closes or is reopened
  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => {
        setView("phone-input");
        setTargetPhone("");
        dispatch(clearAuthError());
        dispatch(clearAuthSuccess());
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, dispatch]);

  const handleAuthSuccess = () => {
    setView("success");
    const timer = setTimeout(() => {
      // Stay on the page the user was trying to reach
      closeAuthModal();
    }, 1000);
    return () => clearTimeout(timer);
  };

  return (
    <AuthBottomSheet
      isOpen={isOpen}
      dismissible={!required}
      onClose={handleClose}
      maxWidthClass="sm:max-w-[760px]"
      noPadding
    >
      <LoginSplitLayout>
        {/* View 1: Phone Number Input (Nepal +977 only) */}
        {view === "phone-input" && (
          <PhoneAuthForm
            onOtpSent={(phone) => {
              setTargetPhone(phone);
              setView("phone-otp");
            }}
          />
        )}

        {/* View 2: Phone OTP Verification (Passwordless) */}
        {view === "phone-otp" && (
          <PhoneOTPVerification
            phone={targetPhone}
            onBack={() => setView("phone-input")}
            onSuccess={handleAuthSuccess}
          />
        )}

        {/* View 3: Success State */}
        {view === "success" && (
          <div className="flex flex-col items-center justify-center text-center py-8 my-auto">
            <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mb-4 border border-emerald-200">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 animate-bounce" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">
              Welcome to DealDoko!
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-xs">
              {successMessage ||
                (user?.name ? `Logged in as ${user.name}` : "You are now logged in.")}
            </p>
          </div>
        )}
      </LoginSplitLayout>
    </AuthBottomSheet>
  );
}

export default AuthModal;
