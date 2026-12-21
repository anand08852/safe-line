# सेफ़ लाइन को GitHub Pages पर चलाना (कोई लोकल सर्वर नहीं)

## भाग 1: Supabase में एडमिन-फ़ंक्शन बनाना (एक बार)
1. Supabase डैशबोर्ड > बाईं ओर **Edge Functions** > **Deploy a new function** > **Via Editor**।
2. नाम लिखें: `admin-users`
3. editor में जो कोड है उसे मिटाकर `supabase/functions/admin-users/index.ts` की पूरी सामग्री चिपकाएं।
4. **Deploy** दबाने से पहले, अगर "Verify JWT" का स्विच दिखे तो उसे **बंद** करें (कोड खुद जांच करता है)।
5. Deploy करें।

## भाग 2: GitHub पर प्रोजेक्ट रखना (एक बार)
1. github.com पर अपने खाते से नई **Public** repository बनाएं, नाम: `safe-line`।
2. **uploading an existing file** से इस फ़ोल्डर की सारी फ़ाइलें और फ़ोल्डर खींचकर डालें (`node_modules` और `.env.local` नहीं)। **`.github` फ़ोल्डर भी जाना चाहिए।** फिर **Commit changes**।
3. Repository > **Settings > Pages > Source: GitHub Actions** चुनें।
4. **Settings > Secrets and variables > Actions > Variables** में दो Repository variables जोड़ें:
   - `NEXT_PUBLIC_SUPABASE_URL` = आपका Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = publishable key
5. **Actions** टैब में "GitHub Pages पर प्रकाशित करें" हरा हो जाए तो पता मिलता है:
   `https://<आपका-खाता>.github.io/safe-line/`

## भाग 3: ऐप की तरह इंस्टॉल
Chrome में वह पता खोलें > मेनू (⋮) > **Cast, save and share > Install page as app**।

## बाद में बदलाव
फ़ाइल बदलकर GitHub पर फिर से upload (commit) करें, कुछ मिनट में वेबसाइट अपने आप अपडेट हो जाती है।
