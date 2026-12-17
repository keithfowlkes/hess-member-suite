import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partnerApplicationErrorTarget } from './partnerApplicationErrors';

test('each missing contact and reference field targets its own control', () => {
  assert.deepEqual(partnerApplicationErrorTarget(['contacts', 1, 'email'], []), { id: 'contact-1-email', label: 'Partner contact 2: email' });
  assert.deepEqual(partnerApplicationErrorTarget(['institutionReferences', 0, 'contactPhone'], []), { id: 'reference-0-contactPhone', label: 'Institution reference 1: contact phone' });
  assert.equal(partnerApplicationErrorTarget(['institutionReferences', 0, 'institutionName'], []).id, 'reference-institution-0');
});

test('document errors use the original document id and missing uploads point to upload controls', () => {
  assert.equal(partnerApplicationErrorTarget(['documents', 1, 'description'], [{ id: 'pricing' }, { id: 'resource' }]).id, 'document-description-resource');
  assert.equal(partnerApplicationErrorTarget(['pricing'], []).id, 'pricing-document');
  assert.equal(partnerApplicationErrorTarget(['documents'], []).id, 'application-documents');
  assert.equal(partnerApplicationErrorTarget(['logoBase64'], []).id, 'logo');
  assert.deepEqual(partnerApplicationErrorTarget(['altcha'], []), {
    id: 'altcha-verification', label: 'Anti-spam verification',
  });
});