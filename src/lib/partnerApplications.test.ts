import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupPartnersByLevelKind, isPendingPartnerApplication, partnerApplicationReferenceSummary, partnerLevelKind } from './partnerApplications';

test('level names map to contract partner or affiliate only', () => {
  assert.equal(partnerLevelKind('Business Contract Partner'), 'contract_partner');
  assert.equal(partnerLevelKind('Business Affiliate'), 'affiliate');
  assert.equal(partnerLevelKind('Foundational Enterprise Systems Partners'), null);
});

test('the contract listing holds contract partners and affiliates and leaves other levels out', () => {
  const levels = [
    { id: 'c', name: 'Business Contract Partner' },
    { id: 'a', name: 'Business Affiliate' },
    { id: 'f', name: 'Foundational Enterprise Systems Partners' },
  ];
  const partners = [
    { name: 'DeepSeas', partnership_level_id: 'c' },
    { name: 'Honorlock', partnership_level_id: 'a' },
    { name: 'Foundational', partnership_level_id: 'f' },
    { name: 'No level', partnership_level_id: null },
  ];
  const groups = groupPartnersByLevelKind(partners, levels);
  assert.deepEqual(groups.contract_partner.map((p) => p.name), ['DeepSeas']);
  assert.deepEqual(groups.affiliate.map((p) => p.name), ['Honorlock']);
});

test('researching and in-negotiation applications stay under Pending until approved or declined', () => {
  assert.equal(isPendingPartnerApplication('pending'), true);
  assert.equal(isPendingPartnerApplication('researching'), true);
  assert.equal(isPendingPartnerApplication('in_negotiations'), true);
  assert.equal(isPendingPartnerApplication('approved'), false);
  assert.equal(isPendingPartnerApplication('declined'), false);
});

test('approved listings show every named institution reference and ignore blank rows', () => {
  assert.equal(partnerApplicationReferenceSummary([
    { institution_name: ' Wheaton College ' },
    { institution_name: '   ' },
    { institution_name: 'Rollins College' },
  ]), 'Wheaton College\nRollins College');
});
