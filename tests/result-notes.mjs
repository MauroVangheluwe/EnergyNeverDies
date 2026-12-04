// Voeg aangeleverde paragrafen samen met bestaande notities zonder bekende tekst te verdubbelen.
export function combineResultNotes(stored, supplied) {
  const previous = typeof stored === 'string' ? stored : '';
  if (!supplied) return previous;
  if (previous.includes(supplied)) return previous;
  const normalize = text => text.replace(/\s+/g, ' ').trim();
  const approved = normalize(supplied);
  const extra = previous.split(/\n\s*\n/).map(text => text.trim()).filter(text => text && !approved.includes(normalize(text)));
  return supplied + (extra.length ? '\n\n' + extra.join('\n\n') : '');
}
