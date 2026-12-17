import { z } from 'npm:zod@3';

const text = (max: number) => z.string().trim().min(1, 'This field is required.').max(max);
const email = text(255).email('Enter a valid email address.');
export const PRICING_TITLE = 'HESS Discount Pricing Structure';

// Keep client and server schemas aligned; comments alone are optional.
export const partnerApplicationSchema = z.object({
  companyName: text(200).min(2),
  shortDescription: text(300).min(10),
  description: text(5000),
  websiteUrl: text(300).refine((value) => {
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.');
    } catch { return false; }
  }, 'Enter a valid website address.'),
  categories: z.array(text(60)).min(1, 'Enter at least one category.').max(8),
  requestedLevel: z.enum(['contract_partner', 'affiliate', 'unsure']),
  submitterName: text(120).min(2),
  submitterTitle: text(120),
  submitterEmail: email,
  submitterPhone: text(40),
  contacts: z.array(z.object({ name: text(120), title: text(120), email, phone: text(40) }))
    .min(1, 'Add at least one complete partner contact.').max(5),
  documents: z.array(z.object({ title: text(160), description: z.string().trim().max(300) }))
    .min(2, 'Upload pricing and at least one additional resource.').max(5)
    .superRefine((documents, ctx) => {
      if (documents.filter((document) => document.title === PRICING_TITLE).length !== 1) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Upload the HESS Discount Pricing Structure document.' });
      }
      if (!documents.some((document) => document.title !== PRICING_TITLE)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Upload at least one additional resource.' });
      }
      documents.forEach((document, index) => {
        if (document.title !== PRICING_TITLE && !document.description) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, 'description'], message: 'Give every resource a description.' });
        }
      });
    }),
  institutionReferences: z.array(z.object({
    institutionName: text(200).min(2), contactName: text(120), contactTitle: text(120),
    contactEmail: email, contactPhone: text(40), notes: text(1000),
  })).min(1, 'Add at least one complete institution reference.').max(10),
  logoBase64: text(1_400_000),
  altcha: text(20_000),
  comments: z.string().trim().max(3000).optional().default(''),
  fax: z.string().max(200).optional().nullable(),
});
