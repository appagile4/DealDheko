import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { THEME } from "../../constants/theme";
import { authApi } from "../../services/api";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import {
  clearAuthError,
  setAuthModalVisible,
  verifyPhoneOtpThunk,
} from "../../store/slices/authSlice";

type AuthMode = "phone" | "phone_otp" | "success";

const COUNTRY_CODE = "+977";

export const AuthModal: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const visible = useAppSelector((state) => state.auth.authModalVisible);
  const authError = useAppSelector((state) => state.auth.error);
  const user = useAppSelector((state) => state.auth.user);

  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const closedBottomInset = Math.max(insets.bottom, Platform.OS === "ios" ? 24 : 16);
  const iosKeyboardOffset = -(insets.bottom > 0 ? insets.bottom + 18 : 28);

  const [mode, setMode] = useState<AuthMode>("phone");
  const [loading, setLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [inputFocused, setInputFocused] = useState(false);

  const [phoneNumber, setPhoneNumber] = useState("");
  const [targetPhone, setTargetPhone] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>([
    "",
    "",
    "",
    "",
    "",
    "",
  ]);
  const [phoneCountdown, setPhoneCountdown] = useState(0);

  const otpInputRefs = useRef<
    Array<React.ComponentRef<typeof TextInput> | null>
  >([]);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cleanDigits = phoneNumber.replace(/\D/g, "");
  const isPhoneReady = cleanDigits.length >= 8 && cleanDigits.length <= 11;
  const fullOtp = otpDigits.join("");
  const isOtpComplete = fullOtp.length === 6;

  // Adjust bottom padding dynamically when keyboard opens/closes so no blank gap appears
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(hideEvent, () =>
      setKeyboardVisible(false),
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (visible) {
      setMode("phone");
      setLocalError(null);
      setResendSuccess(null);
      setLoading(false);
      setIsResending(false);
      setOtpDigits(["", "", "", "", "", ""]);
      dispatch(clearAuthError());
    } else if (successTimerRef.current) {
      clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
  }, [visible, dispatch]);

  useEffect(() => {
    if (phoneCountdown <= 0) return;
    const timer = setTimeout(() => setPhoneCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [phoneCountdown]);

  const handleClose = () => {
    Keyboard.dismiss();
    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
    dispatch(setAuthModalVisible(false));
  };

  const handleOpenLegalPage = (route: "/terms" | "/privacy") => {
    handleClose();
    // Wait briefly for modal close on iOS before pushing stack route
    setTimeout(() => {
      router.push(route as any);
    }, 120);
  };

  const handlePhoneChange = (text: string) => {
    let digits = text.replace(/\D/g, "");
    if (digits.startsWith("977") && digits.length >= 11) {
      digits = digits.slice(3);
    }
    setPhoneNumber(digits.slice(0, 11));
    if (localError) setLocalError(null);
  };

  const handleSendPhoneOtp = async () => {
    setLocalError(null);
    dispatch(clearAuthError());

    if (!cleanDigits) {
      setLocalError("Please enter your mobile number.");
      return;
    }

    if (cleanDigits.length < 8 || cleanDigits.length > 11) {
      setLocalError("Enter a valid 10-digit Nepal mobile number.");
      return;
    }

    const fullPhone = `${COUNTRY_CODE}${cleanDigits}`;
    setLoading(true);
    try {
      await authApi.sendPhoneOtp(fullPhone);
      setTargetPhone(fullPhone);
      setOtpDigits(["", "", "", "", "", ""]);
      setPhoneCountdown(60);
      setResendSuccess(null);
      setMode("phone_otp");
      setTimeout(() => otpInputRefs.current[0]?.focus(), 150);
    } catch (err: any) {
      setLocalError(
        err.response?.data?.message ||
          err.message ||
          "Could not send OTP. Please check your number and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOtpDigitChange = (index: number, value: string) => {
    if (localError) setLocalError(null);
    if (resendSuccess) setResendSuccess(null);

    const sanitized = value.replace(/\D/g, "");
    if (!sanitized) {
      const next = [...otpDigits];
      next[index] = "";
      setOtpDigits(next);
      return;
    }

    if (sanitized.length > 1) {
      const chars = sanitized.slice(0, 6).split("");
      const next = [...otpDigits];
      if (chars.length === 6) {
        for (let i = 0; i < 6; i++) {
          next[i] = chars[i] || "";
        }
        setOtpDigits(next);
        otpInputRefs.current[5]?.focus();
      } else {
        for (let i = 0; i < chars.length && index + i < 6; i++) {
          next[index + i] = chars[i];
        }
        setOtpDigits(next);
        const focusIdx = Math.min(index + chars.length, 5);
        otpInputRefs.current[focusIdx]?.focus();
      }
      return;
    }

    const next = [...otpDigits];
    next[index] = sanitized;
    setOtpDigits(next);

    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (index: number, key: string) => {
    if (key === "Backspace" && !otpDigits[index] && index > 0) {
      const next = [...otpDigits];
      next[index - 1] = "";
      setOtpDigits(next);
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyPhoneOtp = async () => {
    if (!isOtpComplete || loading) {
      if (!isOtpComplete) {
        setLocalError("Enter all 6 digits from your SMS.");
      }
      return;
    }

    setLocalError(null);
    setResendSuccess(null);
    setLoading(true);
    try {
      await dispatch(
        verifyPhoneOtpThunk({
          phone: targetPhone,
          otp: fullOtp,
        }),
      ).unwrap();

      Keyboard.dismiss();
      setMode("success");
      successTimerRef.current = setTimeout(() => {
        handleClose();
      }, 950);
    } catch (err: any) {
      setLocalError(
        typeof err === "string"
          ? err
          : err?.message || "Incorrect or expired code. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendPhoneOtp = async () => {
    if (phoneCountdown > 0 || isResending || !targetPhone) return;

    setLocalError(null);
    setResendSuccess(null);
    setIsResending(true);
    try {
      await authApi.sendPhoneOtp(targetPhone);
      setPhoneCountdown(60);
      setOtpDigits(["", "", "", "", "", ""]);
      setResendSuccess("New verification code sent via SMS.");
      setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
    } catch (err: any) {
      setLocalError(
        err.response?.data?.message || err.message || "Failed to resend OTP.",
      );
    } finally {
      setIsResending(false);
    }
  };

  const activeError = localError || authError;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>

        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? iosKeyboardOffset : 0}
          pointerEvents="box-none"
        >
          <View
            style={[
              styles.sheetContainer,
              { paddingBottom: keyboardVisible ? 8 : closedBottomInset },
            ]}
          >
            {/* Subtle drag handle */}
            <View style={styles.handleBar} />

            {/* Clean native top bar: Logo + Close button */}
            <View style={styles.topRow}>
              <Image
                source={require("../../../assets/images/dealdoko-logo.png")}
                style={styles.logoImage}
                resizeMode="contain"
              />
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleClose}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityLabel="Close login"
              >
                <Ionicons name="close" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.sheetContent,
                keyboardVisible && { paddingBottom: 10 },
              ]}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
                  {/* ======================================================= */}
                  {/* STEP 1: MOBILE NUMBER (+977)                            */}
                  {/* ======================================================= */}
                  {mode === "phone" && (
                    <View style={styles.body}>
                      <Text style={styles.heading}>Sign in to DealDoko</Text>
                      <Text style={styles.subheading}>
                        Enter your mobile number to receive a one-time SMS code.
                      </Text>

                      {activeError && (
                        <View style={styles.errorBanner}>
                          <Ionicons
                            name="alert-circle-outline"
                            size={16}
                            color="#DC2626"
                          />
                          <Text style={styles.errorText}>{activeError}</Text>
                        </View>
                      )}

                      <Text style={styles.fieldLabel}>Mobile Number</Text>
                      <View
                        style={[
                          styles.phoneInputRow,
                          inputFocused && styles.phoneInputRowFocused,
                        ]}
                      >
                        <View style={styles.prefixPill}>
                          <Text style={styles.flagText}>🇳🇵</Text>
                          <Text style={styles.prefixCode}>+977</Text>
                        </View>

                        <TextInput
                          style={styles.phoneInput}
                          value={phoneNumber}
                          onChangeText={handlePhoneChange}
                          onFocus={() => setInputFocused(true)}
                          onBlur={() => setInputFocused(false)}
                          keyboardType="number-pad"
                          textContentType="telephoneNumber"
                          maxLength={11}
                          placeholder="98XXXXXXXX"
                          placeholderTextColor="#94A3B8"
                          returnKeyType="done"
                          onSubmitEditing={handleSendPhoneOtp}
                          autoFocus
                        />

                        {phoneNumber.length > 0 && (
                          <TouchableOpacity
                            onPress={() => setPhoneNumber("")}
                            style={styles.clearBtn}
                            hitSlop={{
                              top: 10,
                              bottom: 10,
                              left: 10,
                              right: 10,
                            }}
                          >
                            <Ionicons
                              name="close-circle"
                              size={18}
                              color="#94A3B8"
                            />
                          </TouchableOpacity>
                        )}
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.primaryButton,
                          (!isPhoneReady || loading) &&
                            styles.primaryButtonMuted,
                        ]}
                        onPress={handleSendPhoneOtp}
                        disabled={loading}
                        activeOpacity={0.85}
                      >
                        {loading ? (
                          <View style={styles.loadingRow}>
                            <ActivityIndicator color="#FFFFFF" size="small" />
                            <Text style={styles.primaryButtonText}>
                              Sending code...
                            </Text>
                          </View>
                        ) : (
                          <Text
                            style={[
                              styles.primaryButtonText,
                              !isPhoneReady && styles.primaryButtonTextMuted,
                            ]}
                          >
                            Continue
                          </Text>
                        )}
                      </TouchableOpacity>

                      <View style={styles.termsRow}>
                        <Text style={styles.termsText}>By continuing, you agree to our </Text>
                        <TouchableOpacity
                          onPress={() => handleOpenLegalPage("/terms")}
                          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.termsLink}>Terms &amp; Conditions</Text>
                        </TouchableOpacity>
                        <Text style={styles.termsText}> and </Text>
                        <TouchableOpacity
                          onPress={() => handleOpenLegalPage("/privacy")}
                          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.termsLink}>Privacy Policy</Text>
                        </TouchableOpacity>
                        <Text style={styles.termsText}>.</Text>
                      </View>
                    </View>
                  )}

                  {/* ======================================================= */}
                  {/* STEP 2: 6-DIGIT SMS OTP VERIFICATION                    */}
                  {/* ======================================================= */}
                  {mode === "phone_otp" && (
                    <View style={styles.body}>
                      <Text style={styles.heading}>
                        Enter verification code
                      </Text>
                      <View style={styles.otpSubtitleRow}>
                        <Text style={styles.subheading}>
                          Sent via SMS to{" "}
                          <Text style={styles.phoneHighlight}>
                            {targetPhone}
                          </Text>
                        </Text>
                        <TouchableOpacity
                          onPress={() => {
                            setMode("phone");
                            setLocalError(null);
                            setResendSuccess(null);
                            dispatch(clearAuthError());
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Text style={styles.changeNumberLink}>Edit</Text>
                        </TouchableOpacity>
                      </View>

                      {activeError && (
                        <View style={styles.errorBanner}>
                          <Ionicons
                            name="alert-circle-outline"
                            size={16}
                            color="#DC2626"
                          />
                          <Text style={styles.errorText}>{activeError}</Text>
                        </View>
                      )}

                      {resendSuccess && (
                        <View style={styles.successBanner}>
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={16}
                            color="#059669"
                          />
                          <Text style={styles.successBannerText}>
                            {resendSuccess}
                          </Text>
                        </View>
                      )}

                      <View style={styles.otpRow}>
                        {otpDigits.map((digit, idx) => (
                          <TextInput
                            key={idx}
                            ref={(el) => {
                              otpInputRefs.current[idx] = el;
                            }}
                            style={[
                              styles.otpBox,
                              digit ? styles.otpBoxFilled : null,
                            ]}
                            value={digit}
                            onChangeText={(val) =>
                              handleOtpDigitChange(idx, val)
                            }
                            onKeyPress={({ nativeEvent }) =>
                              handleOtpKeyPress(idx, nativeEvent.key)
                            }
                            keyboardType="number-pad"
                            textContentType={idx === 0 ? "oneTimeCode" : "none"}
                            autoComplete={idx === 0 ? "sms-otp" : "off"}
                            maxLength={6}
                            selectTextOnFocus
                            returnKeyType={idx === 5 ? "done" : "next"}
                            onSubmitEditing={
                              idx === 5 ? handleVerifyPhoneOtp : undefined
                            }
                          />
                        ))}
                      </View>

                      <View style={styles.resendRow}>
                        <Text style={styles.resendLabel}>
                          Didn&apos;t receive the code?
                        </Text>
                        {phoneCountdown > 0 ? (
                          <Text style={styles.countdownText}>
                            Resend in {phoneCountdown}s
                          </Text>
                        ) : (
                          <TouchableOpacity
                            onPress={handleResendPhoneOtp}
                            disabled={isResending}
                          >
                            {isResending ? (
                              <ActivityIndicator
                                size="small"
                                color={THEME.colors.primary}
                              />
                            ) : (
                              <Text style={styles.resendLink}>Resend OTP</Text>
                            )}
                          </TouchableOpacity>
                        )}
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.primaryButton,
                          (!isOtpComplete || loading) &&
                            styles.primaryButtonMuted,
                        ]}
                        onPress={handleVerifyPhoneOtp}
                        disabled={!isOtpComplete || loading}
                        activeOpacity={0.85}
                      >
                        {loading ? (
                          <View style={styles.loadingRow}>
                            <ActivityIndicator color="#FFFFFF" size="small" />
                            <Text style={styles.primaryButtonText}>
                              Verifying...
                            </Text>
                          </View>
                        ) : (
                          <Text
                            style={[
                              styles.primaryButtonText,
                              !isOtpComplete && styles.primaryButtonTextMuted,
                            ]}
                          >
                            Verify &amp; Continue
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* ======================================================= */}
                  {/* STEP 3: SIGNED IN                                       */}
                  {/* ======================================================= */}
                  {mode === "success" && (
                    <View style={styles.successState}>
                      <View style={styles.successBadge}>
                        <Ionicons name="checkmark" size={28} color="#059669" />
                      </View>
                      <Text style={styles.successHeading}>
                        Welcome to DealDoko
                      </Text>
                      <Text style={styles.successSubtext}>
                        Signed in as {user?.name || targetPhone}
                      </Text>
                    </View>
                  )}
                </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  keyboardAvoidingView: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheetContainer: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    maxHeight: "82%",
    ...THEME.shadows.lg,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E2E8F0",
    alignSelf: "center",
    marginBottom: 12,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E2E8F0",
  },
  logoImage: {
    width: 112,
    height: 28,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  sheetContent: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 4,
  },
  body: {
    gap: 10,
  },
  heading: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 13.5,
    lineHeight: 19,
    color: "#64748B",
    marginTop: -4,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginTop: 4,
    marginBottom: -4,
  },
  phoneInputRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
    overflow: "hidden",
  },
  phoneInputRowFocused: {
    borderColor: THEME.colors.primary,
    backgroundColor: "#FFFFFF",
  },
  prefixPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    height: "100%",
    borderRightWidth: 1,
    borderRightColor: "#E2E8F0",
  },
  flagText: {
    fontSize: 16,
  },
  prefixCode: {
    fontSize: 15,
    fontWeight: "600",
    color: "#0F172A",
  },
  phoneInput: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.4,
    color: "#0F172A",
  },
  clearBtn: {
    paddingRight: 12,
  },
  primaryButton: {
    height: 50,
    borderRadius: 12,
    backgroundColor: THEME.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  primaryButtonMuted: {
    backgroundColor: "#E2E8F0",
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  primaryButtonTextMuted: {
    color: "#94A3B8",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  termsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    paddingHorizontal: 8,
  },
  termsText: {
    fontSize: 11.5,
    lineHeight: 16,
    color: "#94A3B8",
  },
  termsLink: {
    fontSize: 11.5,
    lineHeight: 16,
    color: "#475569",
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    color: "#B91C1C",
    lineHeight: 17,
  },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  successBannerText: {
    flex: 1,
    fontSize: 12.5,
    color: "#065F46",
    lineHeight: 17,
  },
  otpSubtitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  phoneHighlight: {
    fontWeight: "700",
    color: "#0F172A",
  },
  changeNumberLink: {
    fontSize: 13,
    fontWeight: "600",
    color: THEME.colors.primary,
  },
  otpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 6,
  },
  otpBox: {
    flex: 1,
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
  },
  otpBoxFilled: {
    borderColor: THEME.colors.primary,
    backgroundColor: "#EFF6FF",
    color: THEME.colors.primary,
  },
  resendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  resendLabel: {
    fontSize: 12.5,
    color: "#64748B",
  },
  countdownText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#94A3B8",
  },
  resendLink: {
    fontSize: 13,
    fontWeight: "700",
    color: THEME.colors.primary,
  },
  successState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    gap: 8,
  },
  successBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  successHeading: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  successSubtext: {
    fontSize: 13.5,
    color: "#64748B",
  },
});
