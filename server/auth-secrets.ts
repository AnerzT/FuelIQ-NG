import "./env.js";

function requiredSecret(name: string, value: string | undefined): string {
  if (!value || (process.env.NODE_ENV === "production" && value.length < 32)) {
    throw new Error(`${name} must be configured${process.env.NODE_ENV === "production" ? " with at least 32 characters" : ""}.`);
  }
  return value;
}

export const JWT_SECRET = requiredSecret("JWT_SECRET or SESSION_SECRET", process.env.JWT_SECRET || process.env.SESSION_SECRET);
export const JWT_REFRESH_SECRET = requiredSecret("JWT_REFRESH_SECRET or SESSION_SECRET", process.env.JWT_REFRESH_SECRET || process.env.SESSION_SECRET);

if (JWT_SECRET === JWT_REFRESH_SECRET) {
  throw new Error("Access and refresh token secrets must be different.");
}
