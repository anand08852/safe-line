// स्थिर वेबसाइट (GitHub Pages जैसी): `npm run build` से `out` फ़ोल्डर बनता है।
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
module.exports = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: base,
  assetPrefix: base || undefined,
};
