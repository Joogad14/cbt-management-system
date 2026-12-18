import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";

function getEncryptionKey() {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return crypto
    .createHash("sha256")
    .update(secret)
    .digest();
}

export function encryptPassword(password) {
  if (!password) {
    throw new Error("Password is required for encryption.");
  }

  const key = getEncryptionKey();

  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(password, "utf8", "hex");

  encrypted += cipher.final("hex");

  const authTag = cipher.getAuthTag().toString("hex");

  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

export function decryptPassword(encryptedPassword) {
  if (!encryptedPassword) {
    throw new Error("Encrypted password is required.");
  }

  const key = getEncryptionKey();

  const parts = encryptedPassword.split(":");

  if (parts.length !== 3) {
    throw new Error("Invalid encrypted password format.");
  }

  const [ivHex, authTagHex, encryptedHex] = parts;

  const iv = Buffer.from(ivHex, "hex");

  const authTag = Buffer.from(authTagHex, "hex");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);

  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedHex, "hex", "utf8");

  decrypted += decipher.final("utf8");

  return decrypted;
}