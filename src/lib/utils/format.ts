/**
 * Truncate a Stellar address for display: show first 4 and last 4 chars.
 */
export function truncateAddress(address: string, chars = 4): string {
  if (!address) return "";
  if (address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

interface ParsedDecimal {
  negative: boolean;
  digits: string;
  scale: number;
}

function parseDecimal(value: string | number): ParsedDecimal | null {
  let text: string;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    if (Number.isInteger(value)) {
      const asBigInt = BigInt(Math.trunc(value));
      return {
        negative: asBigInt < 0n,
        digits: (asBigInt < 0n ? -asBigInt : asBigInt).toString(),
        scale: 0,
      };
    }
    text = Math.abs(value).toFixed(20);
  } else {
    text = value.trim();
  }

  // Support plain decimals and scientific notation without ever using Number.
  const scientific = /^([+-]?)(\d*)(?:\.(\d*))?[eE]([+-]?\d+)$/.exec(text);
  if (scientific) {
    const [, sign, intPart = "", fracPart = "", expText] = scientific;
    if (!intPart && !fracPart) return null;
    const exponent = Number(expText);
    if (!Number.isSafeInteger(exponent)) return null;
    const digitsRaw = intPart + fracPart;
    const pointIndex = intPart.length + exponent;
    let digits: string;
    let scale = 0;
    if (pointIndex <= 0) {
      digits = "0".repeat(-pointIndex) + digitsRaw;
    } else if (pointIndex >= digitsRaw.length) {
      digits = digitsRaw + "0".repeat(pointIndex - digitsRaw.length);
    } else {
      digits = digitsRaw;
      scale = digitsRaw.length - pointIndex;
    }
    const normalized = digits.replace(/^0+(?=\d)/, "") || "0";
    return { negative: sign === "-", digits: normalized, scale };
  }

  const plain = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(text);
  if (!plain) return null;
  const [, sign, intPart = "", fracPart = "", leadingFrac = ""] = plain;
  const fraction = intPart ? fracPart : leadingFrac;
  const digitsRaw = (intPart || "0") + fraction;
  return {
    negative: sign === "-",
    digits: digitsRaw.replace(/^0+(?=\d)/, "") || "0",
    scale: fraction.length,
  };
}

function pow10(exponent: number): bigint {
  return 10n ** BigInt(exponent);
}

function formatDecimal(
  parsed: ParsedDecimal,
  decimals: number,
  displayDecimals: number,
  locale: string,
  minimumFractionDigits: number
): string {
  const fractionDigits = Math.max(0, Math.trunc(displayDecimals));
  const minFraction = Math.min(
    fractionDigits,
    Math.max(0, Math.trunc(minimumFractionDigits))
  );
  const exponent =
    fractionDigits - parsed.scale - Math.max(0, Math.trunc(decimals));
  const raw = BigInt(parsed.digits);
  let scaled: bigint;
  if (exponent >= 0) {
    scaled = raw * pow10(exponent);
  } else {
    const divisor = pow10(-exponent);
    scaled = raw / divisor;
    const remainder = raw % divisor;
    // Round half away from zero (matches Intl for positive magnitudes).
    if (remainder * 2n >= divisor) scaled += 1n;
  }

  const divisor = pow10(fractionDigits);
  const integerPart = scaled / divisor;
  const fractionPart = (scaled % divisor)
    .toString()
    .padStart(fractionDigits, "0");
  const trimmedFraction = fractionPart.replace(/0+$/, "");

  const formatter = new Intl.NumberFormat(locale, {
    useGrouping: true,
    maximumFractionDigits: 0,
  });
  const decimalSeparator =
    new Intl.NumberFormat(locale)
      .formatToParts(1.1)
      .find((part) => part.type === "decimal")?.value ?? ".";

  const integerText = formatter.format(integerPart);
  const fractionText =
    trimmedFraction.length < minFraction
      ? trimmedFraction.padEnd(minFraction, "0")
      : trimmedFraction;
  const sign = parsed.negative && scaled !== 0n ? "-" : "";
  return fractionText
    ? `${sign}${integerText}${decimalSeparator}${fractionText}`
    : `${sign}${integerText}`;
}

/**
 * Format a token balance string with the given number of decimal places.
 * Uses BigInt decimal arithmetic so large Stellar balances keep full precision.
 */
export function formatTokenBalance(
  balance: string | number,
  decimals = 7,
  displayDecimals = 2
): string {
  const parsed = parseDecimal(balance);
  if (!parsed) return "0";
  return formatDecimal(parsed, decimals, displayDecimals, "en-US", 0);
}

export function formatTokenAmount(
  amount: string | number,
  tokenCode = "LEARN",
  options?: {
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  }
): string {
  const parsed = parseDecimal(amount);
  if (!parsed) return "";

  const maximumFractionDigits = Math.max(
    0,
    Math.trunc(options?.maximumFractionDigits ?? 2)
  );
  const minimumFractionDigits = Math.max(
    0,
    Math.trunc(options?.minimumFractionDigits ?? 0)
  );
  const formatted = formatDecimal(
    parsed,
    0,
    maximumFractionDigits,
    options?.locale ?? "en-US",
    minimumFractionDigits
  );

  return tokenCode ? `${formatted} ${tokenCode}` : formatted;
}

/**
 * Format a date string or Date to a human-readable format, e.g. "Jan 15, 2024".
 */
export function formatDate(
  date: string | number | Date,
  options?: { timeZone?: string; locale?: string }
): string {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(options?.locale ?? "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: options?.timeZone,
  }).format(d);
}

/**
 * Format a date string or Date to a human-readable date + time, e.g.
 * "Jan 15, 2024, 2:30 PM".
 */
export function formatDateTime(
  date: string | number | Date,
  options?: { timeZone?: string; locale?: string }
): string {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(options?.locale ?? "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: options?.timeZone,
  }).format(d);
}

/**
 * Format a timestamp as a relative time (e.g. "5 minutes ago", "in 3 days"),
 * falling back to the full date for anything older than a week.
 */
export function formatRelativeTime(
  date: string | number | Date,
  options?: { locale?: string; timeZone?: string }
): string {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return "";

  const seconds = Math.round((d.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(seconds);

  if (absSeconds < 60) return "Just now";

  const rtf = new Intl.RelativeTimeFormat(options?.locale ?? "en-US", {
    numeric: "auto",
  });

  const divisions: { amount: number; unit: Intl.RelativeTimeFormatUnit }[] = [
    { amount: 60, unit: "seconds" },
    { amount: 60, unit: "minutes" },
    { amount: 24, unit: "hours" },
    { amount: 7, unit: "days" },
  ];

  let duration = seconds;
  for (const division of divisions) {
    if (Math.abs(duration) < division.amount) {
      return rtf.format(Math.round(duration), division.unit);
    }
    duration /= division.amount;
  }

  return formatDate(d, options);
}

/**
 * Format minutes into a human-readable duration string, e.g. "2h 15m".
 */
export function formatDuration(minutes: number): string {
  if (!isFinite(minutes) || minutes < 0) return "0m";
  const totalMinutes = Math.round(minutes);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const remainingMinutes = totalMinutes % 60;
  const parts = [
    days > 0 ? `${days}d` : "",
    hours > 0 ? `${hours}h` : "",
    remainingMinutes > 0 ? `${remainingMinutes}m` : "",
  ].filter(Boolean);
  return parts.join(" ") || "0m";
}

/**
 * Format a number with commas (e.g. 1,234).
 */
export function formatNumber(
  num: number,
  options?: { locale?: string; maximumFractionDigits?: number }
): string {
  if (!isFinite(num)) return "";
  return num.toLocaleString(options?.locale ?? "en-US", {
    maximumFractionDigits: options?.maximumFractionDigits,
  });
}

/**
 * Format a number in compact notation, e.g. 1234 -> "1.2K", 2_500_000 -> "2.5M".
 */
export function formatCompactNumber(
  num: number,
  options?: { locale?: string; maximumFractionDigits?: number }
): string {
  if (!isFinite(num)) return "";
  return new Intl.NumberFormat(options?.locale ?? "en-US", {
    notation: "compact",
    maximumFractionDigits: options?.maximumFractionDigits ?? 1,
  }).format(num);
}

/**
 * Format a ratio (0-1) as a percentage, e.g. 0.256 -> "25.6%". Pass
 * `{ isPercentValue: true }` when the input is already in percent units.
 */
export function formatPercent(
  value: number,
  options?: {
    locale?: string;
    maximumFractionDigits?: number;
    isPercentValue?: boolean;
  }
): string {
  if (!isFinite(value)) return "";
  const ratio = options?.isPercentValue ? value / 100 : value;
  return new Intl.NumberFormat(options?.locale ?? "en-US", {
    style: "percent",
    maximumFractionDigits: options?.maximumFractionDigits ?? 1,
  }).format(ratio);
}

/**
 * Capitalize the first letter of a string.
 */
export function capitalize(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Truncate text to a maximum length, appending an ellipsis when truncated.
 */
export function truncate(
  text: string,
  maxLength: number,
  suffix = "..."
): string {
  if (!text) return "";
  if (!Number.isFinite(maxLength) || maxLength <= 0) return "";
  if (text.length <= maxLength) return text;

  const limit = Math.floor(maxLength);
  const truncatedSuffix = suffix.slice(0, limit);
  const contentLength = limit - truncatedSuffix.length;
  return `${text.slice(0, contentLength).trimEnd()}${truncatedSuffix}`;
}

/**
 * Pluralize a word based on a count, e.g. pluralize(1, "item") -> "1 item",
 * pluralize(3, "item") -> "3 items". Accepts an optional explicit plural form
 * for irregular words.
 */
export function pluralize(
  count: number,
  singular: string,
  plural?: string
): string {
  const word = count === 1 ? singular : (plural ?? `${singular}s`);
  return `${formatNumber(count)} ${word}`;
}

/**
 * Convert a string into a URL-friendly slug, e.g. "Hello, World!" -> "hello-world".
 */
export function slugify(text: string): string {
  if (!text) return "";
  return text
    .toString()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Format a numeric value as USD currency, e.g. formatUSD(1234.5) -> "$1,234.50".
 */
export function formatUSD(
  value: number,
  options?: { locale?: string }
): string {
  return formatCurrency(value, "USD", options);
}

/**
 * Format a numeric value as currency in the given ISO 4217 currency code.
 */
export function formatCurrency(
  value: number,
  currency = "USD",
  options?: {
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  }
): string {
  if (!isFinite(value)) return "";
  return new Intl.NumberFormat(options?.locale ?? "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: options?.minimumFractionDigits,
    maximumFractionDigits: options?.maximumFractionDigits,
  }).format(value);
}

/**
 * Format a price value, using more decimal places for very small amounts
 * (e.g. sub-cent token prices) and standard currency formatting otherwise.
 */
export function formatPrice(
  value: number,
  currency = "USD",
  options?: { locale?: string }
): string {
  if (!isFinite(value)) return "";
  if (value > 0 && value < 0.01) {
    return formatCurrency(value, currency, {
      ...options,
      minimumFractionDigits: 2,
      maximumFractionDigits: 6,
    });
  }
  return formatCurrency(value, currency, options);
}
