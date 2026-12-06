import { InputError } from './model.js';

export const iconNames = ['action', 'request', 'access', 'review', 'approve', 'reject', 'notify', 'audit', 'provision', 'data'];
const palettes = {
  action: ['#eef4fc', '#3972ad'], request: ['#edf4ff', '#326cbb'], access: ['#edf4ff', '#326cbb'], review: ['#fff6e5', '#a46a14'],
  approve: ['#eaf7ef', '#27734c'], reject: ['#fff0ed', '#b54d3c'], notify: ['#e9f7fb', '#237d93'],
  audit: ['#f3edfb', '#7750a5'], provision: ['#e8f7f3', '#247d68'], data: ['#f0edfa', '#6f58a0']
};
export function presentation(model) {
  const value = model.presentation;
  if (value !== undefined) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InputError('presentation: esperado objeto.');
    for (const key of Object.keys(value)) if (!['theme', 'icons', 'actorStyle'].includes(key)) throw new InputError(`presentation.${key}: campo desconhecido.`);
    if (value.theme !== undefined && !['classic', 'expressive'].includes(value.theme)) throw new InputError('presentation.theme: use classic ou expressive.');
    if (value.icons !== undefined && typeof value.icons !== 'boolean') throw new InputError('presentation.icons: use true ou false.');
    if (value.actorStyle !== undefined && !['outline', 'avatar', 'stick'].includes(value.actorStyle)) throw new InputError('presentation.actorStyle: use outline, avatar ou stick.');
    if (value.actorStyle !== undefined && model.diagram !== 'usecase') throw new InputError('presentation.actorStyle: disponível somente em casos de uso.');
  }
  const theme = value?.theme ?? 'expressive';
  return { theme, icons: value?.icons ?? theme === 'expressive', actorStyle: value?.actorStyle ?? (theme === 'classic' ? 'stick' : 'outline') };
}
export function validateIcon(value, path) {
  if (value !== undefined && !iconNames.includes(value)) throw new InputError(`${path}: use ${iconNames.join(', ')}.`);
}
export function palette(key, style) { return style.theme === 'classic' ? ['#ffffff', '#42566a'] : palettes[key] ?? palettes.action; }
export const laneColors = [['#f0f5fd', '#dfeafb', '#678abd'], ['#fcf5e9', '#f8e9cc', '#af8e54'], ['#eef8f3', '#daf0e6', '#659781'], ['#f5f0fb', '#e9dff5', '#9378b2']];

// Original local vectors. The mark occupies a reserved 24×24 region; no font
// glyphs, external artwork or technology inferred from names are used.
export function glyph(key, x, y, color = '#326cbb', size = 22) {
  const paths = {
    action: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9h8M8 14h6"/>',
    request: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M12 15v4M10 17h4"/>',
    access: '<path d="M13 3h7v18h-7M3 12h12M10 7l5 5-5 5"/>',
    review: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    approve: '<circle cx="12" cy="12" r="9"/><path d="m7 12 3 3 7-7"/>',
    reject: '<circle cx="12" cy="12" r="9"/><path d="m8 8 8 8M16 8l-8 8"/>',
    notify: '<path d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM9 20h6"/>',
    audit: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h7M8 16h7"/>',
    provision: '<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9M17 17l3-3M19 19l3-3"/>',
    data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>'
  };
  return `<g data-icon="${key}" transform="translate(${x},${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[key] ?? paths.action}</g>`;
}
