const crypto = require('crypto');

const getKey = () => {
  const secret = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET || 'dsj-dev-fallback-secret-change-me';
  return crypto.createHash('sha256').update(String(secret)).digest();
};

/**
 * Encrypt sensitive text (e.g., bank account/routing numbers) using AES-256-GCM.
 * Returns a versioned string: "enc:v1:<ivHex>:<authTagHex>:<ciphertextHex>"
 */
exports.encryptSensitive = (plainText) => {
  if (!plainText || !String(plainText).trim()) return '';
  const value = String(plainText).trim();
  if (value.startsWith('enc:v1:')) return value;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  let encrypted = cipher.update(value, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `enc:v1:${iv.toString('hex')}:${authTag}:${encrypted}`;
};

/**
 * Decrypt AES-256-GCM encrypted payload produced by encryptSensitive.
 */
exports.decryptSensitive = (payload) => {
  if (!payload || typeof payload !== 'string') return '';
  if (!payload.startsWith('enc:v1:')) return payload;

  const parts = payload.split(':');
  if (parts.length !== 5) return '';
  const [, , ivHex, authTagHex, encryptedHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

/**
 * Keep only last 4 characters visible for masked display.
 */
exports.getLast4 = (plainText) => {
  const digits = String(plainText || '').replace(/\s+/g, '');
  if (!digits) return '';
  return digits.length <= 4 ? digits : digits.slice(-4);
};

exports.maskFromLast4 = (last4) => (last4 ? `••••••${last4}` : '');
