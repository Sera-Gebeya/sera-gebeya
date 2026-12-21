import { z } from 'zod';

export const VERIFICATION_STATUSES = ['UNSUBMITTED', 'PENDING', 'VERIFIED', 'REJECTED'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-500', '500+'] as const;
export type CompanySize = (typeof COMPANY_SIZES)[number];

export const INDUSTRIES = [
  'TECHNOLOGY',
  'FINANCE',
  'TELECOM',
  'HEALTH',
  'EDUCATION',
  'MANUFACTURING',
  'CONSTRUCTION',
  'LOGISTICS',
  'AGRICULTURE',
  'HOSPITALITY',
  'RETAIL',
  'NGO',
  'GOVERNMENT',
  'OTHER',
] as const;
export type Industry = (typeof INDUSTRIES)[number];

/**
 * Ethiopian mobile numbers: 09…, 07…, 9…, 7…, +2519…, 2519… (spaces and dashes allowed).
 * Normalised to +2519XXXXXXXX / +2517XXXXXXXX.
 */
export function normalizeEthiopianPhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, '');
  const m = digits.match(/^(?:\+?251|0)?([79]\d{8})$/);
  return m ? `+251${m[1]}` : null;
}

const phone = z
  .string()
  .trim()
  .min(1, 'Enter a phone number')
  .transform((v, ctx) => {
    const normalized = normalizeEthiopianPhone(v);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter an Ethiopian mobile number, e.g. 0911 234 567',
      });
      return z.NEVER;
    }
    return normalized;
  });

const website = z
  .string()
  .trim()
  .max(200)
  .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
  .refine(
    (v) => v === '' || /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}$/i.test(v),
    'Enter a valid website, e.g. gebetalabs.com',
  )
  .transform((v) => (v === '' ? null : v));

/** Step 1 of the wizard. */
export const companyBasicsSchema = z.object({
  name: z.string().trim().min(2, 'Enter the company name').max(120),
  industry: z.enum(INDUSTRIES, { errorMap: () => ({ message: 'Choose an industry' }) }),
  size: z.enum(COMPANY_SIZES, { errorMap: () => ({ message: 'Choose a size' }) }),
  location: z.string().trim().min(2, 'Enter the city').max(80),
  website: website.optional().default(''),
});

/** Step 2. */
export const companyAboutSchema = z.object({
  description: z
    .string()
    .trim()
    .min(40, 'Write at least 40 characters so candidates know what you do')
    .max(1000, 'Keep it under 1,000 characters'),
});

/** Step 3. */
export const companyVerificationSchema = z.object({
  tinOrRegNo: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .refine((v) => /^\d{10}$/.test(v), 'A TIN has 10 digits'),
  contactName: z.string().trim().min(2, 'Enter the contact person’s name').max(120),
  contactPhone: phone,
});

/** Create or update a company: all three steps together. */
export const companyInputSchema = companyBasicsSchema
  .merge(companyAboutSchema)
  .merge(companyVerificationSchema);
export type CompanyInput = z.input<typeof companyInputSchema>;

export const rejectCompanySchema = z.object({
  reason: z.string().trim().min(10, 'Tell the employer what to fix (at least 10 characters)').max(500),
});

export const adminCompaniesQuery = z.object({
  status: z.enum(VERIFICATION_STATUSES).default('PENDING'),
});

/** The employer's own view of their company. */
export interface OwnCompany {
  id: string;
  name: string;
  slug: string;
  industry: Industry | null;
  size: CompanySize | null;
  location: string | null;
  website: string | null;
  description: string | null;
  tinOrRegNo: string | null;
  contactName: string | null;
  contactPhone: string | null;
  verificationStatus: VerificationStatus;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  verifiedAt: string | null;
}

/** What an admin sees in the queue. */
export interface AdminCompany extends OwnCompany {
  createdAt: string;
  owner: { name: string; email: string } | null;
}

/** What anyone can see, for verified companies only. No TIN, phone or contact. */
export interface PublicCompany {
  name: string;
  slug: string;
  industry: Industry | null;
  size: CompanySize | null;
  location: string | null;
  website: string | null;
  description: string | null;
  verifiedAt: string | null;
}
