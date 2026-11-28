import { square } from './score.js';

export function shareText({ head, summary, results, url, rank }) {
  return [
    `${head} : ${summary.total}/${summary.max}`,
    results.map((r) => square(r.score)).join(''),
    `Profil du jour : ${summary.persona.name}`,
    rank && rank.n > 1 ? `Mieux que ${rank.mieuxQue} % des joueurs` : null,
    url,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function share(text) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text });
      return 'partagé';
    } catch {
      /* annulé : on copie à la place */
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copié';
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok ? 'copié' : 'échec';
  }
}
