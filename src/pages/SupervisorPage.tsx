import { useState, useMemo } from 'react';
import {
  Shield,
  MapPin,
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  QrCode,
  Search,
  Gift,
  Utensils,
  Layers,
  Send,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { Link } from 'react-router-dom';

export function SupervisorPage() {
  const { currentUser, events, tickets, toggleTicketPerk, assignTicketSeat, notify } = useCampus();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'seated' | 'unseated'>('all');
  const [editingSeatId, setEditingSeatId] = useState<string | null>(null);
  const [seatInput, setSeatInput] = useState('');
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [sosIssue, setSosIssue] = useState('');
  const [isSubmittingSos, setIsSubmittingSos] = useState(false);

  const assignedRoom = currentUser?.assignedRoom || 'Assigned Hall / Lab';
  const assignedEvent = useMemo(() => {
    if (currentUser?.assignedEventId) {
      return events.find((e) => e.id === currentUser.assignedEventId) || events[0];
    }
    return events[0];
  }, [events, currentUser]);

  // Tickets relevant to this supervisor's event or room
  const relevantTickets = useMemo(() => {
    return tickets.filter((t) => {
      const matchEvent = assignedEvent ? t.eventId === assignedEvent.id : true;
      const matchRoom = t.assignedRoom
        ? t.assignedRoom.toLowerCase() === assignedRoom.toLowerCase()
        : true;
      const matchSearch =
        !searchQuery ||
        t.teamName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.members.some((m) => m.toLowerCase().includes(searchQuery.toLowerCase()));

      let matchFilter = true;
      if (filterStatus === 'seated') matchFilter = Boolean(t.seatNumber);
      if (filterStatus === 'unseated') matchFilter = !t.seatNumber;

      return matchEvent && matchRoom && matchSearch && matchFilter;
    });
  }, [tickets, assignedEvent, assignedRoom, searchQuery, filterStatus]);

  // Statistics
  const stats = useMemo(() => {
    const total = relevantTickets.length;
    const checkedIn = relevantTickets.filter((t) => t.checkedIn).length;
    const seated = relevantTickets.filter((t) => t.seatNumber).length;
    const kits = relevantTickets.filter((t) => t.kitCollected).length;
    const food = relevantTickets.filter((t) => t.foodRedeemed).length;
    return { total, checkedIn, seated, kits, food };
  }, [relevantTickets]);

  // Active round in this event
  const activeRound = useMemo(() => {
    return assignedEvent?.rounds?.find((r) => r.status === 'live') || assignedEvent?.rounds?.[0];
  }, [assignedEvent]);

  const handleSaveSeat = async (ticketId: string) => {
    if (!seatInput.trim()) return;
    await assignTicketSeat(ticketId, assignedRoom, seatInput.trim());
    setEditingSeatId(null);
    setSeatInput('');
  };

  const handleSendSos = () => {
    if (!sosIssue.trim()) return;
    setIsSubmittingSos(true);
    setTimeout(() => {
      setIsSubmittingSos(false);
      setSosModalOpen(false);
      notify(`[HIGH PRIORITY ALERT DISPATCHED]: "${sosIssue}" sent to Event Organizer and Admin desk.`);
      setSosIssue('');
    }, 400);
  };

  if (!currentUser || !['volunteer', 'supervisor', 'organizer', 'admin', 'superadmin'].includes(currentUser.role)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Shield className="mx-auto h-12 w-12 text-[#6B6861]" />
        <h1 className="mt-4 font-serif text-2xl font-bold text-[#141413]">Restricted Access</h1>
        <p className="mt-2 text-sm text-[#6B6861]">
          This terminal is exclusively for Volunteers, Event Organizers, and Administrators.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block bg-[#141413] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
        >
          Return to Hub
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-[#E4E0D8] bg-[#141413] p-6 sm:p-8 text-white shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-mono text-xs uppercase tracking-wider text-amber-300 backdrop-blur-md">
              <Shield className="h-3.5 w-3.5" /> Volunteer Dashboard
            </div>
            <h1 className="mt-3 font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {assignedRoom}
            </h1>
            <p className="mt-1 text-sm text-white/70 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#D94E28]" />
              Managed by <span className="font-semibold text-white">{currentUser.name}</span>
              {assignedEvent && (
                <>
                  <span className="text-white/40">•</span>
                  <span>{assignedEvent.title}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/scanner"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D94E28] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-md hover:bg-[#bf4321] transition-colors duration-150 ease-out active:scale-[0.98]"
            >
              <QrCode className="h-4 w-4" /> Open QR Scanner
            </Link>
            <button
              onClick={() => setSosModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/20 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-rose-300 hover:bg-rose-500/30 transition-colors duration-150 ease-out active:scale-[0.98]"
            >
              <AlertTriangle className="h-4 w-4 text-rose-400" /> Technical SOS
            </button>
          </div>
        </div>

        {/* Live Round Ticker */}
        {activeRound && (
          <div className="mt-6 border-t border-white/10 pt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-white/80">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-400 animate-pulse" />
              <span>Current Stage:</span>
              <span className="font-bold text-white uppercase tracking-wider">{activeRound.title}</span>
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300 uppercase">
                {activeRound.status}
              </span>
            </div>
            <div className="font-mono text-white/60">
              Max Score: {activeRound.maxScore} pts • Duration: {activeRound.durationMinutes} min
            </div>
          </div>
        )}
      </div>

      {/* Hall Metric Counters */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E4E0D8] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[#6B6861]">
            <span className="text-xs font-medium">Checked In</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-[#141413]">{stats.checkedIn}</span>
            <span className="text-xs text-[#6B6861]">/ {stats.total} total</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E0D8] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[#6B6861]">
            <span className="text-xs font-medium">Seated in Room</span>
            <Layers className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-[#141413]">{stats.seated}</span>
            <span className="text-xs text-[#6B6861]">seats occupied</span>
          </div>
        </div>

        {assignedEvent?.providesKit && (
          <div className="rounded-2xl border border-[#E4E0D8] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-[#6B6861]">
              <span className="text-xs font-medium">Kits Handed</span>
              <Gift className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-serif text-2xl font-bold text-[#141413]">{stats.kits}</span>
              <span className="text-xs text-[#6B6861]">distributed</span>
            </div>
          </div>
        )}

        {assignedEvent?.providesMeal && (
          <div className="rounded-2xl border border-[#E4E0D8] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-[#6B6861]">
              <span className="text-xs font-medium">Meals Redeemed</span>
              <Utensils className="h-4 w-4 text-rose-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-serif text-2xl font-bold text-[#141413]">{stats.food}</span>
              <span className="text-xs text-[#6B6861]">coupons</span>
            </div>
          </div>
        )}
      </div>

      {/* Hall Attendee Roster */}
      <div className="mt-8 rounded-2xl border border-[#E4E0D8] bg-white shadow-xs overflow-hidden">
        {/* Controls Bar */}
        <div className="border-b border-[#E4E0D8] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#FAF8F5]/60">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B6861]" />
            <input
              type="text"
              placeholder="Search team, pass code, or member..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-[#E4E0D8] rounded-xl text-xs text-[#141413] focus:outline-none focus:border-[#D94E28]"
            />
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {(['all', 'seated', 'unseated'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors duration-150 ease-out active:scale-[0.98] ${
                  filterStatus === st
                    ? 'bg-[#141413] text-white shadow-xs'
                    : 'bg-white border border-[#E4E0D8] text-[#6B6861] hover:text-[#141413]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Table List */}
        <div className="divide-y divide-[#E4E0D8]">
          {relevantTickets.length === 0 ? (
            <div className="p-12 text-center text-[#6B6861]">
              <Users className="mx-auto h-8 w-8 text-[#6B6861]" />
              <p className="mt-2 text-sm font-medium">No teams match your search or filter</p>
            </div>
          ) : (
            relevantTickets.map((t) => (
              <div
                key={t.id}
                className="p-4 sm:p-5 hover:bg-[#FAF8F5]/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="font-bold text-sm text-[#141413]">{t.teamName}</span>
                    <span className="font-mono text-xs text-[#6B6861] bg-[#FAF8F5] border border-[#E4E0D8] px-2 py-0.5 rounded">
                      {t.code}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        t.visitorType === 'outsider'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {t.visitorType === 'outsider' ? 'Guest College' : 'BIET Student'}
                    </span>
                    {t.checkedIn ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="h-3 w-3" /> Admitted
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold uppercase text-[#52504A] bg-stone-100 px-2 py-0.5 rounded-full">
                        Not Checked In
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-[#6B6861]">
                    <span>Lead: {t.userName}</span>
                    <span>•</span>
                    <span>Members: {t.members.join(', ')}</span>
                  </div>
                </div>

                <div className="flex items-center flex-wrap gap-3">
                  {/* Seat Allocation */}
                  {editingSeatId === t.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="e.g. Desk 14"
                        value={seatInput}
                        onChange={(e) => setSeatInput(e.target.value)}
                        className="w-28 px-2 py-1 text-xs border border-[#141413] rounded focus:outline-none"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSaveSeat(t.id)}
                        className="bg-[#141413] text-white px-2.5 py-1 text-xs font-bold rounded"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingSeatId(null)}
                        className="text-[#52504A] text-xs hover:underline"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingSeatId(t.id);
                        setSeatInput(t.seatNumber || '');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        t.seatNumber
                          ? 'bg-amber-50 border-amber-300 text-amber-900 font-mono'
                          : 'bg-white border-dashed border-[#E4E0D8] text-[#6B6861] hover:border-[#141413]'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {t.seatNumber ? `Seat: ${t.seatNumber}` : '+ Assign Seat'}
                    </button>
                  )}

                  {/* Kit Toggle (Only if event provides it) */}
                  {assignedEvent?.providesKit && (
                    <button
                      onClick={() => toggleTicketPerk(t.id, 'kit')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        t.kitCollected
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                          : 'bg-white border-[#E4E0D8] text-[#52504A] hover:text-stone-700'
                      }`}
                    >
                      <Gift className="h-3.5 w-3.5" />
                      {t.kitCollected ? 'Kit Done' : 'Kit Pending'}
                    </button>
                  )}

                  {/* Food Coupon Toggle (Only if event provides it) */}
                  {assignedEvent?.providesMeal && (
                    <button
                      onClick={() => toggleTicketPerk(t.id, 'food')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        t.foodRedeemed
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-white border-[#E4E0D8] text-[#52504A] hover:text-stone-700'
                      }`}
                    >
                      <Utensils className="h-3.5 w-3.5" />
                      {t.foodRedeemed ? 'Meal Claimed' : 'Meal Coupon'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* SOS Modal */}
      {sosModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-rose-200">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="rounded-full bg-rose-100 p-2">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-[#141413]">Technical Issue Escalation</h3>
                <p className="text-xs text-[#6B6861]">Direct high-priority alert to Central Admin</p>
              </div>
            </div>

            <p className="mt-4 text-xs text-[#6B6861]">
              Describe the emergency or technical failure at <span className="font-semibold text-[#141413]">{assignedRoom}</span> (e.g., Wi-Fi disconnected, projector power outage, seating deficit).
            </p>

            <textarea
              rows={3}
              placeholder="e.g. Projector in Lab 3 is not turning on; teams unable to present pitch decks."
              value={sosIssue}
              onChange={(e) => setSosIssue(e.target.value)}
              className="mt-3 w-full rounded-xl border border-[#E4E0D8] p-3 text-xs text-[#141413] focus:border-rose-500 focus:outline-none"
            />

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                onClick={() => setSosModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#6B6861] hover:text-[#141413]"
              >
                Cancel
              </button>
              <button
                onClick={handleSendSos}
                disabled={isSubmittingSos || !sosIssue.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 shadow-md"
              >
                <Send className="h-3.5 w-3.5" /> Dispatch Alert
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
