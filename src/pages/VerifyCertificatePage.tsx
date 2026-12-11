import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Search, ShieldCheck, XCircle } from 'lucide-react';

interface VerifiedCert {
  certId: string;
  recipientName: string;
  role: string;
  teamName?: string;
  eventTitle: string;
  issuedAt?: string;
}

export default function VerifyCertificatePage() {
  const { certId: paramCertId } = useParams<{ certId?: string }>();
  const [certId, setCertId] = useState(paramCertId || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ verified: boolean; certificate?: VerifiedCert; error?: string } | null>(null);

  const verify = async (idToVerify: string) => {
    const clean = idToVerify.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(`/api/certificates/verify/${encodeURIComponent(clean)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.verified) {
        setResult({ verified: false, error: data.error || 'Certificate ID not found' });
        return;
      }
      setResult({ verified: true, certificate: data.certificate });
    } catch {
      setResult({ verified: false, error: 'Network error while verifying certificate' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paramCertId) {
      setCertId(paramCertId);
      void verify(paramCertId);
    }
  }, [paramCertId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void verify(certId);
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

        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8C4B0]/15 text-[#E8C4B0]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold text-[#F4E9E4]">
                Certificate Verification
              </h1>
              <p className="text-xs text-[#B89AA2]">
                INCEPTA 2026 — BIET Davangere
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              required
              value={certId}
              onChange={(e) => setCertId(e.target.value)}
              placeholder="Enter Certificate ID (e.g. CERT-INC-123456)"
              className="flex-1 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm font-mono text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            />
            <button
              type="submit"
              disabled={loading || !certId.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold uppercase text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              {loading ? 'Checking...' : 'Verify'}
            </button>
          </form>

          {result && result.verified && result.certificate && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-xs font-bold uppercase tracking-wider">Authentic &amp; Verified</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="text-[#9C8D8B]">Certificate ID</div>
                <div className="font-mono font-semibold text-[#F4E9E4]">{result.certificate.certId}</div>
                <div className="text-[#9C8D8B]">Recipient</div>
                <div className="font-semibold text-[#F4E9E4]">{result.certificate.recipientName}</div>
                <div className="text-[#9C8D8B]">Role / Award</div>
                <div className="capitalize text-[#E8C4B0]">{result.certificate.role}</div>
                {result.certificate.teamName && (
                  <>
                    <div className="text-[#9C8D8B]">Team</div>
                    <div className="text-[#F4E9E4]">{result.certificate.teamName}</div>
                  </>
                )}
                <div className="text-[#9C8D8B]">Event</div>
                <div className="text-[#F4E9E4]">{result.certificate.eventTitle}</div>
              </div>
            </div>
          )}

          {result && !result.verified && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-center gap-2.5 text-xs text-rose-300">
              <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
              <span>{result.error || 'Certificate ID not found.'}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
