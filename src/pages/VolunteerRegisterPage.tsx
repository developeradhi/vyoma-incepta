import { useState } from 'react';
import { CheckCircle2, UserPlus } from 'lucide-react';

export function VolunteerRegisterPage() {
  const [name, setName] = useState('');
  const [usn, setUsn] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [className, setClassName] = useState('');
  const [section, setSection] = useState('');
  const [department, setDepartment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/volunteers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, usn, email, mobile, className, section, department }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed.');
      } else {
        setDone(true);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-[#2A2229] bg-[#0B0A0F] p-6 sm:p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#E8C4B0]/30 bg-[#101015] text-[#E8C4B0]">
            <UserPlus className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#F4E9E4]">
            Volunteer Registration
          </h1>
          <p className="text-xs text-[#B89AA2]">
            Enter your details below. Fields marked with <span className="text-rose-400">*</span> are compulsory.
          </p>
        </div>

        {done ? (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-6 text-center space-y-2">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
            <div className="font-serif text-lg font-bold text-[#F4E9E4]">Thank You for Registering!</div>
            <p className="text-xs text-[#B89AA2]">Your volunteer details have been recorded for the organizing team.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">
                  Full Name <span className="text-rose-400">*</span>
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">
                  USN <span className="text-rose-400">*</span>
                </label>
                <input
                  required
                  value={usn}
                  onChange={(e) => setUsn(e.target.value.toUpperCase())}
                  placeholder="e.g. 4BD23CS001"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 font-mono text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">
                  Email <span className="text-rose-400">*</span>
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">
                  Mobile Number <span className="text-rose-400">*</span>
                </label>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 font-mono text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">
                  Class / Semester (Optional)
                </label>
                <input
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g. 5th Sem"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">
                  Section (Optional)
                </label>
                <input
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g. A"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">
                  Department (Optional)
                </label>
                <input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. CSE, ISE, ECE..."
                  className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#E8C4B0] py-2.5 font-mono text-xs font-bold uppercase text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
            >
              {busy ? 'Submitting...' : 'Submit Volunteer Info'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
