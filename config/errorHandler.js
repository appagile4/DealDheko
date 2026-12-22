/**
 * Centralized safe server error responder.
 * Logs full internal/DB errors to server logs while returning only safe,
 * user-friendly messages to API clients.
 */
export const sendServerError = (
  res,
  error,
  fallbackMessage = "Something went wrong. Please try again."
) => {
  console.error(`[API Error] ${fallbackMessage}:`, error);

  // MongoDB duplicate key error (E11000)
  if (error?.code === 11000) {
    const keyPattern = error.keyPattern || {};
    if (keyPattern.email) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }
    if (keyPattern.phone) {
      return res.status(409).json({
        success: false,
        message: "An account with this phone number already exists.",
      });
    }
    return res.status(409).json({
      success: false,
      message: "This record already exists.",
    });
  }

  // Mongoose schema validation error (safe user-facing field messages)
  if (error?.name === "ValidationError" && error?.errors) {
    const firstMsg = Object.values(error.errors)[0]?.message;
    return res.status(400).json({
      success: false,
      message: firstMsg || "Invalid input provided.",
    });
  }

  // Invalid MongoDB ObjectId
  if (error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid identifier format.",
    });
  }

  return res.status(500).json({
    success: false,
    message: fallbackMessage,
  });
};

export default sendServerError;
