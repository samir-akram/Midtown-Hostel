import { useState } from 'react';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  useAdminBookings,
  useAdminGuests,
  useAdminMutations,
  useAdminReviews,
  useAdminStaff,
  useAvailability,
  useRooms,
  useSiteContent,
} from '../../hooks/useHotelData.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import type { ReviewStatus, StaffRole } from '../../domain/types.ts';
import { format } from 'date-fns';
import { blockRoomDates, releaseRoomDates } from '../../services/hotelRepository.ts';
import { Button } from '../../components/ui/button.tsx';
import { Input, Textarea } from '../../components/ui/input.tsx';
import { CustomSelect } from '../../components/ui/select.tsx';
import { DatePicker } from '../../components/ui/date-picker.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table.tsx';

export function GuestsAdminSection() {
  const { data: guests = [] } = useAdminGuests();
  const { updateGuest } = useAdminMutations();
  const [search, setSearch] = useState('');

  const filtered = guests.filter((g) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      g.fullName.toLowerCase().includes(q) ||
      g.email.toLowerCase().includes(q) ||
      g.phone.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-semibold text-lg">Guests CRM</h2>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Verified guest profiles, VIP loyalty tiers, and reception notes.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="h-4 w-4 absolute left-3 top-3 text-stone-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search guest name, email, or phone..."
          className="pl-9"
        />
      </div>

      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20]">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-stone-500">No guest profiles found yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guest</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Nationality</TableHead>
                <TableHead>VIP Tier</TableHead>
                <TableHead className="text-right">Stays / Spend</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((g) => (
                <TableRow key={g.uid}>
                  <TableCell className="font-medium">{g.fullName}</TableCell>
                  <TableCell className="text-xs">
                    <p>{g.email}</p>
                    <p className="font-mono-tabular text-stone-500">{g.phone}</p>
                  </TableCell>
                  <TableCell className="text-xs">{g.nationality || '—'}</TableCell>
                  <TableCell>
                    <CustomSelect
                      value={g.vipTier}
                      onValueChange={async (val) => {
                        await updateGuest.mutateAsync({
                          uid: g.uid,
                          patch: { vipTier: val as 'standard' | 'returning' | 'vip' },
                        });
                        toast.success(`Updated tier for ${g.fullName}`);
                      }}
                      triggerClassName="min-h-[34px] py-1 text-xs w-32"
                      options={[
                        { value: 'standard', label: 'Standard' },
                        { value: 'returning', label: 'Returning' },
                        { value: 'vip', label: 'VIP' },
                      ]}
                    />
                  </TableCell>
                  <TableCell className="text-right font-mono-tabular text-xs">
                    {g.totalStays} stays · ${g.totalSpentUsd}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}

export function PricingCalendarSection() {
  const { user } = useAuth();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const { data: rooms = [] } = useRooms();
  const { data: slots = [] } = useAvailability();
  const { updateSiteContent, createBlock, deleteBlock } = useAdminMutations();

  const [multiplier, setMultiplier] = useState(String(site.seasonalMultiplier || 1));
  const [egpRate, setEgpRate] = useState(String(site.egpPerUsd || 50));
  const [blockRoomId, setBlockRoomId] = useState(rooms[0]?.id ?? '');
  const [blockStart, setBlockStart] = useState('');
  const [blockEnd, setBlockEnd] = useState('');

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSiteContent.mutateAsync({
      seasonalMultiplier: Number(multiplier) || 1,
      egpPerUsd: Number(egpRate) || 50,
    });
    toast.success('Pricing rules updated');
  };

  const handleBlockDates = async (e: React.FormEvent) => {
    e.preventDefault();
    const room = rooms.find((r) => r.id === (blockRoomId || rooms[0]?.id));
    if (!room || !user || !blockStart || !blockEnd || blockStart >= blockEnd) {
      toast.error('Please pick a valid room and date range.');
      return;
    }
    try {
      const result = await blockRoomDates({
        roomId: room.id,
        from: blockStart,
        to: blockEnd,
        reason: 'maintenance',
      });
      if (result.conflicts.length) {
        // Say which nights are taken rather than pretending the block went in.
        toast.error(
          `Blocked ${result.blocked} night(s). Already taken: ${result.conflicts.join(', ')}`
        );
      } else {
        toast.success(`Blocked ${result.blocked} night(s) for ${room.nameEn}`);
      }
      setBlockStart('');
      setBlockEnd('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The block could not be saved.');
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSaveRates}
        className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4"
      >
        <h2 className="font-semibold text-base">Dynamic Rate Multiplier & FX</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
          <div>
            <label className="block text-xs font-medium mb-1">Seasonal Multiplier (0.5 – 4.0)</label>
            <Input
              type="number"
              step="0.05"
              min="0.5"
              max="4"
              value={multiplier}
              onChange={(e) => setMultiplier(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">EGP per 1 USD</label>
            <Input
              type="number"
              min="10"
              max="200"
              value={egpRate}
              onChange={(e) => setEgpRate(e.target.value)}
            />
          </div>
        </div>
        <Button type="submit" disabled={updateSiteContent.isPending}>
          Update Pricing Rules
        </Button>
      </form>

      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-5">
        <h2 className="font-semibold text-base">Manual Availability Blocks</h2>
        <form onSubmit={handleBlockDates} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium mb-1">Room</label>
            <CustomSelect
              value={blockRoomId || rooms[0]?.id || 'room-placeholder'}
              onValueChange={setBlockRoomId}
              options={
                rooms.length > 0
                  ? rooms.map((r) => ({
                      value: r.id,
                      label: `Unit ${r.roomNumber} · ${r.nameEn}`,
                    }))
                  : [{ value: 'room-placeholder', label: 'No rooms available' }]
              }
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">From</label>
            <DatePicker
              value={blockStart}
              onChange={(nextStart) => {
                setBlockStart(nextStart);
                if (blockEnd && nextStart >= blockEnd) {
                  setBlockEnd('');
                }
              }}
              minDate={format(new Date(), 'yyyy-MM-dd')}
              placeholder="Select start date"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">To</label>
            <DatePicker
              value={blockEnd}
              onChange={setBlockEnd}
              minDate={blockStart || format(new Date(), 'yyyy-MM-dd')}
              placeholder="Select end date"
            />
          </div>
          <Button type="submit" disabled={createBlock.isPending}>
            Block Dates
          </Button>
        </form>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Room</TableHead>
              <TableHead>Range</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {slots.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="text-xs font-medium">
                  {rooms.find((r) => r.id === s.roomId)?.nameEn ?? s.roomId}
                </TableCell>
                <TableCell className="font-mono-tabular text-xs">
                  {/* A per-night slot carries one date, a legacy range carries both. */}
                  {s.checkIn ?? s.date} → {s.checkOut ?? s.date}
                </TableCell>
                <TableCell className="capitalize text-xs">{s.status}</TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      try {
                        // Release through the API so the same night ids the booking
                        // transaction claims are the ones that get freed.
                        // A per-night slot carries only its own date, so fall back to
                        // it instead of sending an undefined end date.
                        const from = s.checkIn ?? s.date;
                        const to = s.checkOut ?? s.date ?? s.checkIn;
                        if (!from || !to) {
                          toast.error('This block has no dates to release.');
                          return;
                        }
                        await releaseRoomDates({ roomId: s.roomId, from, to });
                        toast.success('Availability block removed');
                      } catch (error) {
                        toast.error(
                          error instanceof Error ? error.message : 'The block could not be released.'
                        );
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export function ContentAdminSection() {
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const { updateSiteContent, createBlock, deleteBlock } = useAdminMutations();
  const [form, setForm] = useState(site);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSiteContent.mutateAsync({
      heroTitleEn: form.heroTitleEn,
      heroTitleAr: form.heroTitleAr,
      heroSubtitleEn: form.heroSubtitleEn,
      heroSubtitleAr: form.heroSubtitleAr,
      addressEn: form.addressEn,
      addressAr: form.addressAr,
      phonePrimary: form.phonePrimary,
      phoneSecondary: form.phoneSecondary,
      whatsappNumber: form.whatsappNumber,
      checkInTime: form.checkInTime,
      checkOutTime: form.checkOutTime,
    });
    toast.success('Homepage & property content published');
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-5 max-w-4xl"
    >
      <h2 className="font-semibold text-lg">Website Content & Bilingual Copy</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium mb-1">Hero Headline (English)</label>
          <Input
            value={form.heroTitleEn}
            onChange={(e) => setForm({ ...form, heroTitleEn: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Hero Headline (Arabic)</label>
          <Input
            value={form.heroTitleAr}
            onChange={(e) => setForm({ ...form, heroTitleAr: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Hero Subtitle (English)</label>
          <Textarea
            value={form.heroSubtitleEn}
            onChange={(e) => setForm({ ...form, heroSubtitleEn: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Hero Subtitle (Arabic)</label>
          <Textarea
            value={form.heroSubtitleAr}
            onChange={(e) => setForm({ ...form, heroSubtitleAr: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Check-in Time</label>
          <Input
            value={form.checkInTime}
            onChange={(e) => setForm({ ...form, checkInTime: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Check-out Time</label>
          <Input
            value={form.checkOutTime}
            onChange={(e) => setForm({ ...form, checkOutTime: e.target.value })}
          />
        </div>
      </div>
      <Button type="submit" disabled={updateSiteContent.isPending}>
        Save Published Content
      </Button>
    </form>
  );
}

export function ReviewsAdminSection() {
  const { data: reviews = [] } = useAdminReviews();
  const { moderateReview } = useAdminMutations();
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const replyTemplates = [
    {
      label: 'Warm welcome',
      text: 'Thank you so much for staying with us! You are always welcome back at your home in Downtown Cairo. — Mahmoud & Team',
    },
    {
      label: 'Breakfast & terrace',
      text: 'We are delighted you enjoyed our fresh morning terrace breakfast and peaceful 4th-floor rooms. Safe travels onwards!',
    },
    {
      label: 'Tour & concierge',
      text: 'It was our pleasure coordinating your Cairo excursions and arrival—hope to welcome you back to Gawad Housny soon!',
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-semibold text-lg">Reviews Moderation</h2>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Approve guest reviews and add Manager Mahmoud responses.
        </p>
      </div>

      <div className="space-y-4">
        {reviews.map((rev) => (
          <div
            key={rev.id}
            className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-sm">
                  {rev.guestName} ({rev.originCountry}) · {rev.rating}/5 · {rev.roomType}
                </p>
                <p className="text-xs text-stone-500">Status: {rev.status}</p>
              </div>
              <CustomSelect
                value={rev.status}
                onValueChange={async (val) => {
                  await moderateReview.mutateAsync({
                    id: rev.id,
                    status: val as ReviewStatus,
                    reply: replyDrafts[rev.id] ?? rev.managerReply,
                  });
                  toast.success('Review status updated');
                }}
                triggerClassName="min-h-[34px] py-1 text-xs w-32"
                options={[
                  { value: 'pending', label: 'Pending' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'rejected', label: 'Rejected' },
                ]}
              />
            </div>
            <p className="text-sm font-medium">{rev.title}</p>
            <p className="text-sm text-stone-600 dark:text-stone-300">{rev.comment}</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {replyTemplates.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => setReplyDrafts({ ...replyDrafts, [rev.id]: tpl.text })}
                  className="text-xs px-2.5 py-1 rounded-md border border-stone-200 dark:border-[#223238] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-[#18252A] cursor-pointer"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={replyDrafts[rev.id] ?? rev.managerReply ?? ''}
                onChange={(e) => setReplyDrafts({ ...replyDrafts, [rev.id]: e.target.value })}
                placeholder="Write Manager response..."
              />
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  await moderateReview.mutateAsync({
                    id: rev.id,
                    status: rev.status,
                    reply: replyDrafts[rev.id] ?? '',
                  });
                  toast.success('Manager reply saved');
                }}
              >
                Save Reply
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StaffAdminSection() {
  const { data: staff = [] } = useAdminStaff();
  const { upsertStaff, deleteStaff } = useAdminMutations();
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('frontdesk');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid.trim() || !email.trim() || !name.trim()) {
      toast.error('Enter Firebase UID, email, and staff name.');
      return;
    }
    await upsertStaff.mutateAsync({
      uid: uid.trim(),
      email: email.trim(),
      name: name.trim(),
      role,
      active: true,
      isNew: true,
    });
    toast.success('Staff member added');
    setUid('');
    setEmail('');
    setName('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-semibold text-lg">Staff & Role Access</h2>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Assign hotel operations access (Manager, Front Desk, Housekeeping).
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium mb-1">Firebase UID</label>
          <Input value={uid} onChange={(e) => setUid(e.target.value)} placeholder="User UID" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Email</label>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@newmidtowncairo.com" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Full Name</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mahmoud / Farah" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Role</label>
          <CustomSelect
            value={role}
            onValueChange={(val) => setRole(val as StaffRole)}
            options={[
              { value: 'manager', label: 'Manager' },
              { value: 'frontdesk', label: 'Front Desk' },
              { value: 'housekeeping', label: 'Housekeeping' },
              { value: 'owner', label: 'Owner' },
            ]}
          />
        </div>
        <Button type="submit" disabled={upsertStaff.isPending}>
          <Plus className="h-4 w-4" />
          <span>Add Staff</span>
        </Button>
      </form>

      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.map((member) => (
              <TableRow key={member.uid}>
                <TableCell className="font-medium">{member.name}</TableCell>
                <TableCell className="text-xs">{member.email}</TableCell>
                <TableCell className="capitalize text-xs">{member.role}</TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await deleteStaff.mutateAsync(member.uid);
                      toast.success('Staff access removed');
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export function ReportsAdminSection() {
  const { data: bookings = [] } = useAdminBookings();

  const exportCsv = () => {
    const header = ['BookingRef', 'GuestName', 'Room', 'CheckIn', 'CheckOut', 'Nights', 'Status', 'TotalUSD'];
    const rows = bookings.map((b) => [
      b.bookingRef,
      `"${b.guestName.replace(/"/g, '""')}"`,
      `"${b.roomName.replace(/"/g, '""')}"`,
      b.checkIn,
      b.checkOut,
      b.nights,
      b.status,
      b.totalUsd,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `new-midtown-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalNights = bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + b.nights, 0);
  const confirmedRev = bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + b.totalUsd, 0);
  const adr = totalNights > 0 ? Math.round(confirmedRev / totalNights) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-lg">Reports & Analytics</h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Average Daily Rate (ADR), room-night volume, and CSV ledger exports.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={exportCsv}>
          <Download className="h-4 w-4" />
          <span>Download CSV</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5">
          <p className="text-xs text-stone-500">Total Room Nights Sold</p>
          <p className="text-2xl font-semibold font-mono-tabular mt-1">{totalNights}</p>
        </div>
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5">
          <p className="text-xs text-stone-500">Average Daily Rate (ADR)</p>
          <p className="text-2xl font-semibold font-mono-tabular mt-1">${adr}</p>
        </div>
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5">
          <p className="text-xs text-stone-500">Gross Revenue</p>
          <p className="text-2xl font-semibold font-mono-tabular mt-1">${confirmedRev}</p>
        </div>
      </div>
    </div>
  );
}

export function SettingsAdminSection() {
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const { seedHotel } = useAdminMutations();

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4">
        <h2 className="font-semibold text-lg">Property & Operations Settings</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs text-stone-500">Property Name</p>
            <p className="font-medium">{site.hotelName}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Primary Phone</p>
            <p className="font-mono-tabular">{site.phonePrimary}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">WhatsApp Concierge</p>
            <p className="font-mono-tabular">{site.phoneSecondary}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Check-in / Check-out</p>
            <p className="font-mono-tabular">
              {site.checkInTime} / {site.checkOutTime}
            </p>
          </div>
        </div>
        <div className="pt-3 flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              const res = await seedHotel.mutateAsync();
              toast.success(
                res.seeded
                  ? 'Initial 7 rooms, site content, and reviews seeded to database!'
                  : 'Database already contains initial hotel catalog.'
              );
            }}
          >
            Sync / Seed Default Hotel Catalog
          </Button>
          {import.meta.env.DEV && (
            <a
              href="/api/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-4 py-2 rounded-lg border border-stone-300 dark:border-[#223238] text-sm font-medium hover:bg-stone-100 dark:hover:bg-[#18252A]"
            >
              Open Swagger / OpenAPI Docs
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
