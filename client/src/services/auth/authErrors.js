export class AuthOperationError extends Error {
  constructor(message, code = "AUTH_OPERATION_FAILED") {
    super(message);
    this.name = "AuthOperationError";
    this.code = code;
  }
}

export function toAuthOperationError(error, operation) {
  if (error instanceof AuthOperationError) {
    return error;
  }

  const code = typeof error?.code === "string" ? error.code.toLowerCase() : "";
  const status = Number(error?.status);

  if (operation === "login" && code === "email_not_confirmed") {
    return new AuthOperationError(
      "Please verify your email address before signing in. Check your inbox for the verification link.",
      "EMAIL_NOT_CONFIRMED",
    );
  }

  if (
    code === "invalid_credentials" ||
    (operation === "login" && status === 400)
  ) {
    return new AuthOperationError(
      "The email or password is incorrect. Please check your details and try again.",
      "INVALID_CREDENTIALS",
    );
  }

  if (["weak_password", "password_too_short"].includes(code)) {
    return new AuthOperationError(
      "Choose a stronger password and try again.",
      "WEAK_PASSWORD",
    );
  }

  if (code === "email_address_invalid") {
    return new AuthOperationError(
      "Enter a valid email address.",
      "INVALID_EMAIL",
    );
  }

  if (
    ["over_email_send_rate_limit", "over_request_rate_limit"].includes(code) ||
    status === 429
  ) {
    return new AuthOperationError(
      "Too many authentication attempts. Please wait and try again.",
      "RATE_LIMITED",
    );
  }

  if (operation === "resend-verification") {
    return new AuthOperationError(
      "We couldn't resend a verification email right now. Please try again shortly.",
      "AUTH_OPERATION_FAILED",
    );
  }

  if (operation === "password-recovery") {
    return new AuthOperationError(
      "We couldn't send password reset instructions right now. Please try again shortly.",
      "AUTH_OPERATION_FAILED",
    );
  }

  if (
    operation === "register" &&
    ["user_already_exists", "email_exists"].includes(code)
  ) {
    return new AuthOperationError(
      "We couldn't create your account right now. Please check your details and try again.",
      "REGISTRATION_FAILED",
    );
  }

  if (
    operation === "password-update" &&
    ([400, 401, 403].includes(status) ||
      ["session_not_found", "invalid_token", "bad_jwt"].includes(code))
  ) {
    return new AuthOperationError(
      "This password reset link is invalid or has expired. Request a new reset email.",
      "PASSWORD_RECOVERY_EXPIRED",
    );
  }

  if (code === "signup_disabled") {
    return new AuthOperationError(
      "New account registration is currently unavailable.",
      "SIGNUP_DISABLED",
    );
  }

  return new AuthOperationError(
    operation === "register"
      ? "We couldn't create your account right now. Please try again shortly."
      : operation === "password-update"
        ? "We couldn't update your password right now. Please try again shortly."
        : operation === "logout"
          ? "We couldn't sign you out right now. Please try again shortly."
          : operation === "restore"
            ? "We couldn't restore your session. Please sign in again."
            : "We couldn't sign you in right now. Please try again shortly.",
    "AUTH_OPERATION_FAILED",
  );
}
