import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, UserPlus, Trash2, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  updateUserProfileFields,
  updateOrganization,
  inviteOrgMember,
  removeOrgMember,
} from '../../lib/workspaceService';
import { INDIAN_STATES } from '../../lib/plans';
import { EASE_APPLE } from '../ui/MotionPrimitives';

type SettingsTab = 'profile' | 'organization' | 'team' | 'notifications' | 'security';

export const SettingsView: React.FC<{ notify: (type: 'success' | 'error' | 'info', text: string) => void }> = ({
  notify,
}) => {
  const { firebaseUser, profile, organization, members, refreshWorkspace, signOut } = useAuth();
  const [tab, setTab] = useState<SettingsTab>('profile');
  const [saving, setSaving] = useState(false);

  // Profile state
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [jobTitle, setJobTitle] = useState(profile?.jobTitle || '');

  // Org state
  const [orgName, setOrgName] = useState(organization?.name || '');
  const [orgGstin, setOrgGstin] = useState(organization?.gstin || '');
  const [orgPan, setOrgPan] = useState(organization?.pan || '');
  const [orgAddress, setOrgAddress] = useState(organization?.address || '');
  const [orgCity, setOrgCity] = useState(organization?.city || '');
  const [orgState, setOrgState] = useState(organization?.state || 'Maharashtra (27)');
  const [orgPhone, setOrgPhone] = useState(organization?.phone || '');
  const [orgFy, setOrgFy] = useState(organization?.financialYear || 'FY 2026-27');

  // Notifications state
  const [emailAlerts, setEmailAlerts] = useState(profile?.emailAlerts ?? true);
  const [weeklyDigest, setWeeklyDigest] = useState(profile?.weeklyDigest ?? true);
  const [issueAlerts, setIssueAlerts] = useState(profile?.issueAlerts ?? true);

  // Invite member state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'member'>('member');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await updateUserProfileFields(firebaseUser.uid, { displayName, phone, jobTitle });
      await refreshWorkspace();
      notify('success', 'Profile updated.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const saveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organization) return;
    setSaving(true);
    try {
      await updateOrganization(organization.id, {
        name: orgName,
        gstin: orgGstin,
        pan: orgPan,
        address: orgAddress,
        city: orgCity,
        state: orgState,
        phone: orgPhone,
        financialYear: orgFy,
      });
      await refreshWorkspace(organization.id);
      notify('success', 'Organization settings updated.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save organization.');
    } finally {
      setSaving(false);
    }
  };

  const saveNotifications = async () => {
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await updateUserProfileFields(firebaseUser.uid, { emailAlerts, weeklyDigest, issueAlerts });
      await refreshWorkspace();
      notify('success', 'Notification preferences saved.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save notifications.');
    } finally {
      setSaving(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organization || !firebaseUser) return;
    if (!inviteEmail.includes('@')) {
      notify('error', 'Enter a valid teammate email address.');
      return;
    }
    setSaving(true);
    try {
      await inviteOrgMember({
        orgId: organization.id,
        addedBy: firebaseUser.uid,
        email: inviteEmail,
        displayName: inviteName || inviteEmail.split('@')[0],
        role: inviteRole,
      });
      await refreshWorkspace(organization.id);
      setInviteEmail('');
      setInviteName('');
      notify('success', `Recorded team member invite for ${inviteEmail}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to invite member.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!organization) return;
    try {
      await removeOrgMember(organization.id, memberId);
      await refreshWorkspace(organization.id);
      notify('success', 'Member removed from organization.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to remove member.');
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-shadow';

  return (
    <div className="max-w-4xl space-y-6">
      <div className="relative flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto w-fit max-w-full border border-slate-200/80">
        {[
          { id: 'profile' as SettingsTab, label: 'User profile' },
          { id: 'organization' as SettingsTab, label: 'Organization' },
          { id: 'team' as SettingsTab, label: 'Team' },
          { id: 'notifications' as SettingsTab, label: 'Notifications' },
          { id: 'security' as SettingsTab, label: 'Security & account' },
        ].map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative z-10 px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="settings-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-white rounded-lg shadow-xs border border-slate-200/60 -z-10"
                />
              )}
              {t.label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {tab === 'profile' && (
          <motion.form
            key="tab-profile"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_APPLE }}
            onSubmit={saveProfile}
            className="card-elevated rounded-2xl p-6 space-y-5"
          >
            <h2 className="font-display text-base font-semibold text-slate-950 tracking-tight">
              User profile
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Full name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email (read-only)
                </label>
                <input
                  type="email"
                  value={profile?.email || ''}
                  disabled
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 text-slate-500 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Role / title
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Managing Partner"
                  className={inputCls}
                />
              </div>
            </div>
            <div className="pt-1">
              <button
                type="submit"
                disabled={saving}
                className="btn-press inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm shadow-indigo-600/20 disabled:opacity-60 cursor-pointer transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save profile
              </button>
            </div>
          </motion.form>
        )}

        {tab === 'organization' && (
          <motion.form
            key="tab-organization"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_APPLE }}
            onSubmit={saveOrg}
            className="card-elevated rounded-2xl p-6 space-y-5"
          >
            <h2 className="font-display text-base font-semibold text-slate-950 tracking-tight">
              Organization settings
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Firm / business name
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">GSTIN</label>
                <input
                  type="text"
                  maxLength={15}
                  value={orgGstin}
                  onChange={(e) => setOrgGstin(e.target.value.toUpperCase())}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">PAN</label>
                <input
                  type="text"
                  maxLength={10}
                  value={orgPan}
                  onChange={(e) => setOrgPan(e.target.value.toUpperCase())}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Registered address
                </label>
                <input
                  type="text"
                  value={orgAddress}
                  onChange={(e) => setOrgAddress(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">City</label>
                <input
                  type="text"
                  value={orgCity}
                  onChange={(e) => setOrgCity(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">State</label>
                <select
                  value={orgState}
                  onChange={(e) => setOrgState(e.target.value)}
                  className={inputCls}
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Phone</label>
                <input
                  type="tel"
                  value={orgPhone}
                  onChange={(e) => setOrgPhone(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Financial year
                </label>
                <select
                  value={orgFy}
                  onChange={(e) => setOrgFy(e.target.value)}
                  className={inputCls}
                >
                  <option value="FY 2026-27">FY 2026–27</option>
                  <option value="FY 2025-26">FY 2025–26</option>
                  <option value="FY 2024-25">FY 2024–25</option>
                </select>
              </div>
            </div>
            <div className="pt-1">
              <button
                type="submit"
                disabled={saving}
                className="btn-press inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm shadow-indigo-600/20 disabled:opacity-60 cursor-pointer transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save organization
              </button>
            </div>
          </motion.form>
        )}

        {tab === 'team' && (
          <motion.div
            key="tab-team"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_APPLE }}
            className="space-y-5"
          >
            <form onSubmit={handleInvite} className="card-elevated rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-950 tracking-tight">
                  Invite team member
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Records a member invite inside your organization directory. Connect an email provider to dispatch live invite links.
                </p>
              </div>
              <div className="grid sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Name"
                  className={inputCls}
                />
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@firm.in"
                  className={`sm:col-span-2 ${inputCls}`}
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'admin' | 'member')}
                  className={inputCls}
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="btn-press inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-xl disabled:opacity-60 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                Add invite
              </button>
            </form>

            <div className="card-elevated rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50/90 border-b border-slate-200/80 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="py-3 px-5">Member</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {members.map((m) => (
                      <tr key={m.uid} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <p className="font-medium text-slate-900">{m.displayName}</p>
                          <p className="text-xs text-slate-500">{m.email}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs capitalize text-slate-700">{m.role}</td>
                        <td className="py-3.5 px-4 text-xs capitalize text-slate-600">{m.status}</td>
                        <td className="py-3.5 px-5 text-right">
                          {m.role !== 'owner' && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(m.uid)}
                              aria-label={`Remove ${m.displayName}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {tab === 'notifications' && (
          <motion.div
            key="tab-notifications"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_APPLE }}
            className="card-elevated rounded-2xl p-6 space-y-5"
          >
            <h2 className="font-display text-base font-semibold text-slate-950 tracking-tight">
              Notification preferences
            </h2>
            <div className="divide-y divide-slate-100">
              {[
                {
                  label: 'Missing GSTIN & arithmetic issue alerts',
                  desc: 'Highlight invoices with tax mismatches or duplicate numbers.',
                  checked: issueAlerts,
                  set: setIssueAlerts,
                },
                {
                  label: 'Invoice processing completion alerts',
                  desc: 'Receive summaries when batch uploads finish extracting.',
                  checked: emailAlerts,
                  set: setEmailAlerts,
                },
                {
                  label: 'Weekly practice digest',
                  desc: 'Overview of pending reviews and approved GST totals.',
                  checked: weeklyDigest,
                  set: setWeeklyDigest,
                },
              ].map((item) => (
                <label
                  key={item.label}
                  className="py-4 flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{item.label}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                  </div>
                  <span className="relative inline-flex shrink-0">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.set(e.target.checked)}
                      className="sr-only peer"
                    />
                    <span className="w-10 h-6 bg-slate-200 rounded-full transition-colors peer-checked:bg-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500/30" />
                    <span className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow-xs transition-transform peer-checked:translate-x-4" />
                  </span>
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={saveNotifications}
              className="btn-press inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm shadow-indigo-600/20 disabled:opacity-60 cursor-pointer transition-colors"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save preferences
            </button>
          </motion.div>
        )}

        {tab === 'security' && (
          <motion.div
            key="tab-security"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_APPLE }}
            className="card-elevated rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-950 tracking-tight">
                  Security &amp; account access
                </h2>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Signed in via Firebase Authentication ({firebaseUser?.providerData[0]?.providerId || 'email'}). Every client, invoice, and billing document is isolated inside your organization ID (<span className="font-mono text-slate-900">{organization?.id}</span>) with server-enforced Firestore security rules.
                </p>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-900">Sign out of this session</p>
                <p className="text-xs text-slate-500">Clears your active session token on this device.</p>
              </div>
              <button
                type="button"
                onClick={() => signOut()}
                className="btn-press px-4 py-2 text-sm font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-xl cursor-pointer transition-colors"
              >
                Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
