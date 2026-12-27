import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  FileText,
  Users,
  ShieldCheck,
  FileSpreadsheet,
  Upload,
  Check,
  Menu,
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { BrandMark } from './ui/BrandMark';
import {
  EASE_APPLE,
  RevealSection,
  StaggerGroup,
  StaggerItem,
  AnimatedCounter,
  Tilt3DCard,
  HeroInvoiceDeck,
} from './ui/MotionPrimitives';
import { PLANS, formatInr, getPlanDisplayPrice } from '../lib/plans';
import { LANDING_PREVIEW_SERIES, SAMPLE_INVOICES } from '../lib/demoData';
import type { BillingCycle, PlanId } from '../lib/types';

interface LandingPageProps {
  onGetStarted: (mode?: 'signin' | 'signup', selectedPlan?: PlanId) => void;
  isAuthenticated: boolean;
  onEnterApp: () => void;
}

const FAQS = [
  {
    q: 'How does BillFlow AI extract Indian GST invoice fields?',
    a: 'Uploaded PDFs, JPGs, and PNGs are processed server-side with multimodal document AI. The engine reads invoice number, date, supplier and buyer GSTINs, HSN/SAC codes, taxable value, CGST/SGST/IGST splits, and line items. Any unreadable or missing field is explicitly returned as blank rather than guessed.',
  },
  {
    q: 'Does BillFlow AI prevent invented or hallucinated tax numbers?',
    a: 'Yes. Missing values stay null, arithmetic discrepancies between taxable base and total trigger automatic warnings, and every invoice lands in the two-column review workspace for accountant approval before appearing in approved reports.',
  },
  {
    q: 'Are client records isolated per organization?',
    a: 'Yes. Every client, invoice, member, and billing record is stored inside your organization workspace with strict Firestore security rules verifying membership on every read and write.',
  },
  {
    q: 'Are online subscription payments live right now?',
    a: 'No. BillFlow AI ships with full INR plan comparison, checkout, billing details, and history screens, and marks paid upgrades as pending gateway integration until your live Razorpay or Stripe merchant keys are connected and verified.',
  },
  {
    q: 'What file formats and limits are supported?',
    a: 'PDF, JPG, JPEG, and PNG documents up to 8 MB per file are supported with drag-and-drop multi-file uploads, client assignment, and real-time format validation.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onGetStarted,
  isAuthenticated,
  onEnterApp,
}) => {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [previewPhase, setPreviewPhase] = useState(0);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactFirm, setContactFirm] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: previewScroll } = useScroll({
    target: previewRef,
    offset: ['start end', 'end start'],
  });
  const previewY = useTransform(previewScroll, [0, 1], [42, -34]);

  const workflowRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: workflowScroll } = useScroll({
    target: workflowRef,
    offset: ['start end', 'end start'],
  });
  const workflowImgY = useTransform(workflowScroll, [0, 1], [36, -32]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Gentle live demo row transition inside preview table only
  useEffect(() => {
    const id = window.setInterval(() => {
      setPreviewPhase((p) => (p + 1) % 3);
    }, 3200);
    return () => window.clearInterval(id);
  }, []);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFeedback(null);
    if (contactName.trim().length < 2 || !contactEmail.includes('@') || contactMessage.trim().length < 10) {
      setContactFeedback({
        type: 'error',
        text: 'Please provide your name, a valid email address, and a message of at least 10 characters.',
      });
      return;
    }
    setContactSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmail.trim(),
          firmName: contactFirm.trim(),
          message: contactMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setContactFeedback({ type: 'error', text: data.error || 'Could not submit inquiry.' });
      } else {
        setContactFeedback({ type: 'success', text: data.notice || 'Inquiry submitted.' });
        setContactName('');
        setContactEmail('');
        setContactFirm('');
        setContactMessage('');
      }
    } catch {
      setContactFeedback({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setContactSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 overflow-x-clip">
      {/* Top Bar Contract: 3 zones only */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-white/85 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_1px_12px_rgba(15,23,42,0.04)]'
            : 'bg-white/60 backdrop-blur-md border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            {[
              { href: '#features', label: 'Features' },
              { href: '#how-it-works', label: 'How it works' },
              { href: '#pricing', label: 'Pricing' },
              { href: '#faq', label: 'FAQ' },
              { href: '#contact', label: 'Contact' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="relative hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-0 after:bg-indigo-600 after:transition-all after:duration-200 hover:after:w-full"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => (isAuthenticated ? onEnterApp() : onGetStarted('signup'))}
              className="btn-press px-4 py-2 text-sm font-medium text-white bg-slate-950 hover:bg-indigo-600 rounded-lg shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Open workspace' : 'Get started'}
            </button>
            <button
              type="button"
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE_APPLE }}
              className="md:hidden overflow-hidden border-t border-slate-200 bg-white/95 backdrop-blur-lg"
            >
              <div className="px-6 py-4 flex flex-col gap-3 text-sm font-medium text-slate-700">
                {[
                  { href: '#features', label: 'Features' },
                  { href: '#how-it-works', label: 'How it works' },
                  { href: '#pricing', label: 'Pricing' },
                  { href: '#faq', label: 'FAQ' },
                  { href: '#contact', label: 'Contact' },
                ].map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-1.5 hover:text-indigo-600"
                  >
                    {item.label}
                  </a>
                ))}
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onGetStarted('signin');
                    }}
                    className="text-left py-1.5 text-slate-900 font-semibold"
                  >
                    Sign in
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero Section with Ambient Lighting & Interactive 3D Floating Invoice Deck */}
      <section className="relative overflow-hidden border-b border-slate-200/70">
        {/* Background architectural grid & luminous gradient wash */}
        <div className="absolute inset-0 bg-grid-faint [mask-image:radial-gradient(ellipse_75%_65%_at_50%_15%,#000_35%,transparent_100%)] pointer-events-none" />
        <div
          className="absolute -top-32 right-[5%] w-[520px] h-[520px] rounded-full bg-gradient-to-br from-indigo-500/14 via-violet-500/10 to-transparent blur-3xl pointer-events-none animate-aurora"
          aria-hidden="true"
        />
        <div
          className="absolute top-28 -left-24 w-[420px] h-[420px] rounded-full bg-gradient-to-tr from-sky-400/10 via-indigo-400/8 to-transparent blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-6 pt-14 pb-16 lg:pt-24 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p
                className="hero-enter text-xs font-medium text-indigo-700 tracking-wide mb-5"
                style={{ animationDelay: '0ms' }}
              >
                Built for Indian CA firms, bookkeepers &amp; finance teams
              </p>

              <h1
                className="hero-enter font-display text-[clamp(2.5rem,4.5vw,3.9rem)] leading-[1.06] tracking-[-0.03em] font-bold text-slate-950 text-balance mb-6"
                style={{ animationDelay: '80ms' }}
              >
                Your invoices.{' '}
                <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 bg-clip-text text-transparent">
                  Organized.
                </span>{' '}
                Processed. Simplified.
              </h1>

              <p
                className="hero-enter text-base lg:text-lg text-slate-600 leading-relaxed max-w-xl mb-8"
                style={{ animationDelay: '160ms' }}
              >
                Upload GST purchase bills in PDF, JPG, or PNG. Extract supplier GSTINs, HSN/SAC codes, CGST, SGST, IGST, and line items with server-side AI—then verify side-by-side before exporting to Excel or CSV.
              </p>

              <div
                className="hero-enter flex flex-wrap items-center gap-4"
                style={{ animationDelay: '240ms' }}
              >
                <button
                  type="button"
                  onClick={() => (isAuthenticated ? onEnterApp() : onGetStarted('signup'))}
                  className="group btn-press inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-[0_10px_24px_-10px_rgba(79,70,229,0.65)] hover:shadow-[0_14px_28px_-10px_rgba(79,70,229,0.75)] whitespace-nowrap cursor-pointer"
                >
                  {isAuthenticated ? 'Go to dashboard' : 'Start with 10 free credits'}
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => onGetStarted('signin')}
                    className="btn-press px-4 py-3 text-sm font-medium text-slate-700 hover:text-slate-950 bg-white/80 hover:bg-white border border-slate-200 rounded-xl transition-colors cursor-pointer"
                  >
                    Sign in to firm
                  </button>
                )}
              </div>

              <p
                className="hero-enter mt-7 text-xs text-slate-500"
                style={{ animationDelay: '340ms' }}
              >
                No card required · Strict organization isolation · Missing fields stay null instead of guessed
              </p>
            </div>

            <div className="lg:col-span-6">
              <HeroInvoiceDeck />
            </div>
          </div>
        </div>
      </section>

      {/* Layered Product Dashboard Preview (Alive with Counters & Scroll Parallax) */}
      <section ref={previewRef} className="relative bg-slate-50/80 py-20 lg:py-28 overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-300/60 to-transparent"
          aria-hidden="true"
        />
        <div className="max-w-7xl mx-auto px-6">
          <RevealSection className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-indigo-700 mb-2">
                Interactive workspace preview · Sample demo data
              </p>
              <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-slate-950 text-balance">
                Every client ledger, legible at a glance
              </h2>
            </div>
            <a
              href="#how-it-works"
              className="text-sm font-medium text-indigo-700 hover:text-indigo-800 whitespace-nowrap inline-flex items-center gap-1 group"
            >
              See the extraction workflow
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </a>
          </RevealSection>

          <motion.div
            style={{ y: previewY }}
            className="will-change-transform"
          >
            <div className="rounded-2xl p-2 bg-gradient-to-b from-white/90 to-slate-200/40 border border-slate-200/90 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.18)]">
              <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
                {/* Chrome header */}
                <div className="px-6 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                  <div className="flex items-center gap-3 text-sm">
                    <div className="flex items-center gap-1.5 mr-2" aria-hidden="true">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    </div>
                    <span className="font-semibold text-slate-900">Mehta &amp; Associates (Demo)</span>
                    <span className="text-slate-300">/</span>
                    <span className="text-slate-600">FY 2026–27 Overview</span>
                  </div>
                  <span className="text-xs text-slate-500">Simulated preview figures</span>
                </div>

                {/* Animated KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 border-b border-slate-200/80">
                  {[
                    { label: 'Total invoices', num: 1623, detail: 'FY 2026–27' },
                    { label: 'Approved & processed', num: 1577, detail: '97.2% cleared' },
                    { label: 'Pending review', num: 31, detail: 'Awaiting sign-off' },
                    { label: 'Potential issues', num: 15, detail: 'GST or duplicate flags' },
                  ].map((kpi) => (
                    <div key={kpi.label} className="p-6 hover:bg-slate-50/60 transition-colors">
                      <p className="text-xs font-medium text-slate-500 mb-2">{kpi.label}</p>
                      <p className="font-mono text-2xl lg:text-3xl font-semibold text-slate-950">
                        <AnimatedCounter value={kpi.num} />
                      </p>
                      <p className="text-xs text-slate-500 mt-1">{kpi.detail}</p>
                    </div>
                  ))}
                </div>

                {/* Chart + Live Table */}
                <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80">
                  <div className="lg:col-span-5 p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-semibold text-slate-900">Processing volume</h3>
                      <span className="text-xs text-slate-500">Jul – Dec 2026</span>
                    </div>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={LANDING_PREVIEW_SERIES}>
                          <defs>
                            <linearGradient id="billflowIndigoGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.28} />
                              <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={36} />
                          <Tooltip
                            contentStyle={{
                              borderRadius: '10px',
                              border: '1px solid #e2e8f0',
                              boxShadow: '0 8px 24px -8px rgba(15,23,42,0.12)',
                              fontSize: '12px',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="processed"
                            name="Processed"
                            stroke="#4f46e5"
                            strokeWidth={2.2}
                            fillOpacity={1}
                            fill="url(#billflowIndigoGrad)"
                            isAnimationActive
                            animationDuration={950}
                            animationEasing="ease-out"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="lg:col-span-7 overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500">
                          <th className="py-3 px-5">Invoice</th>
                          <th className="py-3 px-4">Supplier</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-5 text-right">Total (INR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {SAMPLE_INVOICES.slice(0, 4).map((inv, idx) => {
                          const isAnimatedRow = idx === 0;
                          const effectiveStatus = isAnimatedRow
                            ? previewPhase === 2
                              ? 'approved'
                              : 'pending_review'
                            : inv.status;
                          return (
                            <tr
                              key={inv.id}
                              className={`transition-colors duration-300 ${
                                isAnimatedRow && previewPhase === 2
                                  ? 'bg-emerald-50/40'
                                  : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="py-3.5 px-5 font-mono text-xs text-slate-900 whitespace-nowrap">
                                {inv.invoiceNumber || '—'}
                              </td>
                              <td className="py-3.5 px-4 text-slate-700 truncate max-w-[210px]">
                                {inv.supplierName || '—'}
                              </td>
                              <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                                <AnimatePresence mode="wait">
                                  <motion.span
                                    key={effectiveStatus}
                                    initial={{ opacity: 0, y: 4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    transition={{ duration: 0.2 }}
                                    className={`inline-flex items-center gap-1.5 font-medium ${
                                      effectiveStatus === 'approved'
                                        ? 'text-emerald-700'
                                        : effectiveStatus === 'flagged'
                                          ? 'text-red-700'
                                          : 'text-amber-700'
                                    }`}
                                  >
                                    {effectiveStatus === 'approved' ? (
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    ) : effectiveStatus === 'flagged' ? (
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                    ) : (
                                      <Clock className="w-3.5 h-3.5" />
                                    )}
                                    {effectiveStatus === 'approved'
                                      ? 'Approved'
                                      : effectiveStatus === 'flagged'
                                        ? 'Needs attention'
                                        : 'Pending review'}
                                  </motion.span>
                                </AnimatePresence>
                              </td>
                              <td className="py-3.5 px-5 font-mono text-xs text-slate-900 text-right tabular-nums whitespace-nowrap">
                                {formatInr(inv.totalAmount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Studio Context Band */}
      <section className="max-w-7xl mx-auto px-6 pt-20 pb-8">
        <RevealSection variant="image">
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 h-[280px] sm:h-[360px] lg:h-[400px]">
            <img
              src="/src/assets/images/hero_workspace_editorial_1798392220681.jpg"
              alt="Minimalist accounting studio desk with laptop and organized paper invoices"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex items-end p-8 lg:p-10">
              <div className="max-w-xl text-white">
                <p className="text-xs font-medium text-indigo-200 mb-1.5">Precision by design</p>
                <p className="font-display text-xl lg:text-2xl font-semibold tracking-tight text-balance">
                  Built for accountants who refuse silent spreadsheet guesswork during month-end GST close.
                </p>
              </div>
            </div>
          </div>
        </RevealSection>
      </section>

      {/* Asymmetric Features Section with Subtle 3D Tilt Cards */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-20 lg:py-24">
        <RevealSection className="max-w-2xl mb-14">
          <p className="text-xs font-medium text-indigo-700 mb-2">Core capabilities</p>
          <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-slate-950 text-balance">
            Built around real Indian GST reconciliation workflows
          </h2>
        </RevealSection>

        <StaggerGroup className="grid md:grid-cols-3 gap-6">
          <StaggerItem className="md:col-span-2">
            <Tilt3DCard intensity={3} className="h-full">
              <div className="h-full p-8 rounded-2xl card-elevated">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-5">
                  <FileText className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-semibold text-slate-950 mb-2">
                  01. Structured GST extraction without guesswork
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl mb-6">
                  Extract invoice numbers, dates, supplier and buyer GSTINs, HSN/SAC codes, taxable values, CGST, SGST, IGST, and full line-item tables. Unreadable fields remain strictly null so nothing erroneous slips into your filings.
                </p>
                <div className="grid sm:grid-cols-3 gap-4 pt-5 border-t border-slate-100 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">Tax math checks</p>
                    <p className="text-slate-500 mt-0.5">Flags mismatches over ₹2</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Duplicate alerts</p>
                    <p className="text-slate-500 mt-0.5">Matches invoice numbers per org</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Confidence scores</p>
                    <p className="text-slate-500 mt-0.5">Per-field visibility for reviewers</p>
                  </div>
                </div>
              </div>
            </Tilt3DCard>
          </StaggerItem>

          <StaggerItem>
            <Tilt3DCard intensity={5} className="h-full">
              <div className="h-full p-8 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50 to-white hover:border-indigo-200 transition-colors shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-indigo-600 flex items-center justify-center mb-5 shadow-2xs">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-semibold text-slate-950 mb-2">
                  02. Multi-client directories
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Manage each client’s GSTIN, PAN, state code, contact details, and complete invoice history inside a single searchable organization workspace.
                </p>
              </div>
            </Tilt3DCard>
          </StaggerItem>

          <StaggerItem>
            <Tilt3DCard intensity={5} className="h-full">
              <div className="h-full p-8 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50 to-white hover:border-indigo-200 transition-colors shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-indigo-600 flex items-center justify-center mb-5 shadow-2xs">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-semibold text-slate-950 mb-2">
                  03. Two-column AI review
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Inspect the uploaded bill on the left while editing extracted GST fields on the right. Approve, flag, or reject in one pass with review notes preserved.
                </p>
              </div>
            </Tilt3DCard>
          </StaggerItem>

          <StaggerItem className="md:col-span-2">
            <Tilt3DCard intensity={3} className="h-full">
              <div className="h-full p-8 rounded-2xl card-elevated">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-5">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-semibold text-slate-950 mb-2">
                  04. Monthly, client-wise &amp; GST summary exports
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl mb-5">
                  Switch between monthly activity, client breakdowns, status summaries, and CGST/SGST/IGST liability totals—then export directly to real Excel (.xlsx) or CSV files ready for GSTR preparation.
                </p>
                <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500 pt-4 border-t border-slate-100">
                  <span>Excel (.xlsx) export</span>
                  <span>CSV ledger download</span>
                  <span>Bulk status actions</span>
                </div>
              </div>
            </Tilt3DCard>
          </StaggerItem>
        </StaggerGroup>
      </section>

      {/* Deep Navy How It Works Band for Editorial Contrast */}
      <section
        id="how-it-works"
        ref={workflowRef}
        className="relative bg-slate-950 text-white py-24 lg:py-28 overflow-hidden"
      >
        <div className="absolute inset-0 bg-grid-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_50%,#000_35%,transparent_100%)] pointer-events-none" />
        <div
          className="absolute -bottom-32 left-[12%] w-[460px] h-[460px] rounded-full bg-indigo-600/20 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
            <motion.div style={{ y: workflowImgY }} className="will-change-transform">
              <img
                src="/src/assets/images/workflow_finance_team_1798392221261.jpg"
                alt="Chartered accountants reviewing digital GST invoice ledgers in a bright office"
                referrerPolicy="no-referrer"
                className="w-full h-[340px] lg:h-[440px] object-cover scale-105"
              />
            </motion.div>
          </div>

          <div className="lg:col-span-6">
            <RevealSection>
              <p className="text-xs font-medium text-indigo-300 mb-2">How it works</p>
              <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-white mb-10 text-balance">
                From scanned bill to reconciled register in three steps
              </h2>
            </RevealSection>

            <StaggerGroup className="divide-y divide-white/10">
              {[
                {
                  num: '01',
                  icon: Upload,
                  title: 'Upload & assign to a client',
                  desc: 'Drop one or multiple PDF, JPG, or PNG invoices into the upload queue. File format and size are validated instantly before processing.',
                },
                {
                  num: '02',
                  icon: FileText,
                  title: 'AI extracts structured GST fields',
                  desc: 'Our server-side Gemini pipeline pulls invoice headers, taxes, HSN/SAC codes, and line items—leaving unclear fields blank rather than inventing values.',
                },
                {
                  num: '03',
                  icon: FileSpreadsheet,
                  title: 'Verify side-by-side & export reports',
                  desc: 'Resolve missing-field or duplicate warnings in the split review screen, approve bills, and export monthly or client-wise Excel/CSV summaries.',
                },
              ].map((step) => (
                <StaggerItem key={step.num}>
                  <div className="py-6 first:pt-0 last:pb-0 flex gap-5 group">
                    <span className="font-mono text-sm font-medium text-indigo-400 pt-0.5 tabular-nums">
                      {step.num}
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-white mb-1 group-hover:text-indigo-200 transition-colors">
                        {step.title}
                      </h3>
                      <p className="text-sm text-slate-400 leading-relaxed">{step.desc}</p>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>
        </div>
      </section>

      {/* Pricing Section with Animated Billing Toggle & Price Cross-Fade */}
      <section id="pricing" className="max-w-7xl mx-auto px-6 py-24 lg:py-28">
        <RevealSection className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-indigo-700 mb-2">Transparent INR pricing</p>
            <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-slate-950 text-balance">
              Plans built for solo practices to multi-partner firms
            </h2>
          </div>

          <div className="relative inline-flex items-center p-1 bg-slate-100 border border-slate-200/80 rounded-xl self-start">
            {(['monthly', 'annual'] as const).map((mode) => {
              const active = billingCycle === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setBillingCycle(mode)}
                  className={`relative z-10 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="landing-billing-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-lg shadow-sm -z-10"
                    />
                  )}
                  {mode === 'monthly' ? 'Monthly billing' : 'Annual billing (save 20%)'}
                </button>
              );
            })}
          </div>
        </RevealSection>

        <StaggerGroup stagger={0.09} className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {PLANS.map((plan) => {
            const price = getPlanDisplayPrice(plan, billingCycle);
            return (
              <StaggerItem key={plan.id} className="flex">
                <div
                  className={`relative flex flex-col w-full p-6 rounded-2xl border transition-all duration-300 hover:-translate-y-1 ${
                    plan.highlighted
                      ? 'border-indigo-500/80 bg-white shadow-[0_20px_48px_-20px_rgba(79,70,229,0.28)] ring-1 ring-indigo-500/20'
                      : 'border-slate-200/90 bg-white hover:border-slate-300 shadow-[0_4px_16px_-10px_rgba(15,23,42,0.08)]'
                  }`}
                >
                  {plan.highlighted && (
                    <div
                      className="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-indigo-600 via-violet-500 to-indigo-600"
                      aria-hidden="true"
                    />
                  )}
                  <div className="mb-5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className="text-base font-semibold text-slate-950">{plan.name}</h3>
                      {plan.highlighted && (
                        <span className="text-xs font-medium text-indigo-700">Popular</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">{plan.audience}</p>
                  </div>

                  <div className="mb-5 pb-5 border-b border-slate-100">
                    <div className="flex items-baseline gap-1 h-9 overflow-hidden">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={`${plan.id}-${billingCycle}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.2, ease: EASE_APPLE }}
                          className="font-mono text-3xl font-semibold text-slate-950 tabular-nums"
                        >
                          {formatInr(price)}
                        </motion.span>
                      </AnimatePresence>
                      <span className="text-xs text-slate-500">
                        {plan.id === 'free' ? 'forever' : '/ month'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5">
                      {plan.invoiceLimitLabel} · {plan.clientLimitLabel}
                    </p>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-600 flex-1 mb-6">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => (isAuthenticated ? onEnterApp() : onGetStarted('signup', plan.id))}
                    className={`btn-press w-full py-2.5 px-4 text-sm font-medium rounded-xl cursor-pointer ${
                      plan.highlighted
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-[0_8px_18px_-8px_rgba(79,70,229,0.65)]'
                        : 'bg-slate-950 text-white hover:bg-slate-800'
                    }`}
                  >
                    {plan.id === 'free' ? 'Start free' : `Select ${plan.name}`}
                  </button>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
        <p className="mt-6 text-xs text-slate-500">
          Prices shown in INR excluding applicable GST. Paid subscription checkout is currently a preview interface and does not charge any card or UPI account until a live payment gateway is integrated.
        </p>
      </section>

      {/* Testimonials (explicitly marked demo placeholders) */}
      <section className="bg-slate-50 border-y border-slate-200/80 py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <RevealSection className="mb-10">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Demo placeholders · Replace with verified customer quotes before launch
            </p>
            <h2 className="font-display text-2xl lg:text-3xl font-semibold tracking-tight text-slate-950">
              How accounting teams evaluate BillFlow AI
            </h2>
          </RevealSection>

          <StaggerGroup className="grid md:grid-cols-2 gap-6">
            <StaggerItem>
              <figure className="h-full p-8 rounded-2xl card-elevated flex flex-col justify-between gap-6">
                <blockquote className="text-sm lg:text-base text-slate-700 leading-relaxed">
                  “Having the uploaded PDF beside editable CGST, SGST, and IGST fields cut our monthly purchase register review down dramatically—and missing GSTINs are flagged instead of silently filled in.”
                </blockquote>
                <figcaption className="flex items-center gap-3.5 pt-4 border-t border-slate-100">
                  <img
                    src="/src/assets/images/avatar_partner_female_1798392222226.jpg"
                    alt="Sample placeholder portrait"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover bg-slate-200 shrink-0"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Ananya Deshmukh</p>
                    <p className="text-xs text-slate-500">
                      Partner, Deshmukh &amp; Co. (Demo placeholder)
                    </p>
                  </div>
                </figcaption>
              </figure>
            </StaggerItem>

            <StaggerItem>
              <figure className="h-full p-8 rounded-2xl card-elevated flex flex-col justify-between gap-6">
                <blockquote className="text-sm lg:text-base text-slate-700 leading-relaxed">
                  “Our bookkeepers keep every manufacturing and retail client separated with GSTIN history and clean Excel exports ready for filing each month.”
                </blockquote>
                <figcaption className="flex items-center gap-3.5 pt-4 border-t border-slate-100">
                  <img
                    src="/src/assets/images/avatar_partner_male_1798392222973.jpg"
                    alt="Sample placeholder portrait"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover bg-slate-200 shrink-0"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Rohan Kulkarni</p>
                    <p className="text-xs text-slate-500">
                      Founder, FinLedger Advisory (Demo placeholder)
                    </p>
                  </div>
                </figcaption>
              </figure>
            </StaggerItem>
          </StaggerGroup>
        </div>
      </section>

      {/* Smooth Animated FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-6 py-20 lg:py-24">
        <RevealSection className="mb-10">
          <p className="text-xs font-medium text-indigo-700 mb-2">FAQ</p>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-950">
            Common questions
          </h2>
        </RevealSection>

        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                  aria-expanded={isOpen}
                >
                  <span className="text-sm lg:text-base font-medium text-slate-900 group-hover:text-indigo-700 transition-colors">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-indigo-600' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25, ease: EASE_APPLE }}
                      className="overflow-hidden"
                    >
                      <p className="pb-5 text-sm text-slate-600 leading-relaxed">{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="bg-slate-50 border-t border-slate-200/80 py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-12">
          <RevealSection className="lg:col-span-5">
            <p className="text-xs font-medium text-indigo-700 mb-2">Contact</p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-950 mb-4">
              Questions for your firm?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-6 max-w-md">
              Reach out about multi-partner onboarding, GST export templates, or integrating your accounting stack.
            </p>
            <div className="space-y-2 text-sm text-slate-700">
              <p>hello@billflowai.example</p>
              <p className="text-slate-500 text-xs">Mumbai · Bengaluru · New Delhi (Mon–Fri, 9:30 AM – 6:30 PM IST)</p>
            </div>
          </RevealSection>

          <RevealSection delay={0.08} className="lg:col-span-7">
            <form
              onSubmit={handleContactSubmit}
              className="bg-white border border-slate-200/90 rounded-2xl p-6 lg:p-8 shadow-[0_12px_36px_-20px_rgba(15,23,42,0.12)] space-y-4"
              noValidate
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Priya Sharma"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-shadow"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Work email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="priya@firmname.in"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-shadow"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="contact-firm" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Firm or company name (optional)
                </label>
                <input
                  id="contact-firm"
                  type="text"
                  value={contactFirm}
                  onChange={(e) => setContactFirm(e.target.value)}
                  placeholder="Sharma & Associates Chartered Accountants"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-shadow"
                />
              </div>
              <div>
                <label htmlFor="contact-msg" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Message
                </label>
                <textarea
                  id="contact-msg"
                  rows={4}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Tell us about your monthly invoice volume and client workflow..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 resize-none transition-shadow"
                />
              </div>

              <AnimatePresence>
                {contactFeedback && (
                  <motion.p
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`text-xs leading-relaxed ${
                      contactFeedback.type === 'success' ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {contactFeedback.text}
                  </motion.p>
                )}
              </AnimatePresence>

              <button
                type="submit"
                disabled={contactSubmitting}
                className="btn-press px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-xl shadow-sm cursor-pointer"
              >
                {contactSubmitting ? 'Sending…' : 'Send message'}
              </button>
            </form>
          </RevealSection>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
            <p className="text-xs text-slate-500">Your invoices. Organized. Processed. Simplified.</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500">
            <a href="#features" className="hover:text-slate-900 transition-colors">Features</a>
            <a href="#pricing" className="hover:text-slate-900 transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-slate-900 transition-colors">FAQ</a>
            <a href="#contact" className="hover:text-slate-900 transition-colors">Contact</a>
            <span>© 2026 BillFlow AI</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
