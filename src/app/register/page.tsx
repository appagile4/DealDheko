"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useAppSelector } from "@/store";
import { LoginSplitLayout, PhoneAuthForm } from "@/components/auth";

export default function RegisterPage() {
  const router = useRouter();
  const { openAuthModal } = useMarketplace();
  const { isAuthenticated } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (isAuthenticated) {
      router.push("/profile");
      return;
    }
    openAuthModal();
  }, [isAuthenticated, openAuthModal, router]);

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center py-10 px-4">
      <div className="w-full max-w-[760px] rounded-lg overflow-hidden shadow-xl border border-slate-200 bg-white">
        <LoginSplitLayout>
          <PhoneAuthForm onOtpSent={() => openAuthModal()} />
        </LoginSplitLayout>
      </div>
    </div>
  );
}
