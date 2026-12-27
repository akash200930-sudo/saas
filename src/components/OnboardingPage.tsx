import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Building2, CheckCircle2, AlertCircle } from 'lucide-react';
import { BrandMark } from './ui/BrandMark';
import { EASE_APPLE } from './ui/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { createOrganizationWithOwner } from '../lib/workspaceService';
import { INDIAN_STATES, GSTIN_REGEX } from '../lib/plans';
import type { FirmType } from '../lib/types';

interface OnboardingPageProps {
  onComplete: () => void;
}

const FIRM_TYPES: { id: FirmType; title: string; desc: string }[] = [
  { id: 'ca_firm', title: 'CA Firm', desc: 'Multi-client audits, GST returns & team reviews' },
  { id: 'bookkeeper', title: 'Bookkeeper', desc: 'Monthly accounts & purchase register prep' },
  { id: 'small_business', title: 'Small Business', desc: 'Internal vendor bills & tax summaries' },
  { id: 'enterprise_finance', title: 'Finance Team', desc: 'Structured AP workflows & exports' },
];

export const OnboardingPage: React.FC<OnboardingPageProps> = ({ onComplete }) => {
  const { firebaseUser, profile, refreshWorkspace, signOut } = useAuth();
  const [orgName, setOrgName] = useState('');
  const [firmType, setFirmType] = useState<FirmType>('ca_firm');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Maharashtra (27)');
  const [phone, setPhone] = useState('');
  const [financialYear, setFinancialYear] = useState('FY 2026-27');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firebaseUser) return;
    if (orgName.trim().length < 2) {
      setError('Please enter your organization or firm name.');
      return;
    }
    const cleanGstin = gstin.trim().toUpperCase();
    if (cleanGstin && !GSTIN_REGEX.test(cleanGstin)) {
      setError('GSTIN format appears invalid. Expected 15-character format (e.g., 27AADFM8821B1Z2), or leave blank.');
      return;
    }

    setSubmitting(true);
    try {
      const org = await createOrganizationWithOwner({
        uid: firebaseUser.uid,
        email: firebaseUser.email || profile?.email || '',
        displayName: profile?.displayName || firebaseUser.displayName || 'Owner',
        orgName,
        firmType,
        gstin: cleanGstin,
        pan: pan.trim().toUpperCase(),
        city,
        state,
        phone,
        financialYear,
      });
      await refreshWorkspace(org.id);
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create organization workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#f6f8fb] flex flex-col overflow-hidden">
      <div className="absolute inset-0 bg-grid-faint [mask-image:radial-gradient(ellipse_75%_75%_at_50%_40%,#000_25%,transparent_100%)] pointer-events-none" />
      <div
        className="absolute -top-24 right-1/4 w-[480px] h-[300px] rounded-full bg-gradient-to-tr from-indigo-500/12 via-violet-500/8 to-transparent blur-3xl pointer-events-none animate-aurora"
        aria-hidden="true"
      />

      <div className="relative z-10 px-6 py-5 max-w-7xl w-full mx-auto flex items-center justify-between">
        <BrandMark />
        <button
          type="button"
          onClick={() => signOut()}
          className="text-sm text-slate-600 hover:text-slate-950 cursor-pointer"
        >
          Sign out
        </button>
      </div>

      <div className="relative z-10 flex-1 flex items-center justify-center px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: EASE_APPLE }}
          className="w-full max-w-2xl glass-panel rounded-2xl p-8"
        >
          <div className="flex items-center gap-3.5 mb-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-semibold text-slate-950">
                Set up your organization profile
              </h1>
              <p className="text-xs text-slate-500">
                Signed in as {firebaseUser?.email} · Starts on Free plan (10 lifetime credits)
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-6" noValidate>
            <div>
              <label htmlFor="onb-org" className="block text-xs font-medium text-slate-700 mb-1.5">
                Firm or business name *
              </label>
              <input
                id="onb-org"
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Mehta & Associates Chartered Accountants"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>

            <div>
              <p className="block text-xs font-medium text-slate-700 mb-2">Practice type</p>
              <div className="grid sm:grid-cols-2 gap-3">
                {FIRM_TYPES.map((type) => {
                  const active = firmType === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setFirmType(type.id)}
                      className={`btn-press p-3.5 text-left rounded-xl border cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/70 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-900">{type.title}</span>
                        {active && <CheckCircle2 className="w-4 h-4 text-indigo-600" />}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{type.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="onb-gstin" className="block text-xs font-medium text-slate-700 mb-1.5">
                  GSTIN (optional)
                </label>
                <input
                  id="onb-gstin"
                  type="text"
                  maxLength={15}
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="27AADFM8821B1Z2"
                  className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
              <div>
                <label htmlFor="onb-pan" className="block text-xs font-medium text-slate-700 mb-1.5">
                  PAN (optional)
                </label>
                <input
                  id="onb-pan"
                  type="text"
                  maxLength={10}
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  placeholder="AADFM8821B"
                  className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
              <div>
                <label htmlFor="onb-city" className="block text-xs font-medium text-slate-700 mb-1.5">
                  City
                </label>
                <input
                  id="onb-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Mumbai"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
              <div>
                <label htmlFor="onb-state" className="block text-xs font-medium text-slate-700 mb-1.5">
                  State
                </label>
                <select
                  id="onb-state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="onb-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Phone (optional)
                </label>
                <input
                  id="onb-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98200 00000"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
              <div>
                <label htmlFor="onb-fy" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Active financial year
                </label>
                <select
                  id="onb-fy"
                  value={financialYear}
                  onChange={(e) => setFinancialYear(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                >
                  <option value="FY 2026-27">FY 2026–27</option>
                  <option value="FY 2025-26">FY 2025–26</option>
                  <option value="FY 2024-25">FY 2024–25</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="btn-press inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-xl shadow-[0_8px_18px_-8px_rgba(79,70,229,0.6)] cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Create workspace &amp; continue
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </div>
  );
};
