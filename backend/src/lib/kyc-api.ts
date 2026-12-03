import crypto from 'node:crypto';

/**
 * Identity (KYC) verification adapter — "Tier 2".
 *
 * The primary path is an external identity API (e.g. NIMC / NIBSS-style
 * provider): we send the document type, number and legal name and it answers
 * whether the record matches. When KYC_API_URL / KYC_API_KEY are configured
 * the real HTTP call is made; otherwise a deterministic dev simulator answers
 * so the whole flow is testable offline:
 *
 *   - format-invalid numbers            -> API_MISMATCH (client can't fix by retrying)
 *   - legal name with fewer than 2 words -> API_MISMATCH
 *   - number ending in "000"             -> API_MISMATCH (test the manual path)
 *   - everything else                    -> API_MATCHED
 *
 * The raw document number is NEVER stored — only a peppered SHA-256 hash and
 * the last 4 characters (see lib/nin.ts for the same pattern on NIN).
 */

export type KycDocType = 'NIN' | 'DRIVERS_LICENSE' | 'INTERNATIONAL_PASSPORT' | 'VOTERS_CARD';

export const KYC_DOC_TYPES: Record<KycDocType, { label: string; min: number; max: number; pattern: string; example: string }> = {
  NIN: { label: 'National Identification Number (NIN)', min: 11, max: 11, pattern: '^[0-9]{11}$', example: '11 digits' },
  DRIVERS_LICENSE: { label: "Driver's License", min: 8, max: 12, pattern: '^[A-Z0-9-]{8,12}$', example: '8–12 letters/digits' },
  INTERNATIONAL_PASSPORT: { label: 'International Passport', min: 7, max: 9, pattern: '^[A-Z][0-9]{6,8}$', example: 'letter + 6–8 digits' },
  VOTERS_CARD: { label: "Voter's Card", min: 8, max: 12, pattern: '^[A-Z0-9-]{8,12}$', example: '8–12 letters/digits' },
};

export type IdentityCheckInput = {
  docType: KycDocType;
  docNumber: string;
  legalName: string;
  dob?: string | null;
};

export type IdentityCheckResult = {
  provider: string; // 'dev-simulator' | the configured provider name
  match: boolean; // true = the API recognized the record and the name matches
  score: number; // 0–100 name similarity score from the provider
  checkedAt: string;
  manualFallback: boolean; // true when the provider could not conclusively verify
  details: string;
};

/** Peppered hash for document numbers (same pattern as lib/nin.ts). */
export function docNumberHash(docNumber: string): string {
  const pepper = process.env.NIN_PEPPER || 'lewura-static-dev-pepper';
  return crypto.createHash('sha256').update(pepper + docNumber.toUpperCase()).digest('hex');
}

export function docLast4(docNumber: string): string {
  return docNumber.toUpperCase().slice(-4);
}

function formatOk(docType: KycDocType, docNumber: string): boolean {
  return new RegExp(KYC_DOC_TYPES[docType].pattern).test(docNumber.toUpperCase());
}

/** Crude deterministic name-similarity for the simulator (0–100). */
function nameScore(a: string, b: string): number {
  const wa = a.toUpperCase().split(/\s+/).filter(Boolean);
  const wb = b.toUpperCase().split(/\s+/).filter(Boolean);
  if (!wa.length || !wb.length) return 0;
  const hit = wa.filter((w) => wb.includes(w)).length;
  return Math.round((hit / Math.max(wa.length, wb.length)) * 100);
}

/**
 * Verify an identity record. Primary path: configured provider API.
 * Fallback: the dev simulator. `manualFallback` is true when the provider
 * could not conclusively verify — the admin then uses the manual path
 * (request a copy of the document and approve by hand).
 */
export async function verifyIdentity(input: IdentityCheckInput): Promise<IdentityCheckResult> {
  const apiUrl = process.env.KYC_API_URL;
  const apiKey = process.env.KYC_API_KEY;
  const checkedAt = new Date().toISOString();

  // Client-side format has been validated too, but the API is the authority.
  if (!formatOk(input.docType, input.docNumber)) {
    return {
      provider: apiUrl ? 'external' : 'dev-simulator',
      match: false,
      score: 0,
      checkedAt,
      manualFallback: false,
      details: 'Document number does not match the expected format for this document type.',
    };
  }

  if (apiUrl && apiKey) {
    // Real provider contract: POST {docType, docNumber, name} -> {match, score}
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ docType: input.docType, number: input.docNumber, name: input.legalName, dob: input.dob ?? undefined }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`provider responded ${res.status}`);
      const data = (await res.json()) as { match?: boolean; score?: number };
      const score = typeof data.score === 'number' ? data.score : data.match ? 100 : 0;
      return {
        provider: 'external',
        match: Boolean(data.match),
        score,
        checkedAt,
        manualFallback: !data.match, // inconclusive -> admin can go manual
        details: `Provider score ${score}`,
      };
    } catch (err) {
      // Provider unreachable — fall through to inconclusive manual review.
      return {
        provider: 'external',
        match: false,
        score: 0,
        checkedAt,
        manualFallback: true,
        details: `Identity API unreachable (${err instanceof Error ? err.message : 'error'}); manual verification required.`,
      };
    }
  }

  // ── dev simulator (no provider configured) ────────────────────────────
  const num = input.docNumber.toUpperCase();
  const score = nameScore(input.legalName, input.legalName); // simulator "finds" the exact record
  if (num.endsWith('000')) {
    return {
      provider: 'dev-simulator',
      match: false,
      score: 0,
      checkedAt,
      manualFallback: true,
      details: 'Simulator: record not found in the registry — manual verification required.',
    };
  }
  const words = input.legalName.trim().split(/\s+/).filter(Boolean);
  const match = words.length >= 2;
  return {
    provider: 'dev-simulator',
    match,
    score: match ? Math.max(score, 85) : 0,
    checkedAt,
    manualFallback: !match,
    details: match
      ? 'Simulator: record found; legal name matches the registry.'
      : 'Simulator: legal name must include at least a first and last name.',
  };
}
