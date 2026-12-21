import QRCode from 'qrcode';

export const DONATION_RECIPIENT = 'Gesellschaft für Dialog BW e.V.';
export const DONATION_IBAN = 'DE56600501010002265647';
export const DONATION_IBAN_FORMATTED = 'DE56 6005 0101 0002 2656 47';
export const DONATION_BANK = 'BW-Bank';
export const DEFAULT_DONATION_AMOUNT = 25;
export const DEFAULT_DONATION_PURPOSE = 'Spende Dialogarbeit GfD BW';

export interface GiroCodeOptions {
  amount?: number | null;
  purpose?: string;
}

/**
 * Builds an EPC069-12 v2.1 compliant SEPA Credit Transfer (GiroCode) payload.
 * Uses Version 002 (BIC optional within EEA) and UTF-8 character set (1).
 */
export function buildEpcPayload({ amount, purpose }: GiroCodeOptions = {}): string {
  const validAmount =
    typeof amount === 'number' && Number.isFinite(amount) && amount >= 0.01 && amount <= 999999999.99
      ? `EUR${amount.toFixed(2)}`
      : '';

  const sanitizedPurpose = (purpose ?? DEFAULT_DONATION_PURPOSE)
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 140) || DEFAULT_DONATION_PURPOSE;

  return [
    'BCD', // Service Tag
    '002', // Version (BIC optional in EEA)
    '1', // Character set: 1 = UTF-8
    'SCT', // Identification: SEPA Credit Transfer
    '', // BIC (optional in Version 002)
    DONATION_RECIPIENT, // Beneficiary Name (max 70 chars)
    DONATION_IBAN, // Beneficiary Account (IBAN without spaces)
    validAmount, // Amount (EUR12.34 or empty)
    '', // Purpose code (optional)
    '', // Structured Reference (empty when using unstructured text)
    sanitizedPurpose, // Unstructured Remittance Information (max 140 chars)
  ].join('\n');
}

/**
 * Generates an accessible SVG string for a GiroCode (Error Correction Level M per EPC069-12).
 */
export async function renderGiroCodeSvg(options: GiroCodeOptions = {}): Promise<string> {
  const payload = buildEpcPayload(options);
  const amountLabel =
    typeof options.amount === 'number' && Number.isFinite(options.amount) && options.amount >= 0.01
      ? ` über ${new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(options.amount)}`
      : '';
  const ariaLabel = `GiroCode SEPA-QR-Code für Überweisung an ${DONATION_RECIPIENT}${amountLabel}`;

  const rawSvg = await QRCode.toString(payload, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });

  return rawSvg.replace(
    '<svg ',
    `<svg role="img" aria-label="${ariaLabel.replace(/"/g, '&quot;')}" class="w-full h-full block" `
  );
}
