import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { Prisma } from '@prisma/client';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../lib/session.js';
import {
  KYC_DOC_TYPES,
  docLast4,
  docNumberHash,
  verifyIdentity,
  type KycDocType,
} from '../lib/kyc-api.js';

/**
 * KYC ("Tier 2") routes.
 *
 * Tier 1 = signed up, no identity check yet — free to browse, book-request
 * etc., but three gates need Tier 2:
 *   - hosts cannot submit a listing for review,
 *   - agents cannot promote a property,
 *   - guests cannot pay for a booking,
 * and bank/payout details require Tier 2 as well.
 *
 * Identity flow: user picks a document type (NIN / driver's licence /
 * international passport / voter's card), enters the number and the legal
 * name; we call the identity API (lib/kyc-api.ts — primary path, dev
 * simulator without config). API-matched submissions wait for an admin to
 * approve; inconclusive ones land in MANUAL_REVIEW where the admin may ask
 * for a copy of the document. Every NEW submission (including changes to an
 * approved identity) is a fresh pending row — the previously approved
 * identity stays published until an admin approves the change.
 *
 * Bank accounts follow the same pattern: submit -> admin approves -> becomes
 * the published payout account (used by the Flutterwave payout path).
 */

export const kycRoutes = Router();

const kycLimiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: true, legacyHeaders: false });

const docTypeSchema = z.enum(['NIN', 'DRIVERS_LICENSE', 'INTERNATIONAL_PASSPORT', 'VOTERS_CARD']);

const identitySchema = z.object({
  docType: docTypeSchema,
  docNumber: z.string().trim().min(6).max(20),
  legalName: z.string().trim().min(3).max(80),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
});

const bankSchema = z.object({
  bankName: z.string().trim().min(2).max(60),
  bankCode: z.string().trim().min(2).max(10).optional(),
  accountNumber: z.string().trim().regex(/^[0-9]{10}$/, 'Nigerian bank accounts are 10 digits'),
  accountName: z.string().trim().min(3).max(80),
});

function publishedIdentity(u: {
  kycDocType: string | null;
  kycDocLast4: string | null;
  kycLegalName: string | null;
  kycVerifiedAt: Date | null;
}) {
  return u.kycVerifiedAt && u.kycDocType
    ? { docType: u.kycDocType, docLast4: u.kycDocLast4, legalName: u.kycLegalName, verifiedAt: u.kycVerifiedAt }
    : null;
}

// ── user endpoints ─────────────────────────────────────────────────────────

kycRoutes.get('/api/kyc/me', requireAuth, async (req, res, next) => {
  try {
    const u = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        kycTier: true, kycStatus: true, kycDocType: true, kycDocLast4: true,
        kycLegalName: true, kycVerifiedAt: true,
      },
    });
    if (!u) throw new ApiError(404, 'NOT_FOUND', 'User not found');
    const [pending, pendingBank, publishedBank] = await Promise.all([
      prisma.kycSubmission.findFirst({
        where: { userId: req.user!.id, status: { in: ['PENDING_API', 'API_MATCHED', 'API_MISMATCH', 'MANUAL_REVIEW'] } },
        orderBy: { createdAt: 'desc' },
        select: { id: true, docType: true, docLast4: true, legalName: true, status: true, documentRequested: true, docCopyName: true, reviewerNote: true, createdAt: true },
      }),
      prisma.bankAccount.findFirst({
        where: { userId: req.user!.id, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        select: { id: true, bankName: true, accountNumber: true, accountName: true, createdAt: true },
      }),
      prisma.bankAccount.findFirst({
        where: { userId: req.user!.id, status: 'APPROVED', isPublished: true },
        orderBy: { reviewedAt: 'desc' },
        select: { id: true, bankName: true, accountNumber: true, accountName: true, reviewedAt: true },
      }),
    ]);
    res.json({
      tier: u.kycTier,
      status: u.kycStatus,
      identity: publishedIdentity(u),
      pending: pending
        ? { ...pending, docTypeLabel: KYC_DOC_TYPES[pending.docType as KycDocType]?.label ?? pending.docType }
        : null,
      bank: publishedBank
        ? { ...publishedBank, accountMasked: `••••${publishedBank.accountNumber.slice(-4)}`, accountNumber: undefined }
        : null,
      pendingBank: pendingBank
        ? { ...pendingBank, accountMasked: `••••${pendingBank.accountNumber.slice(-4)}`, accountNumber: undefined }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

kycRoutes.post('/api/kyc/identity', kycLimiter, requireAuth, async (req, res, next) => {
  try {
    const input = identitySchema.parse(req.body);
    const docType = input.docType as KycDocType;
    const spec = KYC_DOC_TYPES[docType];
    if (!new RegExp(spec.pattern).test(input.docNumber.toUpperCase())) {
      throw new ApiError(400, 'BAD_DOC_NUMBER', `${spec.label} must be ${spec.example}`);
    }
    const hash = docNumberHash(input.docNumber);
    // Same document already approved? Nothing to do.
    const existingApproved = await prisma.kycSubmission.findFirst({
      where: { userId: req.user!.id, docNumberHash: hash, status: 'APPROVED' },
      select: { id: true },
    });
    if (existingApproved) {
      res.json({ ok: true, status: 'APPROVED', message: 'This document is already verified on your account.' });
      return;
    }
    // Duplicate pending submission for the same document? Update it instead of stacking rows.
    const pendingSame = await prisma.kycSubmission.findFirst({
      where: { userId: req.user!.id, docNumberHash: hash, status: { in: ['PENDING_API', 'API_MATCHED', 'MANUAL_REVIEW'] } },
      orderBy: { createdAt: 'desc' },
    });

    // No simulated identity matching: with an identity provider configured
    // (KYC_API_URL) the record is checked live; without one every submission
    // goes to a human admin (MANUAL_REVIEW) — nothing auto-approves.
    let status: 'API_MATCHED' | 'MANUAL_REVIEW';
    let apiResult: Prisma.InputJsonValue;
    if (process.env.KYC_API_URL) {
      const check = await verifyIdentity({
        docType,
        docNumber: input.docNumber.toUpperCase(),
        legalName: input.legalName,
        dob: input.dob || null,
      });
      status = check.match ? 'API_MATCHED' : 'MANUAL_REVIEW';
      apiResult = check as unknown as Prisma.InputJsonValue;
    } else {
      status = 'MANUAL_REVIEW';
      apiResult = { provider: 'manual-review', note: 'No identity provider configured — reviewed by an admin' } as Prisma.InputJsonValue;
    }

    const submission = pendingSame
      ? await prisma.kycSubmission.update({
          where: { id: pendingSame.id },
          data: {
            docType, legalName: input.legalName, dob: input.dob || null,
            status, apiResult,
          },
        })
      : await prisma.kycSubmission.create({
          data: {
            userId: req.user!.id,
            docType,
            docNumberHash: hash,
            docLast4: docLast4(input.docNumber),
            legalName: input.legalName,
            dob: input.dob || null,
            status,
            apiResult,
          },
        });
    await prisma.user.update({ where: { id: req.user!.id }, data: { kycStatus: 'PENDING' } });
    res.status(201).json({
      ok: true,
      status,
      provider: status === 'API_MATCHED' ? 'external' : 'manual-review',
      message:
        status === 'API_MATCHED'
          ? 'The identity provider matched your record. An admin will approve it shortly.'
          : 'Our team reviews every submission. An admin will check your document and approve it — you may be asked to upload a copy.',
      submissionId: submission.id,
    });
  } catch (err) {
    next(err);
  }
});

// Attach (or replace) the document copy on a submission — used for the
// manual review path after an admin requests it. Bulk storage goes through
// the R2 presign flow; this records the stored file reference.
kycRoutes.post('/api/kyc/identity/:id/document', kycLimiter, requireAuth, async (req, res, next) => {
  try {
    const id = z.string().cuid().parse(req.params.id);
    const { fileName } = z.object({ fileName: z.string().trim().min(3).max(120) }).parse(req.body);
    const sub = await prisma.kycSubmission.findUnique({ where: { id } });
    if (!sub || sub.userId !== req.user!.id) throw new ApiError(404, 'NOT_FOUND', 'Submission not found');
    if (sub.status === 'APPROVED' || sub.status === 'REJECTED') {
      throw new ApiError(409, 'FINAL_STATE', 'This submission is already closed');
    }
    await prisma.kycSubmission.update({
      where: { id },
      data: { docCopyName: fileName, documentRequested: sub.documentRequested },
    });
    res.json({ ok: true, message: 'Document copy attached. Our team will complete the manual verification.' });
  } catch (err) {
    next(err);
  }
});

// Bank details — requires Tier 2. Every add/change is a pending row; the
// latest APPROVED row stays the published payout account until an admin
// approves the change.
kycRoutes.post('/api/kyc/bank', kycLimiter, requireAuth, async (req, res, next) => {
  try {
    const input = bankSchema.parse(req.body);
    const u = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { kycTier: true } });
    if (!u || u.kycTier < 2) {
      throw new ApiError(403, 'KYC_REQUIRED', 'Verify your identity (Tier 2) before adding payout bank details');
    }
    const duplicate = await prisma.bankAccount.findFirst({
      where: { userId: req.user!.id, accountNumber: input.accountNumber, bankName: input.bankName, status: 'PENDING' },
      select: { id: true },
    });
    if (duplicate) {
      res.json({ ok: true, status: 'PENDING', message: 'These bank details are already awaiting approval.' });
      return;
    }
    const row = await prisma.bankAccount.create({
      data: {
        userId: req.user!.id,
        bankName: input.bankName,
        bankCode: input.bankCode || null,
        accountNumber: input.accountNumber,
        accountName: input.accountName,
      },
    });
    res.status(201).json({
      ok: true,
      status: 'PENDING',
      id: row.id,
      message: 'Bank details submitted. They go live once an admin approves them.',
    });
  } catch (err) {
    next(err);
  }
});

// ── admin review ───────────────────────────────────────────────────────────

kycRoutes.get('/api/admin/kyc', requireAdmin, async (req, res, next) => {
  try {
    const status = String(req.query.status || '');
    const rows = await prisma.kycSubmission.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { email: true, firstName: true, lastName: true, kycTier: true, kycStatus: true } },
      },
    });
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        docType: r.docType,
        docTypeLabel: KYC_DOC_TYPES[r.docType as KycDocType]?.label ?? r.docType,
        docLast4: r.docLast4,
        legalName: r.legalName,
        status: r.status,
        apiResult: r.apiResult,
        docCopyName: r.docCopyName,
        documentRequested: r.documentRequested,
        reviewerNote: r.reviewerNote,
        createdAt: r.createdAt,
        user: {
          email: r.user.email,
          name: [r.user.firstName, r.user.lastName].filter(Boolean).join(' ') || r.user.email,
          tier: r.user.kycTier,
        },
      })),
    });
  } catch (err) {
    next(err);
  }
});

kycRoutes.get('/api/admin/bank-accounts', requireAdmin, async (req, res, next) => {
  try {
    const status = String(req.query.status || '');
    const rows = await prisma.bankAccount.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { email: true, firstName: true, lastName: true, kycTier: true } } },
    });
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        bankName: r.bankName,
        accountMasked: `••••${r.accountNumber.slice(-4)}`,
        accountName: r.accountName,
        status: r.status,
        isPublished: r.isPublished,
        createdAt: r.createdAt,
        user: {
          email: r.user.email,
          name: [r.user.firstName, r.user.lastName].filter(Boolean).join(' ') || r.user.email,
          tier: r.user.kycTier,
        },
      })),
    });
  } catch (err) {
    next(err);
  }
});

function parseAdminId(req: Request): string {
  return z.string().cuid().parse(req.params.id);
}

kycRoutes.post('/api/admin/kyc/:id/approve', requireAdmin, async (req, res, next) => {
  try {
    const id = parseAdminId(req);
    const note = String(req.body?.note ?? '').slice(0, 300);
    const sub = await prisma.kycSubmission.findUnique({ where: { id } });
    if (!sub) throw new ApiError(404, 'NOT_FOUND', 'Submission not found');
    if (sub.status === 'REJECTED') throw new ApiError(409, 'FINAL_STATE', 'Submission was rejected');
    await prisma.$transaction(async (tx) => {
      await tx.kycSubmission.update({
        where: { id },
        data: { status: 'APPROVED', reviewedBy: req.user!.id, reviewedAt: new Date(), reviewerNote: note || null },
      });
      // Publish the approved identity on the user (Tier 2). Later submissions
      // only replace it when THEY are approved.
      await tx.user.update({
        where: { id: sub.userId },
        data: {
          kycTier: 2,
          kycStatus: 'VERIFIED',
          kycDocType: sub.docType,
          kycDocLast4: sub.docLast4,
          kycLegalName: sub.legalName,
          kycVerifiedAt: new Date(),
        },
      });
    });
    res.json({ ok: true, message: 'Identity approved — user is now Tier 2.' });
  } catch (err) {
    next(err);
  }
});

kycRoutes.post('/api/admin/kyc/:id/reject', requireAdmin, async (req, res, next) => {
  try {
    const id = parseAdminId(req);
    const note = String(req.body?.note ?? '').slice(0, 300);
    if (!note) throw new ApiError(400, 'NOTE_REQUIRED', 'A short reason is required when rejecting');
    const sub = await prisma.kycSubmission.findUnique({ where: { id } });
    if (!sub) throw new ApiError(404, 'NOT_FOUND', 'Submission not found');
    const stillPending = await prisma.kycSubmission.count({
      where: { userId: sub.userId, status: { in: ['PENDING_API', 'API_MATCHED', 'MANUAL_REVIEW'] } },
    });
    await prisma.$transaction(async (tx) => {
      await tx.kycSubmission.update({
        where: { id },
        data: { status: 'REJECTED', reviewedBy: req.user!.id, reviewedAt: new Date(), reviewerNote: note },
      });
      if (stillPending <= 1) {
        const approved = await tx.kycSubmission.findFirst({ where: { userId: sub.userId, status: 'APPROVED' }, select: { id: true } });
        await tx.user.update({
          where: { id: sub.userId },
          data: approved ? { kycStatus: 'VERIFIED' } : { kycStatus: 'NONE' },
        });
      }
    });
    res.json({ ok: true, message: 'Submission rejected with a note for the user.' });
  } catch (err) {
    next(err);
  }
});

// Manual path: ask the user for a copy of the document.
kycRoutes.post('/api/admin/kyc/:id/request-document', requireAdmin, async (req, res, next) => {
  try {
    const id = parseAdminId(req);
    const sub = await prisma.kycSubmission.findUnique({ where: { id } });
    if (!sub) throw new ApiError(404, 'NOT_FOUND', 'Submission not found');
    await prisma.kycSubmission.update({
      where: { id },
      data: { documentRequested: true, status: sub.status === 'PENDING_API' ? 'MANUAL_REVIEW' : sub.status },
    });
    res.json({ ok: true, message: 'User will be asked to upload a copy of the document.' });
  } catch (err) {
    next(err);
  }
});

kycRoutes.post('/api/admin/bank-accounts/:id/approve', requireAdmin, async (req, res, next) => {
  try {
    const id = parseAdminId(req);
    const row = await prisma.bankAccount.findUnique({ where: { id } });
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Bank account not found');
    await prisma.$transaction(async (tx) => {
      await tx.bankAccount.updateMany({ where: { userId: row.userId, isPublished: true }, data: { isPublished: false } });
      await tx.bankAccount.update({
        where: { id },
        data: { status: 'APPROVED', isPublished: true, reviewedAt: new Date(), reviewedBy: req.user!.id },
      });
    });
    res.json({ ok: true, message: 'Bank account approved and published for payouts.' });
  } catch (err) {
    next(err);
  }
});

kycRoutes.post('/api/admin/bank-accounts/:id/reject', requireAdmin, async (req, res, next) => {
  try {
    const id = parseAdminId(req);
    const note = String(req.body?.note ?? '').slice(0, 300);
    if (!note) throw new ApiError(400, 'NOTE_REQUIRED', 'A short reason is required when rejecting');
    const row = await prisma.bankAccount.findUnique({ where: { id } });
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Bank account not found');
    await prisma.bankAccount.update({
      where: { id },
      data: { status: 'REJECTED', reviewerNote: note, reviewedAt: new Date(), reviewedBy: req.user!.id },
    });
    res.json({ ok: true, message: 'Bank account rejected with a note for the user.' });
  } catch (err) {
    next(err);
  }
});
