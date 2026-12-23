export type Parsed =
  | { kind: 'logged'; amount: string; merchant: string; out: boolean }
  | { kind: 'ignored'; why: string }
  | { kind: 'missed'; why: string };

const OTP = /\b(otp|one[- ]time password|verification code|passcode)\b/i;
const PROMO = /\b(offer|cashback|sale|discount|pre-?approved|apply now|hurry|win\b|congratulations|loan of)\b/i;
const MONEY = /(₹|rs\.?|inr|\$|usd|€|eur|£|gbp|aed)\s*([\d,]+(?:\.\d{1,2})?)/i;
const OUT = /\b(debited|spent|paid|sent|withdrawn|purchase|charged)\b/i;
const IN = /\b(credited|received|deposited|refund(?:ed)?)\b/i;
const SYMBOL: Record<string, string> = { rs: '₹', inr: '₹', usd: '$', eur: '€', gbp: '£', aed: 'AED ' };

/** A small cousin of Tally's pipeline: filter first, then amount, direction and merchant. */
export function parseSms(text: string): Parsed {
  if (!text.trim()) return { kind: 'missed', why: 'Type or paste a message to begin.' };
  if (OTP.test(text)) return { kind: 'ignored', why: 'This is a one-time password, not a payment.' };
  const isOut = text.search(OUT), isIn = text.search(IN);
  if (PROMO.test(text) && isOut < 0) return { kind: 'ignored', why: 'This is an advert, not a payment.' };
  const money = MONEY.exec(text);
  if (!money) return { kind: 'missed', why: 'No amount with a currency found.' };
  if (isOut < 0 && isIn < 0) return { kind: 'missed', why: 'Found an amount, but nothing says it moved.' };
  const out = isOut >= 0 && (isIn < 0 || isOut < isIn);
  const cur = money[1].toLowerCase().replace('.', '');
  const who = (out ? /\b(?:to|at|towards|for)\s+(?:vpa\s+)?([A-Za-z][\w&.'@-]*(?:\s+[A-Z][\w&.'-]*){0,3})/ : /\b(?:from|by)\s+(?:vpa\s+)?([A-Za-z][\w&.'@-]*(?:\s+[A-Z][\w&.'-]*){0,3})/).exec(text);
  const merchant = (who?.[1] ?? 'Unknown').replace(/@.*$/, '').replace(/[.\s]+$/, '').toLowerCase().replace(/(^|\s)\w/g, (c) => c.toUpperCase());
  return { kind: 'logged', amount: (SYMBOL[cur] ?? money[1]) + money[2].replace(/\.00$/, ''), merchant, out };
}
