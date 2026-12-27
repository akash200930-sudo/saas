import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, Pencil, Trash2, X, Loader2, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { createClient, updateClientRecord, deleteClientRecord } from '../../lib/workspaceService';
import { INDIAN_STATES, GSTIN_REGEX, formatInr, formatCompactDate } from '../../lib/plans';
import { InvoiceStatusText } from '../ui/StatusText';
import { EASE_APPLE } from '../ui/MotionPrimitives';
import type { Client, Invoice } from '../../lib/types';

interface ClientsViewProps {
  onOpenInvoice: (invoice: Invoice) => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const EMPTY_FORM = {
  name: '',
  gstin: '',
  pan: '',
  businessType: 'Services',
  contactName: '',
  email: '',
  phone: '',
  address: '',
  state: 'Maharashtra (27)',
  notes: '',
  status: 'active' as 'active' | 'inactive',
};

export const ClientsView: React.FC<ClientsViewProps> = ({ onOpenInvoice, notify }) => {
  const { organization, firebaseUser, clients, invoices, refreshWorkspace } = useAuth();
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const clientMetrics = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    invoices.forEach((inv) => {
      if (!inv.clientId) return;
      if (!map[inv.clientId]) map[inv.clientId] = { count: 0, total: 0 };
      map[inv.clientId].count += 1;
      map[inv.clientId].total += Number(inv.totalAmount) || 0;
    });
    return map;
  }, [invoices]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (stateFilter !== 'all' && c.state !== stateFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.gstin || '').toLowerCase().includes(q) ||
        (c.contactName || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
      );
    });
  }, [clients, search, stateFilter]);

  const availableStates = useMemo(() => {
    const set = new Set<string>();
    clients.forEach((c) => c.state && set.add(c.state));
    return Array.from(set).sort();
  }, [clients]);

  const openAdd = () => {
    setEditingClient(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditingClient(c);
    setForm({
      name: c.name || '',
      gstin: c.gstin || '',
      pan: c.pan || '',
      businessType: c.businessType || 'Services',
      contactName: c.contactName || '',
      email: c.email || '',
      phone: c.phone || '',
      address: c.address || '',
      state: c.state || 'Maharashtra (27)',
      notes: c.notes || '',
      status: c.status || 'active',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organization || !firebaseUser) return;
    if (!form.name.trim()) {
      notify('error', 'Client business name is required.');
      return;
    }
    const gstinUpper = form.gstin.trim().toUpperCase();
    if (gstinUpper && !GSTIN_REGEX.test(gstinUpper)) {
      notify('error', 'Invalid GSTIN format. Expected 15 characters (e.g. 27AADFM8821B1Z2).');
      return;
    }

    setSaving(true);
    try {
      if (editingClient) {
        await updateClientRecord(organization.id, editingClient.id, {
          ...form,
          gstin: gstinUpper || null,
        });
        notify('success', `Updated client "${form.name.trim()}".`);
      } else {
        await createClient(organization.id, firebaseUser.uid, {
          ...form,
          gstin: gstinUpper || null,
        });
        notify('success', `Added client "${form.name.trim()}".`);
      }
      await refreshWorkspace(organization.id);
      setModalOpen(false);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save client.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: Client) => {
    if (!organization) return;
    setDeletingId(c.id);
    try {
      await deleteClientRecord(organization.id, c.id);
      if (selectedClient?.id === c.id) setSelectedClient(null);
      await refreshWorkspace(organization.id);
      notify('success', `Removed client "${c.name}".`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to delete client.');
    } finally {
      setDeletingId(null);
    }
  };

  const clientInvoices = useMemo(() => {
    if (!selectedClient) return [];
    return invoices.filter((i) => i.clientId === selectedClient.id);
  }, [selectedClient, invoices]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, GSTIN, or contact…"
              className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-shadow"
            />
          </div>
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            aria-label="Filter by state"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
          >
            <option value="all">All states</option>
            {availableStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="btn-press inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-950 hover:bg-indigo-600 rounded-xl whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Add client
        </button>
      </div>

      {/* Table or Empty */}
      {filteredClients.length === 0 ? (
        <div className="card-elevated rounded-2xl p-12 text-center">
          <Users className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-900 mb-1">
            {clients.length === 0 ? 'No clients added yet' : 'No matching clients found'}
          </p>
          <p className="text-xs text-slate-500 mb-5">
            {clients.length === 0
              ? 'Add business entities with GSTINs to organize invoices and generate client-wise reports.'
              : 'Try clearing your search or state filter.'}
          </p>
          {clients.length === 0 && (
            <button
              type="button"
              onClick={openAdd}
              className="btn-press px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
            >
              Add first client
            </button>
          )}
        </div>
      ) : (
        <div className="card-elevated rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Client name</th>
                  <th className="py-3 px-4">GSTIN</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-4 text-right">Invoices</th>
                  <th className="py-3 px-4 text-right">Total billed</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredClients.map((c) => {
                  const m = clientMetrics[c.id] || { count: 0, total: 0 };
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedClient(c)}
                      className="hover:bg-indigo-50/35 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">
                          {[c.businessType, c.contactName].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {c.gstin || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {c.state || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-800 text-right tabular-nums">
                        {m.count}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-slate-950 text-right tabular-nums whitespace-nowrap">
                        {formatInr(m.total)}
                      </td>
                      <td
                        className="py-3.5 px-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            aria-label={`Edit ${c.name}`}
                            className="p-1.5 text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === c.id}
                            onClick={() => handleDelete(c)}
                            aria-label={`Delete ${c.name}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === c.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Animated Client Detail Drawer */}
      <AnimatePresence>
        {selectedClient && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-950/35 backdrop-blur-xs"
              onClick={() => setSelectedClient(null)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.3, ease: EASE_APPLE }}
              className="relative z-10 w-full max-w-lg bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-950">
                    {selectedClient.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedClient.businessType || 'Business'} · {selectedClient.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedClient(null)}
                  aria-label="Close details"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 subtle-scroll">
                <dl className="grid grid-cols-2 gap-4 text-xs pb-6 border-b border-slate-100">
                  <div>
                    <dt className="text-slate-500 mb-0.5">GSTIN</dt>
                    <dd className="font-mono text-slate-900">{selectedClient.gstin || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 mb-0.5">PAN</dt>
                    <dd className="font-mono text-slate-900">{selectedClient.pan || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 mb-0.5">Contact</dt>
                    <dd className="text-slate-900">{selectedClient.contactName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 mb-0.5">State</dt>
                    <dd className="text-slate-900">{selectedClient.state || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 mb-0.5">Email</dt>
                    <dd className="text-slate-900 truncate">{selectedClient.email || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 mb-0.5">Phone</dt>
                    <dd className="text-slate-900">{selectedClient.phone || '—'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500 mb-0.5">Address</dt>
                    <dd className="text-slate-900">{selectedClient.address || '—'}</dd>
                  </div>
                </dl>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">
                    Invoice history ({clientInvoices.length})
                  </h3>
                  {clientInvoices.length === 0 ? (
                    <p className="text-xs text-slate-500">No invoices assigned to this client yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {clientInvoices.map((inv) => (
                        <button
                          key={inv.id}
                          type="button"
                          onClick={() => {
                            setSelectedClient(null);
                            onOpenInvoice(inv);
                          }}
                          className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-indigo-50/40 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-xs text-slate-900 truncate">
                              {inv.invoiceNumber || inv.fileName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {inv.supplierName || 'Unknown supplier'} · {formatCompactDate(inv.invoiceDate)}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-xs text-slate-900 tabular-nums">
                              {formatInr(inv.totalAmount)}
                            </p>
                            <div className="mt-0.5">
                              <InvoiceStatusText status={inv.status} />
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Animated Add/Edit Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
              onClick={() => setModalOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.24, ease: EASE_APPLE }}
              className="relative z-10 w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
            >
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-950">
                  {editingClient ? 'Edit client' : 'Add new client'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto subtle-scroll">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Business name *</label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="Arjun Precision Textiles LLP"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">GSTIN</label>
                    <input
                      type="text"
                      maxLength={15}
                      value={form.gstin}
                      onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))}
                      placeholder="24AAKFA4921M1Z3"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">PAN</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={form.pan}
                      onChange={(e) => setForm((f) => ({ ...f, pan: e.target.value.toUpperCase() }))}
                      placeholder="AAKFA4921M"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Business type</label>
                    <select
                      value={form.businessType}
                      onChange={(e) => setForm((f) => ({ ...f, businessType: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    >
                      <option>Services</option>
                      <option>Manufacturing</option>
                      <option>Retail Trade</option>
                      <option>Wholesale &amp; Distribution</option>
                      <option>Transport &amp; Freight</option>
                      <option>Professional Practice</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">State</label>
                    <select
                      value={form.state}
                      onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Contact person</label>
                    <input
                      type="text"
                      value={form.contactName}
                      onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                    <textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl resize-none"
                    />
                  </div>
                </div>
                <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn-press inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    {editingClient ? 'Save changes' : 'Add client'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
