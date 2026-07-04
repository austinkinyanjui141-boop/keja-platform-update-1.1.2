const encoder = new TextEncoder();
const PASSWORD_ITERATIONS = 210_000;

const hex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)].map(byte => byte.toString(16).padStart(2, "0")).join("");

export type PasswordChallenge = {
  salt: string;
  iterations: number;
};

export async function derivePasswordProof(password: string, challenge?: PasswordChallenge) {
  const salt = challenge?.salt ?? crypto.randomUUID();
  const iterations = challenge?.iterations ?? PASSWORD_ITERATIONS;
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt: encoder.encode(salt),
    iterations,
    hash: "SHA-256",
  }, key, 256);
  return { passwordProof: hex(bits), passwordSalt: salt, passwordIterations: iterations };
}
