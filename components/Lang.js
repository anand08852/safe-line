'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { getLang, translate } from '@/lib/lang';

const Ctx = createContext({ lang: 'hi', setLang: () => {} });
export const useLang = () => useContext(Ctx);

const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const skip = (n) => { const el = n.nodeType === 1 ? n : n.parentElement; return !el || !!el.closest('script,style,[data-notranslate]'); };
function fixText(n) {
  if (skip(n) || !n.nodeValue) return;
  const t = translate(n.nodeValue);
  if (t !== n.nodeValue) n.nodeValue = t;
}
function fixEl(el) {
  if (skip(el)) return;
  ATTRS.forEach((a) => {
    const v = el.getAttribute(a);
    if (v) { const t = translate(v); if (t !== v) el.setAttribute(a, t); }
  });
}
function walk(root) {
  if (root.nodeType === 3) return fixText(root);
  if (root.nodeType !== 1) return;
  fixEl(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) { if (n.nodeType === 3) fixText(n); else fixEl(n); }
}

export function LangProvider({ children }) {
  const [lang, setLangState] = useState('hi');
  useEffect(() => { setLangState(getLang()); }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'hi';
    document.title = lang === 'en' ? 'Safe Line' : 'सेफ़ लाइन';
    if (lang !== 'en') return undefined;
    walk(document.body);
    const mo = new MutationObserver((muts) => {
      if (getLang() !== 'en') return; // हिंदी पर लौटते समय नया DOM न छुएं
      for (const m of muts) {
        if (m.type === 'characterData') fixText(m.target);
        else if (m.type === 'attributes') fixEl(m.target);
        else m.addedNodes.forEach(walk);
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    return () => mo.disconnect();
  }, [lang]);

  const setLang = (l) => { try { localStorage.setItem('lang', l); } catch { /* कोई बात नहीं */ } setLangState(l); };
  // key बदलने पर पूरा पन्ना नई भाषा में दोबारा बनता है (तारीखें भी)
  return <Ctx.Provider value={{ lang, setLang }}><div key={lang} style={{ display: 'contents' }}>{children}</div></Ctx.Provider>;
}

export function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <div className="langsw" data-notranslate role="group" aria-label="Language">
      <button aria-pressed={lang === 'hi'} onClick={() => setLang('hi')}>हिंदी</button>
      <button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
    </div>
  );
}
