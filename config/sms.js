import dotenv from "dotenv";
import mongoose from "mongoose";
import QuickConnectToken from "../models/QuickConnectToken.js";

dotenv.config();

const QUICKCONNECT_LOGIN_URL = "https://app.quickconnect.biz/api/api/v1/login";
const QUICKCONNECT_REFRESH_URL = "https://app.quickconnect.biz/api/api/v1/refresh-token";
const QUICKCONNECT_MESSAGING_URL = "https://api.quickconnect.biz/v3/messaging";

// In-memory token cache (synced with MongoDB when connected)
let tokenCache = {
  accessToken: process.env.QUICKCONNECT_ACCESS_TOKEN || null,
  refreshToken: process.env.QUICKCONNECT_REFRESH_TOKEN || null,
  expiresAt: null,
};

let inFlightRefresh = null;

const isDbConnected = () => mongoose.connection.readyState === 1;

const normalizeNepalMobile = (phone) =>
  String(phone || "")
    .trim()
    .replace(/^\+977/, "")
    .replace(/\s+/g, "");

const extractTokens = (payload) => {
  const root = payload?.data && typeof payload.data === "object" ? payload.data : payload;
  const accessToken =
    root?.access_token ||
    root?.accessToken ||
    root?.token ||
    payload?.access_token ||
    payload?.token ||
    null;
  const refreshToken =
    root?.refresh_token ||
    root?.refreshToken ||
    payload?.refresh_token ||
    null;
  const expiresInSec = Number(root?.expires_in || payload?.expires_in || 0);
  const expiresAt = expiresInSec > 0 ? new Date(Date.now() + expiresInSec * 1000) : null;

  return { accessToken, refreshToken, expiresAt };
};

const loadStoredTokens = async () => {
  if (tokenCache.accessToken) return tokenCache;

  if (isDbConnected()) {
    try {
      const doc = await QuickConnectToken.findOne({ provider: "quickconnect" }).lean();
      if (doc?.accessToken) {
        tokenCache = {
          accessToken: doc.accessToken,
          refreshToken: doc.refreshToken || tokenCache.refreshToken,
          expiresAt: doc.expiresAt ? new Date(doc.expiresAt) : null,
        };
      }
    } catch (err) {
      console.error("QuickConnect DB token load error:", err.message);
    }
  }

  return tokenCache;
};

const saveStoredTokens = async ({ accessToken, refreshToken, expiresAt }) => {
  tokenCache = {
    accessToken: accessToken || tokenCache.accessToken,
    refreshToken: refreshToken || tokenCache.refreshToken,
    expiresAt: expiresAt || null,
  };

  if (isDbConnected() && tokenCache.accessToken) {
    try {
      await QuickConnectToken.findOneAndUpdate(
        { provider: "quickconnect" },
        {
          provider: "quickconnect",
          accessToken: tokenCache.accessToken,
          refreshToken: tokenCache.refreshToken,
          expiresAt: tokenCache.expiresAt,
        },
        { upsert: true, new: true }
      );
    } catch (err) {
      console.error("QuickConnect DB token save error:", err.message);
    }
  }

  return tokenCache;
};

/**
 * Step 2: Generate Bearer Access Token via QuickConnect v1 login
 */
export const loginQuickConnect = async () => {
  const mobile = process.env.QUICKCONNECT_MOBILE;
  const password = process.env.QUICKCONNECT_PASSWORD;

  if (!mobile || !password) {
    throw new Error(
      "QUICKCONNECT_MOBILE and QUICKCONNECT_PASSWORD are required to generate a Bearer token."
    );
  }

  const response = await fetch(QUICKCONNECT_LOGIN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mobile: normalizeNepalMobile(mobile),
      password,
      source: "mobile",
    }),
  });

  const data = await response.json().catch(() => ({}));
  const parsed = extractTokens(data);

  if (!response.ok || !parsed.accessToken) {
    throw new Error(
      data?.message || data?.error || `QuickConnect login failed (HTTP ${response.status})`
    );
  }

  await saveStoredTokens(parsed);
  return parsed.accessToken;
};

/**
 * Step 4: Automated Token Refresh Mechanism
 */
export const refreshQuickConnectToken = async () => {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    try {
      const current = await loadStoredTokens();

      if (current.accessToken && current.refreshToken) {
        const response = await fetch(QUICKCONNECT_REFRESH_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${current.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            refresh_token: current.refreshToken,
          }),
        });

        const data = await response.json().catch(() => ({}));
        const parsed = extractTokens(data);

        if (response.ok && parsed.accessToken) {
          await saveStoredTokens({
            accessToken: parsed.accessToken,
            refreshToken: parsed.refreshToken || current.refreshToken,
            expiresAt: parsed.expiresAt,
          });
          return parsed.accessToken;
        }

        console.warn(
          "QuickConnect refresh-token rejected, falling back to login:",
          data?.message || response.status
        );
      }

      // Fallback to fresh login if refresh token is missing or expired
      return await loginQuickConnect();
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
};

const getValidQuickConnectAccessToken = async () => {
  const stored = await loadStoredTokens();

  const isExpired =
    stored.expiresAt && stored.expiresAt.getTime() - Date.now() < 60 * 1000;

  if (stored.accessToken && !isExpired) {
    return stored.accessToken;
  }

  if (stored.refreshToken && stored.accessToken) {
    return refreshQuickConnectToken();
  }

  return loginQuickConnect();
};

/**
 * Step 3: Send SMS via QuickConnect v3 Core Engine (with auto token refresh on 401)
 */
const dispatchQuickConnectV3 = async (payload) => {
  const apiToken = process.env.QUICKCONNECT_API_TOKEN;
  if (!apiToken) {
    throw new Error("QUICKCONNECT_API_TOKEN is not configured.");
  }

  // Sender Code Short-Code Rule: only include sender_code if explicitly configured
  const finalPayload = { ...payload };
  if (process.env.QUICKCONNECT_SENDER_CODE?.trim()) {
    finalPayload.sender_code = process.env.QUICKCONNECT_SENDER_CODE.trim();
  } else {
    delete finalPayload.sender_code;
  }

  const sendWithToken = async (bearerToken) => {
    const res = await fetch(QUICKCONNECT_MESSAGING_URL, {
      method: "POST",
      headers: {
        "Api-Token": apiToken,
        Authorization: `Bearer ${bearerToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(finalPayload),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  };

  let accessToken = await getValidQuickConnectAccessToken();
  let { res, data } = await sendWithToken(accessToken);

  // Auto-refresh and retry once on 401 Unauthorized / expired Bearer token
  if (res.status === 401) {
    console.warn("QuickConnect v3 returned 401; refreshing Bearer token and retrying...");
    accessToken = await refreshQuickConnectToken();
    ({ res, data } = await sendWithToken(accessToken));
  }

  if (!res.ok) {
    throw new Error(
      data?.message || data?.error || `QuickConnect v3 failed (HTTP ${res.status})`
    );
  }

  return data;
};

/**
 * Rule A: Marketing / General Messages
 * @param {string} message - Text body (supports {{placeholder}} variables)
 * @param {Array<{mobile: string, postData?: Record<string, string>}>} recipients
 */
export const sendMarketingSms = async (message, recipients) => {
  const formattedRecipients = (recipients || []).map((r) => ({
    mobile: normalizeNepalMobile(r.mobile),
    ...(r.postData ? { postData: r.postData } : {}),
  }));

  const data = await dispatchQuickConnectV3({
    message,
    recipients: formattedRecipients,
  });

  console.log("QuickConnect Marketing SMS Response:", data);
  return { success: true, provider: "quickconnect", data };
};

/**
 * Rule B: Authentication Template Messages (Auth, OTP, 2FA)
 * Sends OTP via QuickConnect v3 if configured, otherwise Sparrow SMS, Twilio, or dev console.
 */
export const sendOtpSms = async (phone, otp) => {
  const cleanPhone = phone.trim();
  const message = `Your DealDoko Nepal verification code is: ${otp}. Valid for 5 minutes. Do not share this OTP with anyone.`;

  console.log(`\n======================================================`);
  console.log(`📱 [DealDoko SMS Gateway] OUTBOUND SMS DISPATCH`);
  console.log(`Recipient Phone : ${cleanPhone}`);
  console.log(`Verification OTP: ${otp}`);
  console.log(`Message Body    : ${message}`);
  console.log(`======================================================\n`);

  // 1. QuickConnect SMS API v3.0 (Rule B: Authentication Template)
  if (process.env.QUICKCONNECT_API_TOKEN) {
    const templateId = process.env.QUICKCONNECT_OTP_TEMPLATE_ID?.trim();
    if (!templateId) {
      console.error(
        "QuickConnect Error: QUICKCONNECT_OTP_TEMPLATE_ID is required for Rule B Auth/OTP messages."
      );
    } else {
      try {
        const data = await dispatchQuickConnectV3({
          template_id: templateId,
          recipients: [
            {
              mobile: normalizeNepalMobile(cleanPhone),
              postData: {
                otp: String(otp),
                expiry: process.env.QUICKCONNECT_OTP_EXPIRY_TEXT || "5 minutes",
              },
            },
          ],
        });
        console.log("QuickConnect v3 OTP SMS Response:", data);
        return { success: true, provider: "quickconnect", data };
      } catch (err) {
        console.error("QuickConnect SMS Error:", err.message);
      }
    }
  }

  // 2. Sparrow SMS (Popular Nepal SMS provider)
  if (process.env.SPARROW_SMS_TOKEN) {
    try {
      const response = await fetch("http://api.sparrowsms.com/v2/sms/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: process.env.SPARROW_SMS_TOKEN,
          from: process.env.SPARROW_SMS_FROM || "DealDoko",
          to: normalizeNepalMobile(cleanPhone),
          text: message,
        }),
      });
      const data = await response.json();
      console.log("Sparrow SMS API Response:", data);
      return { success: true, provider: "sparrow", data };
    } catch (err) {
      console.error("Sparrow SMS Error:", err.message);
    }
  }

  // 3. Twilio SMS
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  ) {
    try {
      const auth = Buffer.from(
        `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
      ).toString("base64");

      const params = new URLSearchParams();
      params.append("To", cleanPhone);
      params.append("From", process.env.TWILIO_PHONE_NUMBER);
      params.append("Body", message);

      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params.toString(),
        }
      );
      const data = await response.json();
      console.log("Twilio SMS API Response:", data);
      return { success: true, provider: "twilio", data };
    } catch (err) {
      console.error("Twilio SMS Error:", err.message);
    }
  }

  // Fallback dev mode (Always succeeds and logs to console)
  return { success: true, provider: "dev_console", phone: cleanPhone };
};

export default sendOtpSms;
