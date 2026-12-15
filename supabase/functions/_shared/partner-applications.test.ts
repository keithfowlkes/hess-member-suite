import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { documentExtension, imageExtension, normalizeWebsite, partnerApplicationReferenceSummary, partnerLevelKind, textToHtml, uniqueSlug } from './partner-applications.ts';

Deno.test('level names map to the two approvable statuses only', () => {
  assertEquals(partnerLevelKind('Business Contract Partner'), 'contract_partner');
  assertEquals(partnerLevelKind('Business Affiliate'), 'affiliate');
  assertEquals(partnerLevelKind('Foundational Enterprise Systems Partners'), null);
  assertEquals(partnerLevelKind(null), null);
});

Deno.test('an approved partner never reuses an existing page address', () => {
  assertEquals(uniqueSlug('Acme Software', []), 'acme-software');
  assertEquals(uniqueSlug('Acme Software', ['acme-software']), 'acme-software-2');
  assertEquals(uniqueSlug('Acme Software', ['acme-software', 'acme-software-2']), 'acme-software-3');
});

Deno.test('submitted text is escaped before it becomes listing HTML', () => {
  assertEquals(textToHtml('<script>x</script>\nline two\n\nnext'), '<p>&lt;script&gt;x&lt;/script&gt;<br>line two</p><p>next</p>');
  assertEquals(textToHtml('   '), null);
});

Deno.test('websites must be http(s) addresses', () => {
  assertEquals(normalizeWebsite('example.com'), 'https://example.com/');
  assertEquals(normalizeWebsite('javascript:alert(1)'), null);
  assertEquals(normalizeWebsite(''), null);
});

Deno.test('only real PNG, JPEG or WebP bytes are accepted as a logo', () => {
  assertEquals(imageExtension(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0])), 'png');
  assertEquals(imageExtension(new TextEncoder().encode('<svg onload="x"></svg>')), null);
});

Deno.test('public document uploads require a supported extension and matching bytes', () => {
  assertEquals(documentExtension('reference.pdf', new TextEncoder().encode('%PDF-1.7\nbody')), 'pdf');
  assertEquals(documentExtension('reference.pdf', new TextEncoder().encode('<script>alert(1)</script>')), null);
  assertEquals(documentExtension('script.svg', new TextEncoder().encode('<svg></svg>')), null);
});

Deno.test('approved partner reference text lists all current institutions', () => {
  assertEquals(partnerApplicationReferenceSummary([
    { institution_name: ' Wheaton College ' },
    { institution_name: '' },
    { institution_name: 'Rollins College' },
  ]), 'Wheaton College\nRollins College');
});
