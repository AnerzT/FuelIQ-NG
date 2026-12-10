import type { User } from "@shared/schema";

type AuthData = {
  token?: string;
  accessToken?: string;
  user?: User;
  verificationSent?: boolean;
};

type AuthResponse = AuthData & { data?: AuthData; message?: string };

export async function readAuthResponse(res: Response, action: string) {
  let payload: unknown;
  try {
    payload = await res.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new Error(`${action} is unavailable: the server returned an invalid response (HTTP ${res.status}).`);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`${action} is unavailable: the server returned an invalid response (HTTP ${res.status}).`);
  }

  const json = payload as AuthResponse;
  if (!res.ok) {
    throw new Error(typeof json.message === "string" && json.message ? json.message : `${action} failed (HTTP ${res.status}).`);
  }
  return json;
}
