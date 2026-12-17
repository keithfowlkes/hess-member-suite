import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partnerApplicationSchema } from './partnerApplicationValidation';

const complete = () => ({
  companyName: 'Test Partner', shortDescription: 'Technology for higher education.',
  description: 'Complete company description', websiteUrl: 'https://example.com', categories: ['Technology'],
  requestedLevel: 'affiliate', submitterName: 'Alex Applicant', submitterTitle: 'Director',
  submitterEmail: 'alex@example.com', submitterPhone: '555-0100',
  contacts: [{ name: 'Pat Partner', title: 'Sales Director', email: 'pat@example.com', phone: '555-0101' }],
  documents: [{ title: 'HESS Discount Pricing Structure', description: '' }, { title: 'Product overview', description: 'Products for institutions' }],
  institutionReferences: [{ institutionName: 'Test College', contactName: 'Chris Contact', contactTitle: 'CIO', contactEmail: 'chris@example.edu', contactPhone: '555-0102', notes: 'Current customer' }],
  logoBase64: 'aW1hZ2U=', altcha: 'signed-verification-payload',
});

test('every public field except comments is required, including nested contacts and references', () => {
  const base = complete();
  assert.equal(partnerApplicationSchema.safeParse(base).success, true);
  for (const key of ['companyName', 'shortDescription', 'description', 'websiteUrl', 'submitterName', 'submitterTitle', 'submitterEmail', 'submitterPhone', 'logoBase64', 'requestedLevel', 'altcha']) {
    assert.equal(partnerApplicationSchema.safeParse({ ...base, [key]: '   ' }).success, false, key);
    const missing: any = { ...base }; delete missing[key];
    assert.equal(partnerApplicationSchema.safeParse(missing).success, false, `missing ${key}`);
  }
  for (const key of ['categories', 'contacts', 'documents', 'institutionReferences']) {
    assert.equal(partnerApplicationSchema.safeParse({ ...base, [key]: [] }).success, false, key);
  }
  for (const field of ['name', 'title', 'email', 'phone']) {
    assert.equal(partnerApplicationSchema.safeParse({ ...base, contacts: [{ ...base.contacts[0], [field]: ' ' }] }).success, false, field);
  }
  for (const field of Object.keys(base.institutionReferences[0])) {
    assert.equal(partnerApplicationSchema.safeParse({ ...base, institutionReferences: [{ ...base.institutionReferences[0], [field]: ' ' }] }).success, false, field);
  }
});

test('pricing and an additional resource with title and description are required', () => {
  const base = complete();
  assert.equal(partnerApplicationSchema.safeParse({ ...base, documents: [base.documents[0]] }).success, false);
  assert.equal(partnerApplicationSchema.safeParse({ ...base, documents: [base.documents[1], base.documents[1]] }).success, false);
  for (const field of ['title', 'description']) {
    assert.equal(partnerApplicationSchema.safeParse({ ...base, documents: [base.documents[0], { ...base.documents[1], [field]: ' ' }] }).success, false, field);
  }
});

test('comments can be omitted, blank or provided, and cannot exceed 3000 characters', () => {
  for (const comments of [undefined, '', 'Please call to discuss pricing.']) {
    assert.equal(partnerApplicationSchema.safeParse({ ...complete(), comments }).success, true);
  }
  assert.equal(partnerApplicationSchema.safeParse({ ...complete(), comments: 'x'.repeat(3000) }).success, true);
  assert.equal(partnerApplicationSchema.safeParse({ ...complete(), comments: 'x'.repeat(3001) }).success, false);
});

test('invalid websites and email addresses are rejected', () => {
  assert.equal(partnerApplicationSchema.safeParse({ ...complete(), websiteUrl: 'javascript:alert(1)' }).success, false);
  assert.equal(partnerApplicationSchema.safeParse({ ...complete(), submitterEmail: 'not an email' }).success, false);
});
