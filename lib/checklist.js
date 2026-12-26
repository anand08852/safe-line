import { loc } from '@/lib/lang';

// दैनिक शटडाउन जॉच सूची (PDF वाली) के सभी प्रश्न। डेटाबेस का checklist_gap() यही कुंजियां जांचता है।
export const ROWS = [
  { k: 'q4', n: '1', t: 'क्या अवर अभियंता को अवगत कराया गया?' },
  { k: 'q5', n: '2', t: 'क्या शटडाउन अधिकृत लाइनमैन द्वारा ही लिया जा रहा है एवं संबंधित के द्वारा ही कार्य किया जाना है?' },
  { g: '3. क्या शटडाउन के समय लाइनमैन के पास सुरक्षा उपकरण हैं?' },
  { k: 'chain', t: 'अर्थ चेन' }, { k: 'rod', t: 'अर्थ रॉड' }, { k: 'tester', t: 'एल०टी० लाइन टेस्टर' },
  { k: 'belt', t: 'सेफ्टी बेल्ट' }, { k: 'gloves', t: 'दस्ताने' }, { k: 'helmet', t: 'हेलमेट' },
  { k: 'q7', n: '4', t: 'क्या शटडाउन जिस फीडर पर लिया जा रहा है, उस पर ही कार्य किया जाना है?' },
  { k: 'q8a', n: '5क', t: 'क्या शटडाउन कम्पोजिट लाइन / मिक्स्ड फीडर पर है?', free: true },
  { k: 'q8b', n: '5ख', t: 'यदि शटडाउन मिक्स्ड फीडर पर है तो क्या दूसरे फीडर का शटडाउन लिया गया है?', dep: true },
  { k: 'q9', n: '6', t: 'क्या शटडाउन पर जाने से पूर्व ब्रेकर को रैकआउट पोजीशन में कर दिया गया है?' },
  { k: 'q10', n: '7', t: 'क्या शटडाउन प्लेट लगा दी गई है?' },
];

// पहला अधूरा या ✗ प्रश्न (हिंदी संदेश), सब ठीक हो तो ''
export function gap(col, decl) {
  for (const r of ROWS) {
    if (!r.k || (r.dep && decl.q8a !== 'y')) continue;
    const v = col[r.k];
    if (v === undefined) return `हर प्रश्न का उत्तर जरूरी है: “${r.t}” बाकी है।`;
    if (!r.free && v !== 'y') return `“${r.t}” पर ✗ है। ✓ होने तक शटडाउन आगे नहीं बढ़ेगा।`;
  }
  return '';
}

export const ROLE_LABEL = { lineman: 'लाइनमैन', je: 'जेई (अवर अभियन्ता)', sso: 'एस०एस०ओ०', control_room: 'कंट्रोल रूम', admin: 'एडमिन' };

export const STATUS_LABEL = { requested: 'घोषणा बाकी', verify: 'एस०एस०ओ० सत्यापन लंबित', shutdown: 'शटडाउन, अर्थिंग बाकी', earthed: 'अर्थेड', work: 'काम जारी', done: 'क्लोज़र बाकी', closed: 'बंद', rejected: 'अस्वीकृत' };
// ड्राफ़्ट (जमा नहीं हुआ) और "सुधार चाहिए" (लौटाया गया) दोनों का कच्चा status 'requested' है; Permit ID होने से फ़र्क पहचानते हैं
export const STATUS_ALL = { draft: 'ड्राफ़्ट', correction: 'सुधार चाहिए', verify: 'एस०एस०ओ० सत्यापन लंबित', shutdown: 'शटडाउन, अर्थिंग बाकी', earthed: 'अर्थेड', work: 'काम जारी', done: 'क्लोज़र बाकी', closed: 'बंद', rejected: 'अस्वीकृत' };
export const statusKey = (p) => (p.status === 'requested' ? (p.permit_no ? 'correction' : 'draft') : p.status);
export const statusText = (p) => STATUS_ALL[statusKey(p)];
export const ACT = { permit_requested: 'Permit माँगा गया', permit_verify: 'घोषणा जमा', permit_returned: 'एस०एस०ओ० ने घोषणा लौटाई', permit_shutdown: 'सत्यापित, शटडाउन दिया', permit_earthed: 'अर्थिंग दर्ज', permit_work: 'काम शुरू', permit_done: 'काम पूरा', permit_closed: 'Permit बंद', permit_rejected: 'एस०एस०ओ० ने permit अस्वीकृत किया', permit_cancelled: 'ड्राफ़्ट हटाया गया', feeder_charged: 'फीडर चार्ज किया' };
export const fmt = (t) => (t ? new Date(t).toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' }) : '—');
