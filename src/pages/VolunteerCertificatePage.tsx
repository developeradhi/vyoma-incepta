import { useState } from 'react';
import { Award, CheckCircle2, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function VolunteerCertificatePage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [usn, setUsn] = useState('');
  const [department, setDepartment] = useState('');
  const [role, setRole] = useState<'volunteer' | 'organizer'>('volunteer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/volunteer-certificate-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          usn: usn.trim().toUpperCase(),
          department: department.trim(),
          role,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not submit your details. Please try again.');
        return;
      }
      setSubmitted(true);
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07070A] px-4 py-12 text-[#F4E9E4]">
      <div className="mx-auto max-w-lg">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#B89AA2] hover:text-[#E8C4B0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>

        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8C4B0]/15 text-[#E8C4B0]">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold text-[#F4E9E4]">
                Volunteer Details Form
              </h1>
              <p className="text-xs text-[#B89AA2]">
                INCEPTA 2026 — BIET Davangere
              </p>
            </div>
          </div>

          {submitted ? (
            <div className="mt-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center space-y-3">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
              <h2 className="text-sm font-bold text-emerald-300">Details Submitted</h2>
              <p className="text-xs text-[#C8B2B9]">
                Thank you, <span className="font-semibold text-white">{name}</span>. Your details have been recorded.
              </p>
              <button
                type="button"
                onClick={() => {
                  setName('');
                  setEmail('');
                  setPhone('');
                  setUsn('');
                  setDepartment('');
                  setRole('volunteer');
                  setSubmitted(false);
                }}
                className="rounded-lg border border-[#2A2229] bg-[#141115] px-4 py-2 text-xs font-semibold text-[#E8C4B0] hover:border-[#E8C4B0]"
              >
                Submit Another Response
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                  Full Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                  Email Address *
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                    Role *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'volunteer')}
                    className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  >
                    <option value="volunteer">Volunteer</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                    Phone Number *
                  </label>
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                    USN (Optional)
                  </label>
                  <input
                    value={usn}
                    onChange={(e) => setUsn(e.target.value)}
                    placeholder="e.g. 4BD24CS001"
                    className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                    Department (Optional)
                  </label>
                  <input
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. CSE / ISE"
                    className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#E8C4B0] py-2.5 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50 transition-colors"
              >
                {busy ? 'Submitting...' : 'Submit Details'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
