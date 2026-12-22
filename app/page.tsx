import Link from 'next/link';
import { Smartphone, Stethoscope, ShieldCheck, ArrowRight, Activity } from 'lucide-react';
import Navbar from '@/app/components/Navbar';
import Footer from '@/app/components/Footer';

export default function DoctorMobileLandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#EFF6FF] text-blue-950 antialiased">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-6 py-16 md:py-24">
        <div className="w-full max-w-2xl rounded-3xl border border-blue-200/80 bg-white p-8 md:p-12 shadow-[0_20px_50px_-20px_rgba(37,99,235,0.18)] text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100">
            <Stethoscope className="h-8 w-8" />
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 mb-4">
            <Smartphone className="w-3.5 h-3.5" />
            Mobile-First Clinical Workspace
          </span>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-blue-950 mb-4">
            AuraSutra Doctor App
          </h1>

          <p className="text-base text-blue-800/80 leading-relaxed max-w-xl mx-auto mb-8">
            Practitioner workflows—appointments, live OPD queues, HD teleconsultations,
            AI-assisted prescriptions, and payouts—now run exclusively in the{' '}
            <strong>AuraSutra Doctor mobile app</strong>.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left mb-8">
            <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 flex items-start gap-3">
              <Activity className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-blue-950">Live Clinic &amp; Video Care</p>
                <p className="text-xs text-blue-800/75 mt-0.5">
                  Manage offline tokens, instant consultations, and digital prescriptions on mobile.
                </p>
              </div>
            </div>
            <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-blue-950">Verified Clinical APIs</p>
                <p className="text-xs text-blue-800/75 mt-0.5">
                  This host serves authenticated mobile backend APIs and practitioner verification links.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="https://www.aurasutra.org/#download-app"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 text-sm font-bold shadow-sm transition-colors"
            >
              <span>Download Doctor App</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <Link
              href="/contact"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-full border border-blue-200 bg-white hover:bg-blue-50 text-blue-800 px-6 py-3 text-sm font-semibold transition-colors"
            >
              Practitioner Support
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
