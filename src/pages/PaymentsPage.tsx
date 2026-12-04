import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle,
  Clock,
  Copy,
  CreditCard,
  Download,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { exportToCsv } from '../utils/exportCsv';

export function PaymentsPage() {
  const {
    currentUser,
    events,
    payments,
    fetchPayments,
    approvePayment,
    rejectPayment,
    revertPayment,
    deletePaymentRequest,
  } = useCampus();

  const authorized =
    currentUser &&
    ['treasurer', 'admin', 'superadmin'].includes(currentUser.role);
  const canApprovePayments =
    currentUser &&
    ['treasurer', 'superadmin'].includes(currentUser.role);

  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [query, setQuery] = useState('');
  const [copiedUtr, setCopiedUtr] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('Invalid or unverified UPI note');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; teamName: string } | null>(null);
  const [revertTarget, setRevertTarget] = useState<{ id: string; teamName: string } | null>(null);
  const [actionPassword, setActionPassword] = useState('');
  const [actionError, setActionError] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authorized) return;
    fetchPayments();
    const timer = setInterval(() => {
      if (!document.hidden) fetchPayments();
    }, 8000);
    return () => clearInterval(timer);
  }, [authorized]);

  const counts = useMemo(() => {
    const pending = payments.filter((p) => p.status === 'pending').length;
    const approvedList = payments.filter((p) => p.status === 'approved');
    const approved = approvedList.length;
    const rejected = payments.filter((p) => p.status === 'rejected').length;
    const feeByEventId = new Map(events.map((ev) => [ev.id, Number(ev.studentFee) || 0]));
    const collected = approvedList.reduce((sum, p) => {
      const amt = Number(p.amount);
      if (amt > 0) return sum + amt;
      const fallbackFee = feeByEventId.get(p.eventId) ?? 0;
      return sum + fallbackFee;
    }, 0);
    return { pending, approved, rejected, collected };
  }, [payments, events]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payments.filter((p) => {
      if (filter !== 'all' && p.status !== filter) return false;
      if (!q) return true;
      return (
        p.teamName.toLowerCase().includes(q) ||
        p.utrNumber.toLowerCase().includes(q) ||
        p.userName.toLowerCase().includes(q) ||
        p.userEmail.toLowerCase().includes(q)
      );
    });
  }, [payments, filter, query]);

  if (!authorized) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-10">
          <CreditCard className="mx-auto h-10 w-10 text-[#E8C4B0]" />
          <h1 className="mt-3 font-serif text-2xl font-bold text-[#F4E9E4]">
            Payment Desk Access Required
          </h1>
          <p className="mt-1.5 text-sm text-[#B89AA2]">
            Sign in with a Payment Manager (Treasurer) or Superadmin account to approve payments.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-block rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const exportCsv = () => {
    const headers = ['Payment ID', 'Team', 'Payer', 'Email', 'Amount', 'UTR', 'Status', 'Submitted At'];
    const rows = filtered.map((p) => [
      p.id,
      p.teamName,
      p.userName,
      p.userEmail,
      String(p.amount),
      p.utrNumber,
      p.status,
      p.submittedAt,
    ]);
    exportToCsv(`incepta_payments_${filter}`, headers, rows);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2A2229] pb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
            <CreditCard className="h-3.5 w-3.5" /> Payment Verification Desk &bull; {currentUser.role}
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4] sm:text-4xl">
            UPI Payment Approvals
          </h1>
          <p className="mt-1 text-xs text-[#B89AA2]">
            Verify incoming UPI UTR references and approve team passes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isRefreshing}
            onClick={async () => {
              if (isRefreshing) return;
              setIsRefreshing(true);
              try {
                await Promise.all([
                  fetchPayments(),
                  new Promise((r) => setTimeout(r, 350)),
                ]);
              } finally {
                setIsRefreshing(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2229] bg-[#101015] px-3.5 py-2 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0] disabled:opacity-70"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />{' '}
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C4B0] px-3.5 py-2 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#2A2229] bg-[#101015] p-4">
          <span className="font-mono text-[10px] uppercase text-[#B89AA2]">Pending Review</span>
          <div className="mt-1 font-mono text-2xl font-bold text-[#F2D9A6]">{counts.pending}</div>
        </div>
        <div className="rounded-xl border border-[#2A2229] bg-[#101015] p-4">
          <span className="font-mono text-[10px] uppercase text-[#B89AA2]">Approved</span>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400">{counts.approved}</div>
        </div>
        <div className="rounded-xl border border-[#2A2229] bg-[#101015] p-4">
          <span className="font-mono text-[10px] uppercase text-[#B89AA2]">Rejected</span>
          <div className="mt-1 font-mono text-2xl font-bold text-[#C98B9B]">{counts.rejected}</div>
        </div>
        <div className="rounded-xl border border-[#2A2229] bg-[#101015] p-4">
          <span className="font-mono text-[10px] uppercase text-[#B89AA2]">Verified Collection</span>
          <div className="mt-1 font-mono text-2xl font-bold text-[#E8C4B0]">₹{counts.collected}</div>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#2A2229] bg-[#101015] p-1">
          {(['pending', 'approved', 'rejected', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                filter === tab
                  ? 'bg-[#E8C4B0] text-[#07070A]'
                  : 'text-[#B89AA2] hover:text-[#F4E9E4]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#B89AA2]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search team, UTR, name, email..."
            className="w-full rounded-xl border border-[#2A2229] bg-[#101015] py-2 pl-9 pr-3 text-xs text-[#F4E9E4] placeholder:text-[#B89AA2] outline-none focus:border-[#E8C4B0]"
          />
        </div>
      </div>

      {/* Payments List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2A2229] bg-[#101015] p-12 text-center text-sm text-[#B89AA2]">
          No {filter === 'all' ? '' : filter} payment records found.
        </div>
      ) : (
        <div className="divide-y divide-[#2A2229] overflow-hidden rounded-2xl border border-[#2A2229] bg-[#101015]">
          {filtered.map((p) => {
            const isPending = p.status === 'pending';
            return (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-bold text-[#F4E9E4]">{p.teamName}</span>
                    <span className="font-mono text-xs font-bold text-[#F2D9A6]">₹{p.amount}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        p.status === 'approved'
                          ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/60'
                          : p.status === 'rejected'
                            ? 'bg-rose-950/80 text-rose-300 border border-rose-700/60'
                            : 'bg-amber-950/80 text-amber-300 border border-amber-700/60'
                      }`}
                    >
                      {p.status === 'approved' ? (
                        <CheckCircle className="h-3 w-3" />
                      ) : p.status === 'rejected' ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {p.status}
                    </span>
                  </div>
                  <div className="text-xs text-[#B89AA2]">
                    Payer: <strong className="text-[#F4E9E4]">{p.userName}</strong> ({p.userEmail})
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                    <span className="text-[#B89AA2]">UTR:</span>
                    <span className="rounded border border-[#2A2229] bg-[#07070A] px-2 py-0.5 font-bold text-[#E8C4B0]">
                      {p.utrNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(p.utrNumber);
                        setCopiedUtr(p.id);
                        setTimeout(() => setCopiedUtr(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-[#B89AA2] hover:text-[#F4E9E4]"
                    >
                      {copiedUtr === p.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      Copy
                    </button>
                  </div>
                </div>

                {isPending ? (
                  <div className="flex flex-wrap gap-2">
                    {canApprovePayments && (
                      <>
                        <button
                          type="button"
                          disabled={processingId === p.id}
                          onClick={async () => {
                            setProcessingId(p.id);
                            await approvePayment(p.id);
                            setProcessingId(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#166534] disabled:opacity-50"
                        >
                          <CheckCircle className="h-3.5 w-3.5" />{' '}
                          {processingId === p.id ? 'Approving...' : 'Approve & Issue Pass'}
                        </button>
                        <button
                          type="button"
                          disabled={processingId === p.id}
                          onClick={() => {
                            setRejectId(p.id);
                            setRejectReason('Invalid or unverified UPI note');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-950/40 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-900/60 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}
                    {currentUser?.role === 'superadmin' && (
                      <button
                        type="button"
                        disabled={processingId === p.id}
                        onClick={() => {
                          setActionPassword('');
                          setActionError('');
                          setDeleteTarget({ id: p.id, teamName: p.teamName });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-[#07070A] px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-950/40 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete Request
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-end gap-1.5 text-right font-mono text-[11px] text-[#B89AA2]">
                    {p.reviewedBy ? `Reviewed by ${p.reviewedBy}` : ''}
                    {p.rejectionReason && (
                      <div className="mt-0.5 text-rose-300 flex items-center justify-end gap-1">
                        <AlertCircle className="h-3 w-3" /> {p.rejectionReason}
                      </div>
                    )}
                    {currentUser?.role === 'superadmin' && (
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={processingId === p.id}
                          onClick={() => {
                            setActionPassword('');
                            setActionError('');
                            setRevertTarget({ id: p.id, teamName: p.teamName });
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/30 px-2.5 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-900/40 disabled:opacity-50"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Revert to Pending
                        </button>
                        <button
                          type="button"
                          disabled={processingId === p.id}
                          onClick={() => {
                            setActionPassword('');
                            setActionError('');
                            setDeleteTarget({ id: p.id, teamName: p.teamName });
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-[#07070A] px-2.5 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-950/40 disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" /> Delete Request
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#101015] p-6 space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#F4E9E4]">Reject Payment</h2>
            <p className="text-xs text-[#B89AA2]">
              Provide a reason for rejecting this UTR submission:
            </p>
            <input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectId(null)}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#F4E9E4]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingId === rejectId}
                onClick={async () => {
                  const id = rejectId;
                  setProcessingId(id);
                  await rejectPayment(id, rejectReason.trim() || 'Invalid payment');
                  setProcessingId(null);
                  setRejectId(null);
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {processingId === rejectId ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#101015] p-6 space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#F4E9E4]">Delete Payment &amp; Team</h2>
            <p className="text-xs text-[#B89AA2]">
              This will permanently delete the payment request, team <strong className="text-[#F4E9E4]">{deleteTarget.teamName}</strong>, and erase their registered participant emails so they can register again from scratch.
            </p>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-[#E8C4B0]">
                Superadmin Password / Action Passkey
              </label>
              <input
                type="password"
                value={actionPassword}
                onChange={(e) => setActionPassword(e.target.value)}
                placeholder="Enter admin password or passkey"
                className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-xs text-[#F4E9E4] outline-none focus:border-rose-400"
              />
              {actionError && <p className="text-[11px] text-rose-400">{actionError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setActionPassword('');
                  setActionError('');
                }}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#F4E9E4]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingId === deleteTarget.id || !actionPassword.trim()}
                onClick={async () => {
                  const id = deleteTarget.id;
                  setProcessingId(id);
                  setActionError('');
                  const res = await deletePaymentRequest(id, actionPassword);
                  setProcessingId(null);
                  if (res.ok) {
                    setDeleteTarget(null);
                    setActionPassword('');
                  } else {
                    setActionError(res.error || 'Invalid password. Deletion blocked.');
                  }
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {processingId === deleteTarget.id ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {revertTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#101015] p-6 space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#F4E9E4]">Revert Payment to Pending</h2>
            <p className="text-xs text-[#B89AA2]">
              Enter the admin password or action passkey to revert <strong className="text-[#F4E9E4]">{revertTarget.teamName}</strong> back to pending and lock their QR pass.
            </p>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-[#E8C4B0]">
                Superadmin Password / Action Passkey
              </label>
              <input
                type="password"
                value={actionPassword}
                onChange={(e) => setActionPassword(e.target.value)}
                placeholder="Enter admin password or passkey"
                className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-xs text-[#F4E9E4] outline-none focus:border-amber-400"
              />
              {actionError && <p className="text-[11px] text-rose-400">{actionError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRevertTarget(null);
                  setActionPassword('');
                  setActionError('');
                }}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#F4E9E4]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingId === revertTarget.id || !actionPassword.trim()}
                onClick={async () => {
                  const id = revertTarget.id;
                  setProcessingId(id);
                  setActionError('');
                  const res = await revertPayment(id, actionPassword);
                  setProcessingId(null);
                  if (res.ok) {
                    setRevertTarget(null);
                    setActionPassword('');
                  } else {
                    setActionError(res.error || 'Invalid password. Revert blocked.');
                  }
                }}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {processingId === revertTarget.id ? 'Reverting...' : 'Confirm Revert'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
