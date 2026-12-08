import { BookOpen, CheckCircle2, ExternalLink } from 'lucide-react';

export function InceptaGuidelines() {
  return (
    <section className="space-y-6 rounded-sm border-2 border-[#141413] bg-white p-6 shadow-sm">
      <div className="border-b border-[#E4E0D8] pb-4">
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D94E28]">
          <BookOpen className="h-4 w-4" />
          Technical Event &bull; Participant Handbook
        </div>
        <h2 className="mt-1 font-serif text-2xl font-bold text-[#141413]">
          INCEPTA &ndash; Round-Wise Guidelines
        </h2>
        <p className="mt-1 text-xs text-[#4A4843]">
          8&ndash;10 December 2026 (3 Days) &bull; 2:00 PM &ndash; 4:00 PM &bull; SSM Cultural Hall
        </p>
      </div>

      {/* Round 1 */}
      <div className="space-y-3 rounded-sm border border-[#E4E0D8] bg-[#FAF9F6] p-4">
        <div className="font-mono text-[11px] font-bold uppercase text-[#D94E28]">
          Day 1 &bull; 8 December 2026 &bull; 2:00 PM &ndash; 4:00 PM
        </div>
        <h3 className="font-serif text-lg font-bold text-[#141413]">
          Round 1 &ndash; Creative Design Challenge (Canva Free Version Only)
        </h3>
        <p className="text-xs text-[#4A4843]">
          Participants will be given five different themes. Each team must choose any <strong>ONE</strong> theme and create a <strong>Digital Poster</strong> using <strong>Canva (Free Version Only)</strong>. Canva Pro, any Pro plan, or premium elements are strictly not allowed.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="font-mono text-[11px] font-bold uppercase text-[#141413]">Judging Criteria (100 Marks)</div>
            <ul className="mt-1.5 space-y-1 text-xs text-[#4A4843]">
              <li>&bull; Creativity and Originality: <strong>30</strong></li>
              <li>&bull; Visual Design and Layout: <strong>25</strong></li>
              <li>&bull; Relevance to Selected Theme: <strong>25</strong></li>
              <li>&bull; Clarity of Communication: <strong>20</strong></li>
            </ul>
          </div>
          <div>
            <div className="font-mono text-[11px] font-bold uppercase text-[#141413]">Rules</div>
            <ul className="mt-1.5 space-y-1 text-xs text-[#4A4843]">
              <li>&bull; Original posters only; copying is not allowed.</li>
              <li>&bull; Free version of Canva only (no Pro/premium).</li>
              <li>&bull; Submit Digital Poster within the announced time.</li>
              <li>&bull; Judges&apos; decision will be final.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Round 2 */}
      <div className="space-y-3 rounded-sm border border-[#E4E0D8] bg-[#FAF9F6] p-4">
        <div className="font-mono text-[11px] font-bold uppercase text-[#D94E28]">
          Day 2 &bull; 9 December 2026 &bull; 2:00 PM &ndash; 4:00 PM
        </div>
        <h3 className="font-serif text-lg font-bold text-[#141413]">
          Round 2 &ndash; C Programming Quiz (30 Questions)
        </h3>
        <p className="text-xs text-[#4A4843]">
          A 30-question C Programming quiz held on Day 2. <strong>There is no negative marking.</strong> Exact test duration and marks per question will be announced by coordinators at the start of the round.
        </p>
        <ul className="space-y-1 text-xs text-[#4A4843]">
          <li>&bull; Maintain silence and discipline; do not discuss answers or disturb others.</li>
          <li>&bull; Mobile phones, notes, or external internet assistance are not allowed.</li>
          <li>&bull; Submit within the announced time and follow coordinator instructions.</li>
        </ul>
      </div>

      {/* Round 3 */}
      <div className="space-y-3 rounded-sm border border-[#E4E0D8] bg-[#FAF9F6] p-4">
        <div className="font-mono text-[11px] font-bold uppercase text-[#D94E28]">
          Day 3 &bull; 10 December 2026 &bull; 2:00 PM &ndash; 4:00 PM
        </div>
        <h3 className="font-serif text-lg font-bold text-[#141413]">
          Round 3 &ndash; Website Building Challenge (Google AI Studio)
        </h3>
        <p className="text-xs text-[#4A4843]">
          Beginner-friendly round: choose any <strong>ONE</strong> of five problem statements and build a simple website using{' '}
          <a
            href="https://aistudio.google.com/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-[#D94E28] underline"
          >
            Google AI Studio <ExternalLink className="h-3 w-3" />
          </a>
          . No prior coding or AI tool experience required.
        </p>
        <ol className="list-decimal space-y-1 pl-4 text-xs text-[#4A4843]">
          <li>Open <strong>aistudio.google.com</strong> in Chrome and sign in with a Google account.</li>
          <li>Open the website-building / build interface and start a new task.</li>
          <li>Write a clear instruction describing the website (event details, date, venue, registration, contact, mobile-friendly).</li>
          <li>Submit the prompt and let AI generate the website.</li>
          <li>Refine the design with follow-up prompts (colors, sections, mobile layout).</li>
          <li>Preview and verify all required information is present.</li>
        </ol>
      </div>

      {/* Final Participant Guidelines */}
      <div className="rounded-sm border border-[#E4E0D8] bg-[#FAF9F6] p-4">
        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-[#141413]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
          Final Participant Guidelines
        </div>
        <ul className="mt-2 grid gap-1.5 text-xs text-[#4A4843] sm:grid-cols-2">
          <li>&bull; Maintain discipline throughout the event.</li>
          <li>&bull; Listen carefully to coordinator instructions.</li>
          <li>&bull; Complete each round within the announced time.</li>
          <li>&bull; Do not copy another participant&apos;s work.</li>
          <li>&bull; Respect other participants and coordinators.</li>
          <li>&bull; Contact coordinators for any doubts or technical issues.</li>
        </ul>
      </div>
    </section>
  );
}
