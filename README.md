# सेफ़ लाइन (Safe Line)

लाइनमैन के लिए शटडाउन जॉच सूची और Permit-to-Work। लॉगिन, Realtime फीडर स्थिति, अर्थिंग फोटो अपलोड, चेक-इन और SOS (Next.js + Supabase)।

## पहली बार चलाना
1. [supabase.com](https://supabase.com) पर प्रोजेक्ट बनाएं।
2. **पुराना डेटाबेस साफ़ करना हो** तो पहले `supabase/reset.sql` चलाएं। नए खाली प्रोजेक्ट में यह नहीं चाहिए।
3. SQL Editor में इसी क्रम में **एक-एक बार** चलाएं: `supabase/schema.sql`, फिर `supabase/lineman_update.sql`, फिर `supabase/admin_update.sql`।
4. Authentication > Providers > Email में टेस्टिंग के लिए "Confirm email" बंद करें।
5. एडमिन के "यूज़र जोड़ें" के लिए `.env.local` में `SUPABASE_SERVICE_ROLE_KEY` भी रखें (Settings > API Keys > **secret** key)। यह गुप्त है, किसी को न भेजें।
6. `.env.local.example` को `.env.local` नाम से कॉपी करके Project URL और publishable key भरें (Connect बटन पर मिलते हैं)।
7. `npm install` फिर `npm run dev`, और http://localhost:3000 खोलें।

## भूमिकाएं
नया खाता हमेशा `lineman` बनता है। बाकी भूमिकाएं एडमिन SQL से देता है:

```sql
update profiles set role='sso'   where id=(select id from auth.users where email='sso@example.com');
update profiles set role='je'    where id=(select id from auth.users where email='je@example.com');
update profiles set role='admin' where id=(select id from auth.users where email='admin@example.com');
```

| भूमिका | अधिकार |
|---|---|
| lineman | permit माँगना, घोषणा, अर्थिंग, चेक-इन, SOS, क्लोज़र |
| sso | सत्यापन करके शटडाउन देना |
| je | सब permit, फीडर, SOS और ऑडिट देखना; SOS निपटाना |
| control_room, admin | देखना और फीडर चार्ज करना |

## असली प्रयोग से पहले
- हर नियम `enforce_permit_flow()` ट्रिगर में है, इसलिए ऐप बायपास करके API से भी चरण नहीं छोड़े जा सकते।
- अपने सुरक्षा अधिकारियों से प्रक्रिया मिलवाएं (CEA नियम, DISCOM की LC प्रक्रिया)। यह ऐप सहायक है, भौतिक जांच का विकल्प नहीं।
- अभी शामिल नहीं: SMS/WhatsApp अलर्ट, फोन OTP लॉगिन, ऑफलाइन PWA।

## इंटरनेट पर चलाना
इंटरनेट पर रखने के चरण `DEPLOY.md` में हैं (GitHub Pages + Supabase Edge Function)। कंप्यूटर पर जांचने के लिए अब भी `npm run dev` चलता है।
