// Une couleur et une icône par famille de tests.
const ICONS = {
  Ensemble: '<circle cx="6" cy="7" r="2.3" fill="currentColor"/><circle cx="14" cy="6" r="2.3" fill="currentColor"/><circle cx="10" cy="14" r="2.3" fill="currentColor"/>',
  Espace: '<path d="M3 16h14M3 16 13 5"/><path d="M8 16a5 5 0 0 0-1.4-3.6"/>',
  Vision: '<path d="M2 10q8-8 16 0-8 8-16 0z"/><circle cx="10" cy="10" r="2.4" fill="currentColor"/>',
  Temps: '<circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/>',
  'Physique intuitive': '<path d="M3 16Q7 2 15 11"/><circle cx="15.5" cy="13.5" r="2.2" fill="currentColor"/>',
  Son: '<path d="M8 15V5l8-2v10"/><circle cx="6" cy="15" r="2.2" fill="currentColor"/><circle cx="14" cy="13" r="2.2" fill="currentColor"/>',
  Illusion: '<path d="M5 7h10M5 7 3 5M5 7 3 9M15 7l2-2M15 7l2 2M5 13h10M5 13l2-2M5 13l2 2M15 13l-2-2M15 13l-2 2"/>',
  Attention: '<circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="2.6" fill="currentColor"/>',
  Clavier: '<rect x="2.5" y="5" width="15" height="10" rx="2"/><path d="M5.5 8h1M9.5 8h1M13.5 8h1M6 12h8"/>',
  Réflexes: '<path d="M11 2 4 11h5l-1 7 7-9h-5z"/>',
  Mémoire: '<path d="M10 3l2 4.3 4.7.6-3.4 3.2.9 4.6L10 13.5 5.8 15.7l.9-4.6L3.3 7.9 8 7.3z"/>',
  Géographie: '<path d="M10 18s-5.5-5.2-5.5-9.3a5.5 5.5 0 0 1 11 0C15.5 12.8 10 18 10 18z"/><circle cx="10" cy="8.6" r="2" fill="currentColor"/>',
};

const COLORS = {
  Ensemble: '#6A58E0',
  Espace: '#2389BD',
  Vision: '#11928C',
  Temps: '#2C8A57',
  'Physique intuitive': '#C9711C',
  Son: '#C2427F',
  Illusion: '#8A47C2',
  Attention: '#C8462F',
  Géographie: '#2F6FD0',
  Clavier: '#8A6A2E',
  Réflexes: '#E0533D',
  Mémoire: '#4A6FE3',
};

export const familyColor = (f) => COLORS[f] ?? '#4F5B6D';

export const familyIcon = (f) =>
  `<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${
    ICONS[f] ?? ''
  }</svg>`;

export const chip = (f) => `<span class="chip" style="--fc:${familyColor(f)}">${familyIcon(f)}${f}</span>`;
