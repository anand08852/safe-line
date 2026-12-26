'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import ShutdownWizard from '@/components/ShutdownWizard';
import PermitView from '@/components/PermitView';

const Wait = <p className="pad">लोड हो रहा है…</p>;

function Wizard() {
  const sp = useSearchParams();
  const [id] = useState(() => sp.get('id') || undefined); // पहली बार का id, ताकि URL बदलने पर विज़र्ड दोबारा न खुले
  return <ShutdownWizard id={id} />;
}
function Permit() {
  const sp = useSearchParams();
  const id = sp.get('id');
  return id ? <PermitView id={id} submitted={sp.get('submitted') === '1'} /> : <p className="pad">कोई permit चुना नहीं गया।</p>;
}
export const ShutdownRoute = () => <Suspense fallback={Wait}><Wizard /></Suspense>;
export const PermitRoute = () => <Suspense fallback={Wait}><Permit /></Suspense>;
