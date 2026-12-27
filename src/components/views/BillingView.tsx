import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  CreditCard,
  Smartphone,
  Landmark,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  PLANS,
  formatInr,
  formatCompactDate,
  getPlanById,
  getPlanDisplayPrice,
} from '../../lib/plans';
import { recordSubscriptionEvent } from '../../lib/workspaceService';
import type { BillingCycle, PlanId } from '../../lib/types';
import { EASE_APPLE } from '../ui/MotionPrimitives';

interface BillingViewProps {
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}

type CheckoutOutcome = 'none' | 'pending_gateway' | 'failed_demo' | 'success_preview_notice';

export const BillingView: React.FC<BillingViewProps> = ({ notify }) => {
  const { organization, firebaseUser, subscriptions, refreshWorkspace } = useAuth();
  const [cycle, setCycle] = useState<BillingCycle>(organization?.billingCycle ?? 'monthly');
  const [checkoutPlanId, setCheckoutPlanId] = useState<PlanId | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [upiId, setUpiId] = useState('');
  const [billingName, setBillingName] = useState(organization?.name || '');
  const [billingGstin, setBillingGstin] = useState(organization?.gstin || '');
  const [billingEmail, setBillingEmail] = useState(organization?.email || firebaseUser?.email || '');
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<CheckoutOutcome>('none');
  const [cancelBusy, setCancelBusy] = useState(false);

  const currentPlanId = organization?.planId ?? 'free';
  const currentPlan = getPlanById(currentPlanId);
  const creditsUsed = organization?.invoiceCreditsUsed ?? 0;
  const creditsLimit = Math.max(1, organization?.invoiceCreditsLimit ?? 10);
  const creditPct = Math.min(100, Math.round((creditsUsed / creditsLimit) * 100));

  const handleProceedCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organization || !firebaseUser || !checkoutPlanId) return;
    const plan = getPlanById(checkoutPlanId);
    const amount = getPlanDisplayPrice(plan, cycle) * (cycle === 'annual' ? 12 : 1);

    setSubmitting(true);
    try {
      await recordSubscriptionEvent(organization.id, firebaseUser.uid, {
        planId: checkoutPlanId,
        billingCycle: cycle,
        amountInr: amount,
        paymentMethod: paymentMethod,
        status: checkoutPlanId === 'free' ? 'active_free' : 'pending_gateway',
        billingName: billingName || organization.name,
        billingGstin: billingGstin || null,
        billingEmail: billingEmail || null,
        note:
          checkoutPlanId === 'free'
            ? 'Switched to Free plan request.'
            : 'Checkout request logged. No live payment gateway is connected — zero funds charged.',
      });
      await refreshWorkspace(organization.id);
      setOutcome(checkoutPlanId === 'free' ? 'success_preview_notice' : 'pending_gateway');
      notify('info', 'Request recorded as pending payment gateway integration.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to record billing request.');
      setOutcome('failed_demo');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!organization || !firebaseUser) return;
    setCancelBusy(true);
    try {
      await recordSubscriptionEvent(organization.id, firebaseUser.uid, {
        planId: currentPlanId,
        billingCycle: cycle,
        amountInr: 0,
        paymentMethod: 'none',
        status: 'cancelled',
        billingName: organization.name,
        billingGstin: organization.gstin || null,
        billingEmail: organization.email || null,
        note: 'Cancellation intent recorded. No recurring gateway charge is active.',
      });
      await refreshWorkspace(organization.id);
      notify('info', 'Cancellation request logged in subscription history.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not log cancellation.');
    } finally {
      setCancelBusy(false);
    }
  };

  // Checkout View
  if (checkoutPlanId) {
    const selectedPlan = getPlanById(checkoutPlanId);
    const unitPrice = getPlanDisplayPrice(selectedPlan, cycle);
    const subtotal = cycle === 'annual' ? unitPrice * 12 : unitPrice;
    const gstEstimate = Math.round(subtotal * 0.18);
    const payable = subtotal + gstEstimate;

    if (outcome !== 'none') {
      return (
        <motion.div
          key={`outcome-${outcome}`}
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: EASE_APPLE }}
          className="max-w-xl mx-auto card-elevated rounded-2xl p-8 sm:p-10 text-center space-y-5"
        >
          {outcome === 'pending_gateway' ? (
            <>
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.08 }}
                className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center mx-auto shadow-sm"
              >
                <Clock className="w-7 h-7" />
              </motion.div>
              <div className="space-y-2">
                <h2 className="font-display text-xl font-semibold text-slate-950 tracking-tight">
                  Payment pending gateway integration
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Your upgrade intent for <strong className="text-slate-900">{selectedPlan.name}</strong> ({cycle}) has been recorded in your subscription history. No payment was charged because a live Razorpay / Stripe merchant gateway has not been connected yet.
                </p>
              </div>
            </>
          ) : outcome === 'failed_demo' ? (
            <>
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.08 }}
                className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200/70 text-red-600 flex items-center justify-center mx-auto shadow-sm"
              >
                <XCircle className="w-7 h-7" />
              </motion.div>
              <div className="space-y-2">
                <h2 className="font-display text-xl font-semibold text-slate-950 tracking-tight">
                  Checkout could not be completed
                </h2>
                <p className="text-sm text-slate-600">
                  No funds were deducted. Please retry or check your billing profile.
                </p>
              </div>
            </>
          ) : (
            <>
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.08 }}
                className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center mx-auto shadow-sm"
              >
                <CheckCircle2 className="w-7 h-7" />
              </motion.div>
              <div className="space-y-2">
                <h2 className="font-display text-xl font-semibold text-slate-950 tracking-tight">
                  Plan request recorded
                </h2>
                <p className="text-sm text-slate-600">
                  Your Free plan preference is logged in subscription history.
                </p>
              </div>
            </>
          )}
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setOutcome('none');
                setCheckoutPlanId(null);
              }}
              className="btn-press px-5 py-2.5 text-sm font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-xl shadow-sm cursor-pointer transition-colors"
            >
              Return to Billing
            </button>
          </div>
        </motion.div>
      );
    }

    return (
      <motion.div
        key={`checkout-${checkoutPlanId}`}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_APPLE }}
        className="max-w-4xl space-y-5"
      >
        <button
          type="button"
          onClick={() => setCheckoutPlanId(null)}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-950 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to plans
        </button>

        <div className="p-4 rounded-2xl border border-amber-200/80 bg-amber-50/75 flex items-start gap-3 text-xs text-amber-900 leading-relaxed">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Preview checkout only:</strong> Live payment processing is not yet connected. Submitting this form records your plan request as <em>pending gateway integration</em> and does not collect card or UPI credentials or process any payment.
          </span>
        </div>

        <form onSubmit={handleProceedCheckout} className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 card-elevated rounded-2xl p-6 space-y-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-950 mb-1 tracking-tight">
                Billing details
              </h2>
              <p className="text-xs text-slate-500">
                Used to prepare GST tax invoices once gateway billing is active.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Legal entity / firm name
                </label>
                <input
                  type="text"
                  required
                  value={billingName}
                  onChange={(e) => setBillingName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-shadow"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Billing GSTIN (optional)
                </label>
                <input
                  type="text"
                  maxLength={15}
                  value={billingGstin}
                  onChange={(e) => setBillingGstin(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-shadow"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Billing email
                </label>
                <input
                  type="email"
                  required
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-shadow"
                />
              </div>
            </div>

            <div className="pt-5 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-semibold text-slate-900">
                Preferred payment option (for gateway rollout)
              </h3>
              <div className="grid sm:grid-cols-3 gap-3">
                {[
                  { id: 'upi' as const, label: 'UPI', Icon: Smartphone },
                  { id: 'card' as const, label: 'Card', Icon: CreditCard },
                  { id: 'netbanking' as const, label: 'Net banking', Icon: Landmark },
                ].map(({ id, label, Icon }) => {
                  const selected = paymentMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      className={`relative p-3.5 rounded-xl border text-left flex items-center gap-2.5 text-xs font-medium transition-all cursor-pointer ${
                        selected
                          ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 shadow-sm shadow-indigo-500/10'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="billing-payment-ring"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl ring-1 ring-indigo-500/40 pointer-events-none"
                        />
                      )}
                      <Icon className={`w-4 h-4 ${selected ? 'text-indigo-600' : 'text-slate-500'}`} />
                      {label}
                    </button>
                  );
                })}
              </div>
              <AnimatePresence mode="wait">
                {paymentMethod === 'upi' && (
                  <motion.div
                    key="method-upi"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: EASE_APPLE }}
                  >
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@upi (reference only — not charged)"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-shadow"
                    />
                  </motion.div>
                )}
                {paymentMethod === 'card' && (
                  <motion.p
                    key="method-card"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: EASE_APPLE }}
                    className="text-xs text-slate-500 leading-relaxed"
                  >
                    Card inputs will be rendered inside your payment gateway’s hosted secure field (e.g., Razorpay Checkout) once integrated.
                  </motion.p>
                )}
                {paymentMethod === 'netbanking' && (
                  <motion.p
                    key="method-nb"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: EASE_APPLE }}
                    className="text-xs text-slate-500 leading-relaxed"
                  >
                    Supported Indian banks will appear inside the hosted payment gateway once merchant onboarding is complete.
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="lg:col-span-5 card-elevated rounded-2xl p-6 space-y-4 self-start relative overflow-hidden">
            <div className="h-1 inset-x-0 top-0 absolute bg-gradient-to-r from-indigo-600 via-violet-500 to-indigo-600" />
            <h3 className="font-display text-base font-semibold text-slate-950 pt-1">
              Order summary
            </h3>
            <div className="space-y-2.5 text-sm pb-4 border-b border-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-600">
                  {selectedPlan.name} plan ({cycle})
                </span>
                <span className="font-mono tabular-nums text-slate-900">{formatInr(subtotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Estimated GST (18%)</span>
                <span className="font-mono tabular-nums">{formatInr(gstEstimate)}</span>
              </div>
              <div className="flex justify-between font-semibold text-slate-950 pt-2.5 border-t border-slate-100">
                <span>Total due (upon activation)</span>
                <span className="font-mono tabular-nums text-indigo-700">{formatInr(payable)}</span>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Includes {selectedPlan.invoiceLimitLabel} and {selectedPlan.clientLimitLabel}.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="btn-press w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-xl shadow-sm shadow-indigo-600/20 cursor-pointer transition-colors"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit upgrade request (No charge)
            </button>
            <button
              type="button"
              onClick={() => setOutcome('failed_demo')}
              className="w-full py-1.5 text-xs text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              Preview payment failure state
            </button>
          </div>
        </form>
      </motion.div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Current Plan Summary */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_APPLE }}
        className="card-elevated rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
      >
        <div className="space-y-2.5 max-w-md w-full">
          <div>
            <p className="text-xs font-medium text-slate-500">Active workspace plan</p>
            <div className="flex flex-wrap items-baseline gap-2.5 mt-1">
              <h2 className="font-display text-2xl font-semibold text-slate-950 tracking-tight">
                {currentPlan.name}
              </h2>
              <span className="text-xs text-slate-500">
                {currentPlan.invoiceLimitLabel} · {currentPlan.clientLimitLabel}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Invoice credits used</span>
              <span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">{creditsUsed}</span> /{' '}
                <span className="font-mono text-slate-700 tabular-nums">{organization?.invoiceCreditsLimit ?? 10}</span>
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${creditPct}%` }}
                transition={{ duration: 0.7, ease: EASE_APPLE }}
                className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/70">
            {(['monthly', 'annual'] as const).map((c) => {
              const active = cycle === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCycle(c)}
                  className={`relative z-10 px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                    active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="billing-view-cycle-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-lg shadow-xs border border-slate-200/60 -z-10"
                    />
                  )}
                  {c === 'monthly' ? 'Monthly' : 'Annual (-20%)'}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={cancelBusy}
            onClick={handleCancelRequest}
            className="btn-press px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl disabled:opacity-50 cursor-pointer transition-colors"
          >
            Cancel subscription
          </button>
        </div>
      </motion.div>

      {/* Gateway Transparency Banner */}
      <div className="p-4 rounded-2xl border border-slate-200/80 bg-slate-100/70 flex items-start gap-3 text-xs text-slate-700 leading-relaxed">
        <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <span>
          Online payments are not operational yet. Connect a verified Indian payment gateway (such as Razorpay or Stripe) before enabling live INR billing. Submitting a plan change records your request in Subscription history without charging you.
        </span>
      </div>

      {/* Plan Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
        {PLANS.map((plan, idx) => {
          const isCurrent = plan.id === currentPlanId;
          const price = getPlanDisplayPrice(plan, cycle);
          return (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: idx * 0.05, ease: EASE_APPLE }}
              className={`relative flex flex-col p-6 rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-1 ${
                plan.highlighted
                  ? 'bg-white border border-indigo-500/70 shadow-xl shadow-indigo-900/10'
                  : 'card-elevated'
              }`}
            >
              {plan.highlighted && (
                <div
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-600 via-violet-500 to-indigo-600"
                  aria-hidden="true"
                />
              )}

              <div className="mb-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-950">{plan.name}</h3>
                  {isCurrent ? (
                    <span className="text-[11px] font-medium text-emerald-700">Current</span>
                  ) : plan.highlighted ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700">
                      <Sparkles className="w-3 h-3" />
                      Popular
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{plan.audience}</p>
              </div>

              <div className="pb-4 mb-4 border-b border-slate-100">
                <div className="flex items-baseline min-h-[34px]">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={`${plan.id}-${cycle}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: EASE_APPLE }}
                      className="font-mono text-2xl font-semibold text-slate-950 tabular-nums"
                    >
                      {formatInr(price)}
                    </motion.span>
                  </AnimatePresence>
                  <span className="text-xs text-slate-500 ml-1">
                    {plan.id === 'free' ? 'lifetime' : '/ mo'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{plan.invoiceLimitLabel}</p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-600 flex-1 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  setOutcome('none');
                  setCheckoutPlanId(plan.id);
                }}
                className={`btn-press w-full py-2.5 px-4 text-xs font-medium rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  plan.highlighted
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm shadow-indigo-600/20'
                    : 'bg-slate-950 text-white hover:bg-slate-800'
                }`}
              >
                {isCurrent ? 'Active plan' : `Choose ${plan.name}`}
              </button>
            </motion.div>
          );
        })}
      </div>

      {/* Subscription History */}
      <div className="card-elevated rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80">
          <h3 className="text-sm font-semibold text-slate-900">Subscription history</h3>
          <p className="text-xs text-slate-500">Audit log of plan selections and upgrade requests</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 text-xs font-medium text-slate-500">
              <tr>
                <th className="py-3 px-5">Date</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">Cycle</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subscriptions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-5 text-xs text-slate-500 text-center">
                    No billing history records yet.
                  </td>
                </tr>
              ) : (
                subscriptions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatCompactDate(sub.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-900 capitalize">
                      {sub.planId}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 capitalize">
                      {sub.billingCycle}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {sub.status === 'active_free'
                        ? 'Active (Free)'
                        : sub.status === 'pending_gateway'
                          ? 'Pending gateway'
                          : sub.status === 'cancelled'
                            ? 'Cancelled'
                            : 'Failed'}
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {formatInr(sub.amountInr)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
