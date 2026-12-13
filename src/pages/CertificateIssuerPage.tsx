import { useMemo, useState } from 'react';
import { Award, CheckCircle, Clock, FileUp, Send, XCircle } from 'lucide-react';
import { useCampus } from '../store/CampusContext';

interface CertificateTemplate {
  id: string;
  name: string;
  category: string;
  description?: string;
  templateUrl: string;
  uploadedBy: string;
  uploadedAt: string;
  status: 'pending_approval' | 'approved' | 'rejected';
  rejectionReason?: string;
}

interface CertificateRequest {
  id: string;
  templateId: string;
  templateName: string;
  category: string;
  teamCodes: string[];
  note?: string;
  requestedBy: string;
  requestedAt: string;
  status: 'pending_approval' | 'approved' | 'rejected';
  rejectionReason?: string;
}

export function CertificateIssuerPage() {
  const { events, tickets, notify, refreshBootstrap } = useCampus();
  const mainEvent = events.find((e) => e.id === 'evt-hackbiet') ?? events[0];

  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState('participation');
  const [tplDesc, setTplDesc] = useState('');
  const [tplUrl, setTplUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [teamQuery, setTeamQuery] = useState('');
  const [reqNote, setReqNote] = useState('');
  const [editTeamCode, setEditTeamCode] = useState('');
  const [editMemberIndex, setEditMemberIndex] = useState(0);
  const [editNewName, setEditNewName] = useState('');
  const [editNewEmail, setEditNewEmail] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);
  const [staffCertModal, setStaffCertModal] = useState(false);
  const [volunteerIntakeList, setVolunteerIntakeList] = useState<Array<{ id: string; name: string; email: string; usn?: string; department?: string; role?: string; alreadySent?: boolean }>>([]);
  const [loadingVolunteers, setLoadingVolunteers] = useState(false);
  const [staffTemplateId, setStaffTemplateId] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<'organizer' | 'volunteer'>('organizer');
  const [staffRecipients, setStaffRecipients] = useState<Array<{ name: string; email: string; role: string }>>([]);
  const [submittingStaff, setSubmittingStaff] = useState(false);

  const templates = ((mainEvent as unknown as { certificateTemplates?: CertificateTemplate[] })?.certificateTemplates ?? []);
  const requests = ((mainEvent as unknown as { certificateRequests?: CertificateRequest[] })?.certificateRequests ?? []);

  const eventTickets = useMemo(
    () => tickets.filter((t) => !mainEvent || t.eventId === mainEvent.id),
    [tickets, mainEvent]
  );

  const filteredTickets = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    if (!q) return eventTickets;
    return eventTickets.filter(
      (t) =>
        t.teamName.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.userName.toLowerCase().includes(q)
    );
  }, [eventTickets, teamQuery]);

  const authHeaders = () => {
    const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 450 * 1024) {
      notify('Template file must be under 450 KB (or paste an HTTPS URL).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setTplUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleUploadTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!mainEvent || !tplName.trim() || !tplUrl.trim()) return;
    setUploading(true);
    try {
      const res = await fetch(`/api/events/${mainEvent.id}/certificates/templates`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: tplName.trim(),
          category: tplCategory,
          description: tplDesc.trim(),
          templateUrl: tplUrl.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || 'Failed to upload template');
        return;
      }
      notify('Template uploaded and sent to Superadmin for approval.');
      setTplName('');
      setTplDesc('');
      setTplUrl('');
      await refreshBootstrap();
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!mainEvent || !selectedTemplateId || selectedCodes.length === 0) return;
    setSubmittingReq(true);
    try {
      const res = await fetch(`/api/events/${mainEvent.id}/certificates/requests`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          templateId: selectedTemplateId,
          teamCodes: selectedCodes,
          note: reqNote.trim(),
          recipientUpdates:
            editTeamCode && (editNewName.trim() || editNewEmail.trim())
              ? [
                  {
                    teamCode: editTeamCode,
                    memberIndex: editMemberIndex,
                    newName: editNewName.trim(),
                    newEmail: editNewEmail.trim(),
                  },
                ]
              : [],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || 'Failed to submit issuance request');
        return;
      }
      notify(`Submitted certificate batch (${selectedCodes.length} teams) for Superadmin approval.`);
      setSelectedCodes([]);
      setReqNote('');
      await refreshBootstrap();
    } finally {
      setSubmittingReq(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 text-[#F4E9E4]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2A2229] pb-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-[#E8C4B0]">
            Certificate Issuer Console
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold">
            Certificate Templates &amp; Issuance
          </h1>
          <p className="mt-1 text-xs text-[#B89AA2]">
            Upload certificate templates and assign which certificate each team, organizer, or volunteer should receive. All uploads and batches require Superadmin approval.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            setStaffCertModal(true);
            if (volunteerIntakeList.length === 0) {
              setLoadingVolunteers(true);
              try {
                const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token');
                const r = await fetch('/api/certificates/volunteer-intake', {
                  headers: token ? { Authorization: `Bearer ${token}` } : {},
                });
                const d = await r.json().catch(() => ({}));
                if (r.ok && Array.isArray(d.entries)) {
                  setVolunteerIntakeList(d.entries);
                }
              } finally {
                setLoadingVolunteers(false);
              }
            }
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#E8C4B0] px-4 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
        >
          <Award className="h-4 w-4" /> Issue Organizer / Volunteer Certificate
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upload Template */}
        <form
          onSubmit={handleUploadTemplate}
          className="space-y-4 rounded-2xl border border-[#2A2229] bg-[#101015] p-6"
        >
          <div className="flex items-center gap-2 text-[#E8C4B0]">
            <FileUp className="h-4 w-4" />
            <h2 className="font-serif text-xl font-bold">1. Upload Certificate Template</h2>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
              Template Name
            </label>
            <input
              required
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="e.g. INCEPTA 2026 Participation Certificate"
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
              Certificate Type
            </label>
            <select
              value={tplCategory}
              onChange={(e) => setTplCategory(e.target.value)}
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            >
              <option value="participation">Participation</option>
              <option value="winner_1">Winner — 1st Prize</option>
              <option value="winner_2">Winner — 2nd Prize</option>
              <option value="winner_3">Winner — 3rd Prize</option>
              <option value="volunteer">Volunteer</option>
              <option value="organizer">Organizer</option>
              <option value="special">Special Mention / Track</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
              Template File (PNG/JPG/PDF ≤ 450KB) or HTTPS Link
            </label>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <label className="cursor-pointer rounded-xl border border-[#E8C4B0]/60 bg-[#101015] px-4 py-2 font-mono text-xs font-semibold text-[#E8C4B0] transition hover:bg-[#1A161C]">
                Choose File
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
              {tplUrl.startsWith('data:') && (
                <span className="font-mono text-[11px] text-emerald-400">✓ File loaded</span>
              )}
            </div>
            <input
              required
              value={tplUrl}
              onChange={(e) => setTplUrl(e.target.value)}
              placeholder="Or paste template HTTPS URL..."
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
              Notes (Optional)
            </label>
            <input
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
              placeholder="Design notes or signatory details"
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            />
          </div>

          <button
            type="submit"
            disabled={uploading || !tplName.trim() || !tplUrl.trim()}
            className="w-full rounded-xl bg-[#E8C4B0] py-2.5 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
          >
            {uploading ? 'Uploading...' : 'Submit Template for Superadmin Approval'}
          </button>
        </form>

        {/* Assign Certificates to Teams */}
        <form
          onSubmit={handleCreateRequest}
          className="space-y-4 rounded-2xl border border-[#2A2229] bg-[#101015] p-6"
        >
          <div className="flex items-center gap-2 text-[#E8C4B0]">
            <Award className="h-4 w-4" />
            <h2 className="font-serif text-xl font-bold">2. Assign Certificate to Teams</h2>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
              Select Template
            </label>
            <select
              required
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            >
              <option value="">Choose a template...</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category}) — {t.status.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <input
              value={teamQuery}
              onChange={(e) => setTeamQuery(e.target.value)}
              placeholder="Search teams..."
              className="flex-1 rounded-xl border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            />
            <button
              type="button"
              onClick={() =>
                setSelectedCodes(
                  eventTickets.filter((t) => t.status === 'confirmed').map((t) => t.code)
                )
              }
              className="rounded-lg border border-[#E8C4B0]/40 px-3 py-2 font-mono text-[11px] text-[#E8C4B0]"
            >
              Select All Confirmed
            </button>
          </div>

          <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-[#2A2229] bg-[#07070A] p-3">
            {filteredTickets.map((t) => {
              const checked = selectedCodes.includes(t.code);
              return (
                <label
                  key={t.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-[#18151D]"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedCodes((prev) =>
                          checked ? prev.filter((c) => c !== t.code) : [...prev, t.code]
                        )
                      }
                      className="accent-[#E8C4B0]"
                    />
                    <span className="font-semibold text-[#F4E9E4]">{t.teamName}</span>
                    <span className="font-mono text-[11px] text-[#B89AA2]">{t.code}</span>
                  </span>
                  <span className="font-mono text-[10px] uppercase text-[#E8C4B0]">{t.status}</span>
                </label>
              );
            })}
          </div>

          <div className="rounded-xl border border-[#2A2229] bg-[#07070A] p-3 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#E8C4B0]">
              Optional: Request Name / Email Correction (For Superadmin Approval)
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                value={editTeamCode}
                onChange={(e) => setEditTeamCode(e.target.value)}
                className="rounded-lg border border-[#2A2229] bg-[#101015] px-2.5 py-1.5 text-xs text-[#F4E9E4] outline-none"
              >
                <option value="">Select Team (optional)...</option>
                {eventTickets.map((t) => (
                  <option key={t.id} value={t.code}>
                    {t.teamName} ({t.code})
                  </option>
                ))}
              </select>
              <select
                value={editMemberIndex}
                onChange={(e) => setEditMemberIndex(Number(e.target.value))}
                className="rounded-lg border border-[#2A2229] bg-[#101015] px-2.5 py-1.5 text-xs text-[#F4E9E4] outline-none"
              >
                <option value={0}>Leader (P1)</option>
                <option value={1}>Member 2 (P2)</option>
                <option value={2}>Member 3 (P3)</option>
                <option value={3}>Member 4 (P4)</option>
              </select>
            </div>
            {editTeamCode && (
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={editNewName}
                  onChange={(e) => setEditNewName(e.target.value)}
                  placeholder="Corrected Name"
                  className="rounded-lg border border-[#2A2229] bg-[#101015] px-2.5 py-1.5 text-xs text-[#F4E9E4] outline-none"
                />
                <input
                  type="email"
                  value={editNewEmail}
                  onChange={(e) => setEditNewEmail(e.target.value)}
                  placeholder="Corrected Email"
                  className="rounded-lg border border-[#2A2229] bg-[#101015] px-2.5 py-1.5 text-xs text-[#F4E9E4] outline-none"
                />
              </div>
            )}
          </div>

          <input
            value={reqNote}
            onChange={(e) => setReqNote(e.target.value)}
            placeholder="Note for Superadmin (optional)..."
            className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
          />

          <button
            type="submit"
            disabled={submittingReq || !selectedTemplateId || selectedCodes.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#E8C4B0] py-2.5 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {submittingReq
              ? 'Submitting...'
              : `Submit ${selectedCodes.length} Team(s) for Superadmin Approval`}
          </button>
        </form>
      </div>

      {/* Status Lists */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-5 space-y-3">
          <h3 className="font-serif text-lg font-bold">Uploaded Templates ({templates.length})</h3>
          {templates.length === 0 && (
            <p className="text-xs text-[#B89AA2]">No templates uploaded yet.</p>
          )}
          {templates.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#2A2229] bg-[#07070A] p-3 text-xs"
            >
              <div>
                <div className="font-semibold text-[#F4E9E4]">{t.name}</div>
                <div className="font-mono text-[10px] text-[#B89AA2]">{t.category}</div>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#E8C4B0]">
                {t.status === 'approved' ? (
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />
                ) : t.status === 'rejected' ? (
                  <XCircle className="h-3.5 w-3.5 text-rose-400" />
                ) : (
                  <Clock className="h-3.5 w-3.5 text-amber-400" />
                )}
                {t.status.replace('_', ' ')}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-5 space-y-3">
          <h3 className="font-serif text-lg font-bold">Issuance Batches ({requests.length})</h3>
          {requests.length === 0 && (
            <p className="text-xs text-[#B89AA2]">No issuance batches submitted yet.</p>
          )}
          {requests.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#2A2229] bg-[#07070A] p-3 text-xs"
            >
              <div>
                <div className="font-semibold text-[#F4E9E4]">{r.templateName}</div>
                <div className="font-mono text-[10px] text-[#B89AA2]">
                  {r.teamCodes.length} team(s) • {r.category}
                </div>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#E8C4B0]">
                {r.status === 'approved' ? (
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />
                ) : r.status === 'rejected' ? (
                  <XCircle className="h-3.5 w-3.5 text-rose-400" />
                ) : (
                  <Clock className="h-3.5 w-3.5 text-amber-400" />
                )}
                {r.status.replace('_', ' ')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {staffCertModal && mainEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#2A2229] bg-[#101015] p-6 text-[#F4E9E4] shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
            <h3 className="font-serif text-xl font-bold text-[#E8C4B0]">
              Issue Organizer / Volunteer Certificates
            </h3>
            <p className="text-xs text-[#B89AA2]">
              Enter Organizer or Volunteer details below and submit to Superadmin for approval (proceeds with Superadmin bulk password).
            </p>
            <select
              value={staffTemplateId}
              onChange={(e) => setStaffTemplateId(e.target.value)}
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none"
            >
              <option value="">Select Organizer / Volunteer Template...</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category})
                </option>
              ))}
            </select>
            <div className="rounded-xl border border-[#2A2229] bg-[#07070A] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#E8C4B0]">
                  Self-Registered Volunteers ({volunteerIntakeList.length})
                </span>
                {volunteerIntakeList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStaffRecipients((prev) => {
                        const existing = new Set(prev.map((p) => p.email.toLowerCase()));
                        const additions = volunteerIntakeList
                          .filter((v) => !v.alreadySent && v.email && !existing.has(v.email.toLowerCase()))
                          .map((v) => ({ name: v.name, email: v.email.toLowerCase(), role: 'volunteer' as const }));
                        return [...prev, ...additions];
                      });
                    }}
                    className="rounded border border-[#E8C4B0]/40 px-2 py-0.5 font-mono text-[10px] text-[#E8C4B0] hover:bg-[#E8C4B0]/10"
                  >
                    + Add All Volunteers
                  </button>
                )}
              </div>
              {loadingVolunteers ? (
                <p className="text-[11px] text-[#B89AA2]">Loading volunteers...</p>
              ) : volunteerIntakeList.length === 0 ? (
                <p className="text-[11px] text-[#B89AA2]">No self-registered volunteers found.</p>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {volunteerIntakeList.map((v) => {
                    const alreadyAdded = staffRecipients.some((r) => r.email.toLowerCase() === (v.email || '').toLowerCase());
                    return (
                      <div key={v.id} className="flex items-center justify-between gap-2 rounded border border-[#2A2229] px-2.5 py-1.5 text-[11px]">
                        <div className="truncate">
                          <span className="font-semibold text-[#F4E9E4]">{v.name}</span>{' '}
                          <span className="text-[#B89AA2]">({v.email}{v.usn ? ` • ${v.usn}` : ''})</span>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyAdded || v.alreadySent}
                          onClick={() => {
                            if (!v.email || v.alreadySent) return;
                            setStaffRecipients((prev) => [...prev, { name: v.name, email: v.email.toLowerCase(), role: 'volunteer' }]);
                          }}
                          className="shrink-0 rounded border border-[#E8C4B0]/40 px-2 py-0.5 font-mono text-[10px] text-[#E8C4B0] disabled:opacity-40"
                        >
                          {v.alreadySent ? 'Sent' : alreadyAdded ? 'Added' : '+ Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Full Name"
                className="rounded-xl border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none"
              />
              <input
                type="email"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="Email"
                className="rounded-xl border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none"
              />
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as 'organizer' | 'volunteer')}
                className="rounded-xl border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none"
              >
                <option value="organizer">Organizer</option>
                <option value="volunteer">Volunteer</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!staffName.trim() || !staffEmail.trim()) return;
                setStaffRecipients((prev) => [
                  ...prev,
                  { name: staffName.trim(), email: staffEmail.trim().toLowerCase(), role: staffRole },
                ]);
                setStaffName('');
                setStaffEmail('');
              }}
              className="rounded-lg border border-[#E8C4B0]/40 px-3 py-1.5 text-xs font-semibold text-[#E8C4B0]"
            >
              + Add to Batch ({staffRecipients.length})
            </button>
            {staffRecipients.length > 0 && (
              <div className="space-y-1 rounded-xl border border-[#2A2229] bg-[#07070A] p-3 text-xs">
                {staffRecipients.map((sr, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2">
                    <span>
                      <strong>{sr.name}</strong> ({sr.email}) • {sr.role}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStaffRecipients((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-300"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStaffCertModal(false)}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs text-[#B89AA2]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingStaff || !staffTemplateId || staffRecipients.length === 0}
                onClick={async () => {
                  setSubmittingStaff(true);
                  try {
                    const res = await fetch(`/api/events/${mainEvent.id}/certificates/requests`, {
                      method: 'POST',
                      headers: authHeaders(),
                      body: JSON.stringify({
                        templateId: staffTemplateId,
                        teamCodes: [],
                        customRecipients: staffRecipients,
                        note: 'Organizer / Volunteer Certificate Batch',
                      }),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      notify(data.error || 'Failed to submit batch');
                    } else {
                      notify('Submitted Organizer/Volunteer batch for Superadmin approval.');
                      setStaffRecipients([]);
                      setStaffCertModal(false);
                      await refreshBootstrap();
                    }
                  } finally {
                    setSubmittingStaff(false);
                  }
                }}
                className="rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold text-[#07070A] disabled:opacity-50"
              >
                {submittingStaff ? 'Submitting...' : 'Submit for Superadmin Approval'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
