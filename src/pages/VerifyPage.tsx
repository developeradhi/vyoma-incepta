import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Search, ShieldCheck, XCircle } from 'lucide-react';

interface VerifyResult {
  verified: boolean;
  code?: string;
  teamName?: string;
  members?: string[];
  certId?: string;
  certMemberName?: string;
  certificateTitle?: string;
  eventTitle?: string;
  status?: string;
  error?: string;
}

export function VerifyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = searchParams.get('code') || '';
  const certParam = searchParams.get('cert') || '';
  const certMemberIdx = (() => {
    const m = certParam.match(/-(\d+)$/);
    return m ? Math.max(0, Number(m[1]) - 1) : -1;
  })();
  const [codeInput, setCodeInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  const runVerify = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setResult(null);
    try {
      const certQs = certParam ? `&cert=${encodeURIComponent(certParam)}` : '';
      const res = await fetch(`/api/verify?code=${encodeURIComponent(clean)}${certQs}`, { cache: 'no-store' });
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({ verified: false, error: 'Unable to verify right now. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode.trim()) {
      void runVerify(initialCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (!clean) return;
    setSearchParams({ code: clean });
    void runVerify(clean);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
      <div className="rounded-2xl border border-[#2A2229] bg-[#0B0A0F] p-6 sm:p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#E8C4B0]/30 bg-[#101015] text-[#E8C4B0]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#F4E9E4]">
            Certificate &amp; Team Verification
          </h1>
          <p className="text-xs text-[#B89AA2]">
            Enter an 8-digit Certificate ID or Team Code to verify official participation and registration.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder="Enter Certificate ID or Team Code"
            className="flex-1 rounded-xl border border-[#2A2229] bg-[#101015] px-4 py-2.5 font-mono text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
          />
          <button
            type="submit"
            disabled={loading || !codeInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8C4B0] px-5 py-2.5 font-mono text-xs font-bold uppercase text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            {loading ? 'Checking...' : 'Verify'}
          </button>
        </form>

        {result && (
          result.verified ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-300 font-mono text-xs font-bold uppercase">
                <CheckCircle2 className="h-4 w-4" />
                Verified and approved by Incepta Vyoma
              </div>
              {result.certificateTitle === 'Volunteer Certificate' ? (
                <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                  <div className="sm:col-span-2">
                    <div className="font-mono text-[10px] uppercase text-[#B89AA2]">Volunteer</div>
                    <div className="mt-0.5 font-semibold text-[#F4E9E4]">
                      {result.certMemberName || result.members?.[0] || '—'}
                    </div>
                  </div>
                  {(certParam || result.certId) && (
                    <div className="sm:col-span-2">
                      <div className="font-mono text-[10px] uppercase text-[#B89AA2]">Certificate ID</div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-[#E8C4B0] break-all">{result.certId || certParam}</div>
                    </div>
                  )}
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#B89AA2]">Certificate</div>
                    <div className="mt-0.5 font-semibold text-[#E8C4B0]">Volunteer Certificate</div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#B89AA2]">Event</div>
                    <div className="mt-0.5 font-semibold text-[#F4E9E4]">{result.eventTitle}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#B89AA2]">Status</div>
                    <div className="mt-0.5 font-mono font-bold uppercase text-emerald-300">VERIFIED</div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#B89AA2]">Team Name</div>
                    <div className="mt-0.5 font-semibold text-[#F4E9E4]">{result.teamName}</div>
                  </div>
                  {(certParam || result.certId) && (
                    <div className="sm:col-span-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#8C7077]">Certificate ID</span>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-[#E8C4B0] break-all">{result.certId || certParam}</div>
                      {(result.certMemberName || (certMemberIdx >= 0 && Array.isArray(result.members) && result.members[certMemberIdx])) && (
                        <div className="mt-1 text-xs text-[#F4E9E4]">
                          Participant: <span className="font-semibold">{result.certMemberName || result.members?.[certMemberIdx]}</span>
                        </div>
                      )}
                      {result.certificateTitle && (
                        <div className="mt-1 text-xs text-[#E8C4B0]">
                          Certificate: <span className="font-semibold">{result.certificateTitle}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#B89AA2]">Team Code</div>
                    <div className="mt-0.5 font-mono font-bold text-[#E8C4B0]">{result.code}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#B89AA2]">Event</div>
                    <div className="mt-0.5 font-semibold text-[#F4E9E4]">{result.eventTitle}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#B89AA2]">Status</div>
                    <div className="mt-0.5 font-mono font-bold uppercase text-emerald-300">{result.status}</div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/25 p-4 text-xs text-rose-300">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>{result.error || 'No matching team found.'}</span>
            </div>
          )
        )}
      </div>
    </div>
  );
}
