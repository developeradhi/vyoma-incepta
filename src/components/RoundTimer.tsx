import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export function RoundTimer({ durationMinutes }: { durationMinutes: number }) {
  const [secondsLeft, setSecondsLeft] = useState(durationMinutes * 60);

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const hrs = Math.floor(secondsLeft / 3600);
  const mins = Math.floor((secondsLeft % 3600) / 60);
  const secs = secondsLeft % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <span className="inline-flex items-center gap-1.5 border border-[#D94E28] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#D94E28]">
      <Clock className="h-3 w-3" />
      {hrs > 0 ? `${pad(hrs)}:` : ''}
      {pad(mins)}:{pad(secs)}
    </span>
  );
}
