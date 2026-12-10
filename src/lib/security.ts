export const randomSalt = (): string => {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const toHex = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

export const sha256Hex = async (input: string): Promise<string> => {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(digest);
};

/** Пароль, записанный в старом формате (до внедрения хэширования). */
export const isLegacyPassword = (stored?: string): boolean =>
  Boolean(stored) && !/^[0-9a-f]{64}$/i.test(stored ?? "") && stored !== "pending";

export async function deriveLocalPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const digest = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt: encoder.encode(salt),
    iterations: 600_000,
  }, key, 256);
  return toHex(digest);
}

export const supportsLocalAdmin = (): boolean =>
  typeof window !== "undefined" && window.isSecureContext &&
  ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
