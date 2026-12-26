// फीडर चालू/बंद और जोखिम का साफ़ संकेत (लाइनमैन की सुरक्षा के लिए)
// चालू फीडर = लाल (खतरा), बंद = हरा। जोखिम SAFE केवल तब जब फीडर बंद और अर्थेड हो।
export function SafetyBadges({ state, compact }) {
  if (!state) return null;
  const on = state === 'charged';
  const safe = state === 'earthed' || state === 'work';
  const feederTxt = on ? 'चालू (ON)' : 'बंद (OFF)';
  const riskTxt = safe ? 'सुरक्षित (SAFE)' : 'ख़तरा (DANGER)';
  if (compact) {
    return (
      <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
        <span className={`sbadge ${on ? 'bad' : 'good'}`}>{feederTxt}</span>
        <span className={`sbadge ${safe ? 'good' : 'bad'}`}>{riskTxt}</span>
      </span>
    );
  }
  const hint = on ? 'लाइन चालू है, काम शुरू न करें।'
    : safe ? 'फीडर बंद और अर्थेड है। काम सुरक्षित रूप से हो सकता है।'
      : 'फीडर बंद है पर अर्थिंग लगी नहीं है। जब तक अर्थिंग न हो, इसे सुरक्षित न मानें।';
  return (
    <>
      <div className="safetybar" role="status">
        <div className={`sb ${on ? 'bad' : 'good'}`}><small>फीडर की स्थिति</small><strong>{feederTxt}</strong></div>
        <div className={`sb ${safe ? 'good' : 'bad'}`}><small>जोखिम</small><strong>{riskTxt}</strong></div>
      </div>
      <p className="note" style={{ marginTop: 0 }}>{hint}</p>
    </>
  );
}
