import { EN } from '@/lib/i18n-en';

export const getLang = () => { try { return localStorage.getItem('lang') === 'en' ? 'en' : 'hi'; } catch { return 'hi'; } };
export const loc = () => (getLang() === 'en' ? 'en-IN' : 'hi-IN');

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const keys = Object.keys(EN).sort((a, b) => b.length - a.length); // लंबा वाक्यांश पहले
const D = '\\u0900-\\u097F';
// केवल पूरे शब्द/वाक्यांश बदलें, किसी हिंदी शब्द का टुकड़ा नहीं
const isDev = (c) => /[\u0900-\u097F]/.test(c);
// रोक (पहले/बाद में हिंदी अक्षर न हो) तभी लगाएं जब वाक्यांश का वह सिरा खुद हिंदी अक्षर हो
const alt = (k) => `${isDev(k[0]) ? `(?<![${D}])` : ''}${esc(k)}${isDev(k[k.length - 1]) ? `(?![${D}])` : ''}`;
const RE = new RegExp(keys.map(alt).join('|'), 'g');
const HAS = /[\u0900-\u097F]/;

export function translate(s) {
  if (!s || !HAS.test(s)) return s;
  return s.replace(RE, (m) => EN[m]).replace(/।/g, '.');
}
export const tr = (s) => (getLang() === 'en' ? translate(s) : s);
