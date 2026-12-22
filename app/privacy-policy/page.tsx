import Link from 'next/link';
import Footer from '@/app/components/Footer';
import Navbar from '@/app/components/Navbar';

export const metadata = {
  title: 'Privacy Policy — AuraSutra Doctor Portal',
};

const sections = [
  {
    heading: 'Information We Collect & Lawful Basis (DPDP Act 2023)',
    content:
      'We collect personal and professional data you provide during practitioner onboarding and use of AuraSutra Doctor (Sarthi), including your name, email address, phone number, medical registration/council credentials, specialization, clinic details, and payout/bank details. With your permission, we also process foreground location (only when you choose to pin your clinic address), camera and microphone streams (for live patient video/audio consultations), and device push tokens. Under the Digital Personal Data Protection (DPDP) Act, 2023, we process your data based on your explicit consent and for contractual/regulatory verification obligations.',
  },
  {
    heading: 'How We Use Your Information',
    content:
      'Your information is used to verify your practitioner credentials, display your professional profile to patients, facilitate live one-to-one consultations and digital prescriptions, process earnings and manual bank-transfer payouts, and deliver appointment notifications. Real-time consultations are not recorded or made available for replay by the platform. We do not sell your personal data.',
  },
  {
    heading: 'Platform Role & Intermediary Disclaimer (Section 79 IT Act)',
    content:
      'AuraSutra operates solely as a technology-enabled digital intermediary under Section 2(1)(w) and Section 79 of the Information Technology Act, 2000. The platform does not practice medicine or direct clinical judgment. All clinical consultations, diagnoses, prescriptions, and patient-care outcomes are strictly between you (the independent Registered Medical Practitioner) and the Patient.',
  },
  {
    heading: 'Cookies, Local Storage & Session Tokens',
    content:
      'Our web portal uses strictly necessary cookies for session authentication and security, while our mobile app uses encrypted device storage (Expo SecureStore and AsyncStorage) for authentication tokens and language/UI preferences. We do not use third-party advertising cookies.',
  },
  {
    heading: 'Patient Data Confidentiality',
    content:
      'As a registered practitioner, you receive access to patient health records solely to deliver clinical care. You must handle all patient Sensitive Personal Data or Information (SPDI) in strict confidence and in compliance with the Telemedicine Practice Guidelines (2020), the IT Rules (2011), and the DPDP Act (2023).',
  },
  {
    heading: 'Data Storage, Processors & Cross-Border Transfers',
    content:
      'Our primary practitioner, patient, and financial databases are hosted in India (Supabase, Mumbai region — ap-south-1). To provide authentication, live video/audio consultations, push notifications, and web/API hosting, we use trusted service providers—including Clerk (authentication), LiveKit Cloud (real-time WebRTC media routing), Google Firebase / Expo Push (notifications), and Vercel (web/API hosting)—which may process limited account, routing, or technical metadata outside India under contractual safeguards and in compliance with Section 16 of the DPDP Act, 2023.',
  },
  {
    heading: 'Data Retention',
    content:
      'Clinical consultation and prescription records are retained for a minimum of 3 years under the Telemedicine Practice Guidelines (2020). Financial payout, settlement, and tax-related records are retained for 8 years under Indian tax and accounting laws.',
  },
  {
    heading: 'Security Safeguards & Breach Notification',
    content:
      'We apply reasonable security practices under Section 43A of the Information Technology Act, 2000 and the IT Rules, 2011, including TLS encryption in transit, encrypted storage, and strict role-based access controls. In the event of a personal data breach, we will notify the Data Protection Board of India and affected individuals as required under the DPDP Act, 2023.',
  },
  {
    heading: 'Your Rights & Account Deletion',
    content:
      'You may access, correct, or request erasure of your personal data, withdraw consent, or nominate a representative under the DPDP Act, 2023. You can initiate account deletion directly inside the AuraSutra Doctor mobile app (Profile -> Delete Account) or via https://www.aurasutra.org/delete-account, or by emailing support@aurasutra.org. Upon deletion, your authentication login and personal contact details are removed, while legally mandated clinical, prescription, and payout ledger records are retained in de-identified form.',
  },
  {
    heading: 'Changes to This Policy',
    content:
      'We may update this Privacy Policy from time to time to reflect regulatory or operational updates. The date at the top of this page reflects the latest revision.',
  },
  {
    heading: 'Grievance Officer (India)',
    content:
      'In compliance with the Information Technology Act, 2000, the IT Rules, 2011, the Telemedicine Practice Guidelines, 2020, and the DPDP Act, 2023, grievances or complaints may be addressed to our Grievance Officer (Jurisdiction: Chhattisgarh, India) at grievance@aurasutra.org (or support@aurasutra.org). We acknowledge complaints within 48 hours and aim to resolve them within 30 days.',
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-blue-50">
      <Navbar />
      <div className="bg-blue-950 px-4 sm:px-6 py-10 sm:py-14">
        <div className="max-w-4xl mx-auto">
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl text-white">Privacy Policy</h1>
          <p className="mt-3 text-sm text-blue-400">Last updated on 22-12-2026</p>
        </div>
      </div>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex-1 w-full">
        <div className="bg-white rounded-2xl p-5 sm:p-8 md:p-10 shadow-sm border border-blue-100">
          <p className="text-gray-700 leading-relaxed mb-6 sm:mb-8 text-sm sm:text-base">
            At AuraSutra, we are committed to protecting your privacy. This Privacy Policy explains how we collect,
            use, and safeguard your personal information when you use the AuraSutra Doctor Portal.
          </p>
          <div className="space-y-6 sm:space-y-8">
            {sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-base sm:text-lg font-bold text-blue-800 mb-2 sm:mb-3">{section.heading}</h2>
                <p className="text-gray-700 leading-relaxed text-sm sm:text-base">{section.content}</p>
              </section>
            ))}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
