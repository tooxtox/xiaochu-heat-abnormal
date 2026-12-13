export const editions = [46,45,44,43,42,41,40,38,37,36,35,34,33,32,31,30,29,28,27,26,25,24,23,22,20,19,18,17,16];
export const currentEdition = editions[0];

export function previewVersion(query) {
  const v = query.get('v') || (query.has('jizura') ? '14' : String(currentEdition));
  return v === '21' ? '20' : v === '39' ? String(currentEdition) : v;
}
