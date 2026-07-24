// Local multi-profile management (mirrors the bodybuilding app approach).
// Profiles + PIN hashes live in a single meta key; each profile's app state
// is stored under a namespaced key: creator-os-state-v1__<userId>.

export const AUTH_META_KEY = "creator-os-auth-v1";
export const STATE_KEY_PREFIX = "creator-os-state-v1__";

export interface AuthMeta {
  users: string[];
  pins: Record<string, string>; // userId -> pin hash
  currentUser: string;
}

export function safeUserId(name: string): string {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export function hashPin(pin: string): string {
  // lightweight non-cryptographic hash (same idea as the reference app)
  let h = 2166136261 >>> 0;
  const s = String(pin || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function stateKey(userId: string): string {
  return STATE_KEY_PREFIX + safeUserId(userId || "guest");
}

export function readAuthMeta(): AuthMeta {
  try {
    const raw = JSON.parse(localStorage.getItem(AUTH_META_KEY) || "{}");
    const users: string[] = Array.isArray(raw.users) ? raw.users : [];
    if (!users.includes("guest")) users.unshift("guest");
    return {
      users: [...new Set(users.map(safeUserId).filter(Boolean))],
      pins: raw.pins && typeof raw.pins === "object" ? raw.pins : {},
      currentUser: safeUserId(raw.currentUser || "guest") || "guest",
    };
  } catch {
    return { users: ["guest"], pins: {}, currentUser: "guest" };
  }
}

export function writeAuthMeta(meta: AuthMeta): void {
  localStorage.setItem(AUTH_META_KEY, JSON.stringify(meta));
}

export function currentUser(): string {
  return readAuthMeta().currentUser;
}

export function setCurrentUser(userId: string): void {
  const meta = readAuthMeta();
  meta.currentUser = safeUserId(userId) || "guest";
  if (!meta.users.includes(meta.currentUser)) meta.users.push(meta.currentUser);
  writeAuthMeta(meta);
}

export function createProfile(name: string, pin?: string): string {
  const id = safeUserId(name);
  if (!id) throw new Error("Enter a valid profile name.");
  const meta = readAuthMeta();
  if (!meta.users.includes(id)) meta.users.push(id);
  if (pin) meta.pins[id] = hashPin(pin);
  meta.currentUser = id;
  writeAuthMeta(meta);
  return id;
}

export function removeProfile(userId: string): void {
  const id = safeUserId(userId);
  if (id === "guest") return;
  const meta = readAuthMeta();
  meta.users = meta.users.filter((u) => u !== id);
  delete meta.pins[id];
  if (meta.currentUser === id) meta.currentUser = meta.users[0] || "guest";
  writeAuthMeta(meta);
  localStorage.removeItem(stateKey(id));
}

export function profileHasPin(userId: string): boolean {
  return !!readAuthMeta().pins[safeUserId(userId)];
}

export function verifyPin(userId: string, pin: string): boolean {
  const meta = readAuthMeta();
  const hash = meta.pins[safeUserId(userId)];
  if (!hash) return true;
  return hashPin(pin) === hash;
}

export function setPin(userId: string, pin: string): void {
  const meta = readAuthMeta();
  const id = safeUserId(userId);
  if (pin) meta.pins[id] = hashPin(pin);
  else delete meta.pins[id];
  writeAuthMeta(meta);
}
