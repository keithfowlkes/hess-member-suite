/** Translate validation paths into the exact public form control and its readable name. */
export function partnerApplicationErrorTarget(
  path: Array<string | number>,
  documents: Array<{ id: string }>,
): { id: string; label: string } {
  const [field, index, detail] = path;
  const labels: Record<string, string> = {
    companyName: 'Company name', websiteUrl: 'Website', shortDescription: 'Short description',
    description: 'Full description', categories: 'Categories', logoBase64: 'Logo', logo: 'Logo',
    requestedLevel: 'Partnership type', submitterName: 'Your name', submitterTitle: 'Your title',
    submitterEmail: 'Your email', submitterPhone: 'Your phone', comments: 'Comments',
  };
  if (field === 'contacts' && typeof index === 'number') {
    return { id: `contact-${index}-${detail}`, label: `Partner contact ${index + 1}: ${detail}` };
  }
  if (field === 'institutionReferences' && typeof index === 'number') {
    const details: Record<string, string> = {
      institutionName: 'institution name', contactName: 'contact name', contactTitle: 'contact title',
      contactEmail: 'contact email', contactPhone: 'contact phone', notes: 'notes',
    };
    return {
      id: detail === 'institutionName' ? `reference-institution-${index}` : `reference-${index}-${detail}`,
      label: `Institution reference ${index + 1}: ${details[String(detail)] ?? detail}`,
    };
  }
  if (field === 'documents' && typeof index === 'number' && documents[index]) {
    return { id: `document-${detail}-${documents[index].id}`, label: `Resource ${index + 1}: ${detail}` };
  }
  const groups: Record<string, { id: string; label: string }> = {
    contacts: { id: 'add-contact', label: 'Partner contacts' },
    institutionReferences: { id: 'add-reference', label: 'Institution references' },
    documents: { id: 'application-documents', label: 'Documents & Resources' },
    pricing: { id: 'pricing-document', label: 'HESS Discount Pricing Structure' },
    altcha: { id: 'altcha-verification', label: 'Anti-spam verification' },
  };
  return groups[String(field)] ?? { id: field === 'logoBase64' ? 'logo' : String(field), label: labels[String(field)] ?? String(field) };
}