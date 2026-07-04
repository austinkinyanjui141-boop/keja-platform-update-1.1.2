const encoder = new TextEncoder();
const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, "0")).join("");

export async function hashPassword(password: string, salt: string = crypto.randomUUID()) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: encoder.encode(salt), iterations: 210_000, hash: "SHA-256" }, key, 256);
  return `pbkdf2:210000:${salt}:${hex(bits)}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [, , salt] = stored.split(":");
  const candidate = await hashPassword(password, salt);
  if (candidate.length !== stored.length) return false;
  let mismatch = 0;
  for (let i = 0; i < stored.length; i++) mismatch |= candidate.charCodeAt(i) ^ stored.charCodeAt(i);
  return mismatch === 0;
}

export async function hashToken(token: string) {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

export function passwordChallenge(stored: string) {
  const [scheme, iterations, salt] = stored.split(":");
  if (!["proof", "pbkdf2"].includes(scheme) || !iterations || !salt) return null;
  return { salt, iterations: Number(iterations) };
}

export async function storePasswordProof(proof: string, salt: string, iterations: number) {
  return `proof:${iterations}:${salt}:${await hashToken(proof)}`;
}

export async function verifyPasswordProof(proof: string, stored: string) {
  const [scheme, , , expected] = stored.split(":");
  if (!expected) return false;
  const candidate = scheme === "proof" ? await hashToken(proof) : proof;
  return constantTimeEqual(candidate, expected);
}
