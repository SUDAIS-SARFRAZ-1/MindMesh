const dns = require('dns').promises;

// RFC-pragmatic email format (good enough for real-world signups)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Common typo'd popular domains → the correct one. Caught before the MX check
// so we can give a precise "did you mean…" message.
const TYPO_DOMAINS = {
  'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com', 'gmail.cm': 'gmail.com', 'gnail.com': 'gmail.com',
  'gmail.comm': 'gmail.com', 'gamil.com': 'gmail.com', 'googlemail.con': 'googlemail.com',
  'hotmail.con': 'hotmail.com', 'outlook.con': 'outlook.com', 'yahoo.con': 'yahoo.com',
};

// DNS errors that mean "ask again later", not "domain doesn't exist".
// On these we fail OPEN so a flaky resolver never blocks a real signup.
const TRANSIENT = new Set(['ESERVFAIL', 'ETIMEOUT', 'ECONNREFUSED', 'EAI_AGAIN', 'ECONNRESET']);

const isValidFormat = (email) =>
  typeof email === 'string' && EMAIL_RE.test(email.trim());

const domainOf = (email) => email.trim().toLowerCase().split('@')[1] || '';

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve('__timeout__'), ms))]);

/**
 * Tri-state domain deliverability check.
 * @returns true  — domain has mail servers (MX or implicit A)
 *          false — domain definitively cannot receive mail (NXDOMAIN / no records)
 *          null  — couldn't determine (resolver down / timeout) → caller should allow
 */
const domainHasMail = async (domain) => {
  if (!domain) return false;
  let sawTransient = false;

  // 1. MX records
  const mxRes = await withTimeout(dns.resolveMx(domain).catch((e) => e), 4000);
  if (mxRes === '__timeout__') return null;
  if (Array.isArray(mxRes) && mxRes.length) return true;
  if (mxRes instanceof Error && TRANSIENT.has(mxRes.code)) sawTransient = true;

  // 2. A record (RFC-implicit MX) — covers domains that accept mail without MX
  const aRes = await withTimeout(dns.resolve(domain).catch((e) => e), 4000);
  if (aRes === '__timeout__') return null;
  if (Array.isArray(aRes) && aRes.length) return true;
  if (aRes instanceof Error && TRANSIENT.has(aRes.code)) sawTransient = true;

  return sawTransient ? null : false;
};

/**
 * Full async validation. Format always enforced; domain check fails OPEN on
 * resolver problems so transient DNS issues never block a legitimate user.
 * @returns {Promise<{ valid: boolean, reason?: string }>}
 */
const validateEmail = async (email, { checkMx = true } = {}) => {
  if (!isValidFormat(email)) {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }
  const domain = domainOf(email);

  if (TYPO_DOMAINS[domain]) {
    return { valid: false, reason: `Did you mean @${TYPO_DOMAINS[domain]}? Please check your email.` };
  }

  if (checkMx) {
    const status = await domainHasMail(domain);   // true | false | null
    if (status === false) {
      return { valid: false, reason: 'That email domain can’t receive mail. Please check for typos.' };
    }
    // true or null (undetermined) → allow
  }
  return { valid: true };
};

module.exports = { isValidFormat, domainHasMail, validateEmail };
