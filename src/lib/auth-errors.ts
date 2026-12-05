export type AuthErrorKind =
  | "incorrect"
  | "locked"
  | "unconfirmed"
  | "phone_unavailable"
  | "already_registered"
  | "weak_password"
  | "email_not_allowed"
  | "configuration"
  | "network"
  | "unknown";

export type FriendlyAuthError = { kind: AuthErrorKind; title: string; message: string };

type RawError = { message?: string | undefined; status?: number | undefined; code?: string | undefined } | null | undefined;

/** Turns sign-in / sign-up failures into clear, user-facing error states. */
export function mapAuthError(error: RawError): FriendlyAuthError {
  const msg = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();

  if (error?.status === 401 && (code === "invalid_api_key" || msg.includes("invalid api key"))) {
    return {
      kind: "configuration",
      title: "Account service connection needs updating",
      message: "This version of the app has an invalid account connection. The app owner needs to update its settings and redeploy.",
    };
  }
  if (code === "email_address_not_allowed" || msg.includes("email address is not allowed")) {
    return {
      kind: "email_not_allowed",
      title: "Use a different email address",
      message: "This email domain can't receive account emails. Check for a typo or use another email address.",
    };
  }
  if (code === "user_banned" || msg.includes("banned")) {
    return {
      kind: "locked",
      title: "Account locked",
      message: "This account has been locked for your protection. Contact support to unlock it.",
    };
  }
  if (error?.status === 429 || code.includes("rate_limit") || msg.includes("too many") || msg.includes("rate limit")) {
    return {
      kind: "locked",
      title: "Account temporarily locked",
      message: "Too many attempts. For your security, please wait a few minutes before trying again.",
    };
  }
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) {
    return {
      kind: "incorrect",
      title: "Incorrect details",
      message: "The details you entered don't match our records. Check them and try again.",
    };
  }
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
    return {
      kind: "unconfirmed",
      title: "Confirm your email first",
      message: "We sent you a confirmation link. Open it to activate your account, then sign in.",
    };
  }
  if (code === "phone_provider_disabled" || (msg.includes("phone") && (msg.includes("disabled") || msg.includes("unsupported")))) {
    return {
      kind: "phone_unavailable",
      title: "Phone sign-in isn't available yet",
      message: "Please sign in with your email address for now.",
    };
  }
  if (code === "user_already_exists" || msg.includes("already registered")) {
    return {
      kind: "already_registered",
      title: "Email already registered",
      message: "An account with this email already exists. Sign in instead.",
    };
  }
  if (code === "weak_password" || msg.includes("password should")) {
    return {
      kind: "weak_password",
      title: "Choose a stronger password",
      message: "Use at least 8 characters with letters and numbers, and avoid common passwords.",
    };
  }
  if (msg.includes("failed to fetch") || msg.includes("network")) {
    return {
      kind: "network",
      title: "Connection problem",
      message: "We couldn't reach the server. Check your connection and try again.",
    };
  }
  return {
    kind: "unknown",
    title: "Something went wrong",
    message: "Please try again in a moment.",
  };
}
