import { useState } from 'react';
import { format } from 'date-fns';
import { Calendar as CalendarIcon, Edit3, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  useAdminBookings,
  useAdminMutations,
  useAvailability,
  useRooms,
  useSiteContent,
} from '../../hooks/useHotelData.ts';
import { BOOKING_EXTRAS, DEFAULT_SITE_CONTENT, HOTEL_IMAGES } from '../../data/seedCatalog.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { cn, formatMoney, generateSafeId } from '../../lib/utils.ts';
import type { Booking, BookingStatus, PaymentStatus, Room, RoomCategory, RoomStatus } from '../../domain/types.ts';
import { Button } from '../../components/ui/button.tsx';
import { Input, Textarea } from '../../components/ui/input.tsx';
import { CustomSelect } from '../../components/ui/select.tsx';
import { Switch, Tabs, TabsList, TabsTrigger } from '../../components/ui/switch.tsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table.tsx';

export function OverviewSection() {
  const { locale, currency, setAdminSection } = useAppStore();
  const { data: rooms = [] } = useRooms();
  const { data: bookings = [] } = useAdminBookings();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const { updateBooking } = useAdminMutations();

  const today = format(new Date(), 'yyyy-MM-dd');
  const activeBookings = bookings.filter((b) => b.status !== 'cancelled');
  const pendingBookings = bookings.filter((b) => b.status === 'pending');
  const checkedInNow = bookings.filter((b) => b.status === 'checked_in');
  const todayCheckIns = bookings.filter((b) => b.checkIn === today && b.status !== 'cancelled');
  const todayCheckOuts = bookings.filter((b) => b.checkOut === today && b.status !== 'cancelled');

  const totalRevenueUsd = activeBookings.reduce((sum, b) => sum + (b.totalUsd || 0), 0);
  const occupiedCount = Math.max(
    checkedInNow.length,
    rooms.filter((r) => r.status === 'occupied').length
  );
  const occupancyRate = rooms.length > 0 ? Math.round((occupiedCount / rooms.length) * 100) : 0;

  // Room category revenue breakdown for mini bar chart
  const categories: RoomCategory[] = ['single', 'double', 'twin', 'triple', 'quadruple'];
  const categoryStats = categories.map((cat) => {
    const catRooms = rooms.filter((r) => r.category === cat);
    const catRoomIds = new Set(catRooms.map((r) => r.id));
    const revenue = activeBookings
      .filter((b) => catRoomIds.has(b.roomId))
      .reduce((s, b) => s + b.totalUsd, 0);
    return { cat, revenue, count: catRooms.length };
  });
  const maxCatRev = Math.max(100, ...categoryStats.map((c) => c.revenue));

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-1">
          <p className="text-xs text-stone-500 dark:text-stone-400">Live Occupancy</p>
          <p className="text-2xl font-semibold font-mono-tabular">{occupancyRate}%</p>
          <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
            {occupiedCount} / {rooms.length} units occupied
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-1">
          <p className="text-xs text-stone-500 dark:text-stone-400">Active Booking Revenue</p>
          <p className="text-2xl font-semibold font-mono-tabular">
            {formatMoney(totalRevenueUsd, currency, site.egpPerUsd, locale)}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
            {activeBookings.length} active reservations
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-1">
          <p className="text-xs text-stone-500 dark:text-stone-400">Today Check-ins / Outs</p>
          <p className="text-2xl font-semibold font-mono-tabular">
            {todayCheckIns.length} / {todayCheckOuts.length}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
            {today}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-1">
          <p className="text-xs text-stone-500 dark:text-stone-400">Pending Confirmations</p>
          <p className="text-2xl font-semibold font-mono-tabular">{pendingBookings.length}</p>
          <button
            type="button"
            onClick={() => setAdminSection('bookings')}
            className="text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F] hover:underline cursor-pointer"
          >
            Review queue →
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pending Queue */}
        <div className="lg:col-span-7 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Pending Confirmation Queue</h2>
            <Button type="button" variant="outline" size="sm" onClick={() => setAdminSection('bookings')}>
              All Bookings
            </Button>
          </div>
          {pendingBookings.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 py-6">
              All incoming reservations have been processed.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ref</TableHead>
                  <TableHead>Guest</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingBookings.slice(0, 6).map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono-tabular text-xs font-semibold">
                      {b.bookingRef}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-sm">{b.guestName}</p>
                      <p className="text-xs text-stone-500">{b.roomName}</p>
                    </TableCell>
                    <TableCell className="font-mono-tabular text-xs">
                      {b.checkIn} → {b.checkOut}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        onClick={async () => {
                          await updateBooking.mutateAsync({
                            id: b.id,
                            patch: { status: 'confirmed' },
                          });
                          toast.success(`Confirmed ${b.bookingRef}`);
                        }}
                      >
                        Confirm
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Revenue by Category */}
        <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4">
          <h2 className="font-semibold text-base">Revenue by Room Category</h2>
          <div className="space-y-4 pt-2">
            {categoryStats.map((item) => {
              const pct = Math.round((item.revenue / maxCatRev) * 100);
              return (
                <div key={item.cat} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="capitalize font-medium">
                      {item.cat} ({item.count} units)
                    </span>
                    <span className="font-mono-tabular font-semibold">
                      {formatMoney(item.revenue, currency, site.egpPerUsd, locale)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-100 dark:bg-[#0B1215] overflow-hidden">
                    <div
                      className="h-full bg-[#0F3D3E] dark:bg-[#D4A84F] rounded-full transition-all"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Today's Front Desk & Housekeeping Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4">
          <h2 className="font-semibold text-base">Today's Front Desk Arrivals & Departures</h2>
          {todayCheckIns.length === 0 && todayCheckOuts.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 py-4">
              No scheduled arrivals or departures for {today}.
            </p>
          ) : (
            <div className="space-y-3">
              {todayCheckIns.map((b) => (
                <div
                  key={`in-${b.id}`}
                  className="rounded-lg border border-stone-200 dark:border-[#223238] p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-mono-tabular text-[#0F3D3E] dark:text-[#D4A84F] font-semibold">
                      ARRIVAL · {b.bookingRef}
                    </p>
                    <p className="text-sm font-medium">{b.guestName} · {b.roomName}</p>
                  </div>
                  {b.status !== 'checked_in' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={async () => {
                        await updateBooking.mutateAsync({ id: b.id, patch: { status: 'checked_in' } });
                        toast.success(`${b.guestName} checked in`);
                      }}
                    >
                      Check In
                    </Button>
                  )}
                </div>
              ))}
              {todayCheckOuts.map((b) => (
                <div
                  key={`out-${b.id}`}
                  className="rounded-lg border border-stone-200 dark:border-[#223238] p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-mono-tabular text-amber-700 dark:text-amber-400 font-semibold">
                      DEPARTURE · {b.bookingRef}
                    </p>
                    <p className="text-sm font-medium">{b.guestName} · {b.roomName}</p>
                  </div>
                  {b.status === 'checked_in' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await updateBooking.mutateAsync({ id: b.id, patch: { status: 'checked_out' } });
                        toast.success(`${b.guestName} checked out`);
                      }}
                    >
                      Check Out
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Unit Readiness</h2>
            <Button type="button" variant="outline" size="sm" onClick={() => setAdminSection('rooms')}>
              Manage Units
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {(['available', 'occupied', 'cleaning', 'maintenance'] as RoomStatus[]).map((st) => {
              const count = rooms.filter((r) => r.status === st).length;
              return (
                <div
                  key={st}
                  className="rounded-lg border border-stone-200 dark:border-[#223238] bg-stone-50 dark:bg-[#0B1215] p-3.5"
                >
                  <p className="capitalize text-xs text-stone-500 dark:text-stone-400">{st}</p>
                  <p className="font-mono-tabular text-xl font-semibold mt-0.5">{count}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function RoomsAdminSection() {
  const { data: rooms = [] } = useRooms();
  const { upsertRoom, deleteRoom } = useAdminMutations();
  const [editing, setEditing] = useState<Room | null>(null);
  const [isNew, setIsNew] = useState(false);

  const openNew = () => {
    setIsNew(true);
    setEditing({
      id: generateSafeId('room'),
      slug: `room-${Date.now().toString(36)}`,
      nameEn: '',
      nameAr: '',
      category: 'double',
      roomNumber: '408',
      floor: 4,
      status: 'available',
      basePriceUsd: 45,
      basePriceEgp: 2250,
      maxGuests: 2,
      sizeSqm: 24,
      bedConfigEn: '1 Queen Bed',
      bedConfigAr: 'سرير كوين',
      viewType: 'city',
      hasFireplace: false,
      hasBalcony: false,
      descriptionEn: '',
      descriptionAr: '',
      amenities: ['AC', 'Free WiFi', 'Breakfast Included', 'Private Bathroom'],
      images: [HOTEL_IMAGES.deluxeDoubleBalcony],
      featured: false,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.nameEn || !editing.nameAr || !editing.slug) {
      toast.error('Please fill English name, Arabic name, and URL slug.');
      return;
    }
    try {
      await upsertRoom.mutateAsync(editing);
      toast.success(isNew ? 'Room added to catalog' : 'Room updated');
      setEditing(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Save failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-lg">Rooms & Inventory</h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Manage room status, pricing, amenities, and architectural highlights.
          </p>
        </div>
        <Button type="button" onClick={openNew}>
          <Plus className="h-4 w-4" />
          <span>Add Room</span>
        </Button>
      </div>

      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit</TableHead>
              <TableHead>Room Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Rate (USD / EGP)</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rooms.map((room) => (
              <TableRow key={room.id}>
                <TableCell className="font-mono-tabular font-semibold">{room.roomNumber}</TableCell>
                <TableCell>
                  <p className="font-medium">{room.nameEn}</p>
                  <p className="text-xs text-stone-500">
                    {room.maxGuests} guests · {room.sizeSqm} m²
                    {room.hasBalcony ? ' · Balcony' : ''}
                    {room.hasFireplace ? ' · Fireplace' : ''}
                  </p>
                </TableCell>
                <TableCell className="capitalize">{room.category}</TableCell>
                <TableCell>
                  <CustomSelect
                    value={room.status}
                    onValueChange={async (val) => {
                      await upsertRoom.mutateAsync({
                        ...room,
                        status: val as RoomStatus,
                      });
                      toast.success(`Unit ${room.roomNumber} marked ${val}`);
                    }}
                    triggerClassName="min-h-[34px] py-1 text-xs w-32"
                    options={[
                      { value: 'available', label: 'Available' },
                      { value: 'occupied', label: 'Occupied' },
                      { value: 'cleaning', label: 'Cleaning' },
                      { value: 'maintenance', label: 'Maintenance' },
                    ]}
                  />
                </TableCell>
                <TableCell className="text-right font-mono-tabular">
                  ${room.basePriceUsd} / {room.basePriceEgp.toLocaleString()} EGP
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setIsNew(false);
                        setEditing(room);
                      }}
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        await deleteRoom.mutateAsync(room.id);
                        toast.success('Room removed');
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={() => setEditing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{isNew ? 'Add New Room' : `Edit ${editing?.nameEn}`}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">English Name</label>
                  <Input
                    value={editing.nameEn}
                    onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Arabic Name</label>
                  <Input
                    value={editing.nameAr}
                    onChange={(e) => setEditing({ ...editing, nameAr: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Slug (lowercase/hyphens)</label>
                  <Input
                    value={editing.slug}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Unit Number</label>
                  <Input
                    value={editing.roomNumber}
                    onChange={(e) => setEditing({ ...editing, roomNumber: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <CustomSelect
                    value={editing.category}
                    onValueChange={(val) =>
                      setEditing({ ...editing, category: val as RoomCategory })
                    }
                    options={[
                      { value: 'single', label: 'Single' },
                      { value: 'double', label: 'Double' },
                      { value: 'twin', label: 'Twin' },
                      { value: 'triple', label: 'Triple' },
                      { value: 'quadruple', label: 'Quadruple' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Base Price (USD)</label>
                  <Input
                    type="number"
                    value={editing.basePriceUsd}
                    onChange={(e) => {
                      const usd = Number(e.target.value) || 0;
                      setEditing({ ...editing, basePriceUsd: usd, basePriceEgp: usd * 50 });
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Max Guests</label>
                  <Input
                    type="number"
                    value={editing.maxGuests}
                    onChange={(e) => setEditing({ ...editing, maxGuests: Number(e.target.value) || 1 })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Size (m²)</label>
                  <Input
                    type="number"
                    value={editing.sizeSqm}
                    onChange={(e) => setEditing({ ...editing, sizeSqm: Number(e.target.value) || 15 })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-1 text-sm">
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={editing.hasBalcony}
                    onCheckedChange={(checked) => setEditing({ ...editing, hasBalcony: checked })}
                    aria-label="Private Balcony"
                  />
                  <span>Private Balcony</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={editing.hasFireplace}
                    onCheckedChange={(checked) => setEditing({ ...editing, hasFireplace: checked })}
                    aria-label="Decorative Fireplace"
                  />
                  <span>Decorative Fireplace</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={editing.featured}
                    onCheckedChange={(checked) => setEditing({ ...editing, featured: checked })}
                    aria-label="Featured on Homepage"
                  />
                  <span>Featured on Homepage</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">English Description</label>
                <Textarea
                  value={editing.descriptionEn}
                  onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Arabic Description</label>
                <Textarea
                  value={editing.descriptionAr}
                  onChange={(e) => setEditing({ ...editing, descriptionAr: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={upsertRoom.isPending}>
                  {upsertRoom.isPending ? 'Saving...' : 'Save Room'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function BookingsAdminSection() {
  const { data: bookings = [] } = useAdminBookings();
  const { data: rooms = [] } = useRooms();
  const { data: slots = [] } = useAvailability();
  const { updateBooking } = useAdminMutations();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [inspectBooking, setInspectBooking] = useState<Booking | null>(null);

  const filtered = bookings.filter((b) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        b.bookingRef.toLowerCase().includes(q) ||
        b.guestName.toLowerCase().includes(q) ||
        b.guestEmail.toLowerCase().includes(q) ||
        b.roomName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-lg">Bookings & Room Assignment</h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Confirm stays, check guests in/out, assign physical units, and track payment states.
          </p>
        </div>

        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as 'list' | 'calendar')}>
          <TabsList>
            <TabsTrigger value="list" className="text-xs px-3 py-1.5">
              List View
            </TabsTrigger>
            <TabsTrigger value="calendar" className="text-xs px-3 py-1.5 inline-flex items-center gap-1.5">
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>Room Timeline</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {viewMode === 'calendar' ? (
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4">
          <h3 className="font-medium text-sm">Active Occupancy Blocks by Unit</h3>
          <div className="space-y-3">
            {rooms.map((room) => {
              const roomSlots = slots.filter((s) => s.roomId === room.id);
              return (
                <div
                  key={room.id}
                  className="rounded-lg border border-stone-200 dark:border-[#223238] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-medium text-sm">
                      Unit {room.roomNumber} · {room.nameEn}
                    </p>
                    <p className="text-xs text-stone-500">Current status: {room.status}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {roomSlots.length === 0 ? (
                      <span className="text-xs text-emerald-700 dark:text-emerald-400">
                        Open across upcoming dates
                      </span>
                    ) : (
                      roomSlots.map((slot) => (
                        <span
                          key={slot.id}
                          className="text-xs font-mono-tabular border border-stone-200 dark:border-[#223238] rounded px-2.5 py-1 bg-stone-50 dark:bg-[#0B1215]"
                        >
                          {slot.checkIn} → {slot.checkOut} ({slot.status})
                        </span>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 absolute left-3 top-3 text-stone-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ref, guest name, email, or room..."
                className="pl-9"
              />
            </div>
            <CustomSelect
              value={statusFilter}
              onValueChange={setStatusFilter}
              triggerClassName="w-44"
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'pending', label: 'Pending' },
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'checked_in', label: 'Checked In' },
                { value: 'checked_out', label: 'Checked Out' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
          </div>

          <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20]">
            {filtered.length === 0 ? (
              <p className="p-10 text-center text-sm text-stone-500">No bookings match your filters.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ref</TableHead>
                    <TableHead>Guest</TableHead>
                    <TableHead>Room & Unit</TableHead>
                    <TableHead>Stay</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Folio</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-mono-tabular text-xs font-semibold">
                        {b.bookingRef}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-sm">{b.guestName}</p>
                        <p className="text-xs text-stone-500">{b.guestPhone}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-medium">{b.roomName}</p>
                        <CustomSelect
                          value={b.assignedRoomNumber || '__unassigned__'}
                          onValueChange={async (val) => {
                            const nextRoom = val === '__unassigned__' ? '' : val;
                            await updateBooking.mutateAsync({
                              id: b.id,
                              patch: { assignedRoomNumber: nextRoom },
                            });
                            toast.success(
                              nextRoom ? `Assigned Unit ${nextRoom}` : 'Cleared unit assignment'
                            );
                          }}
                          triggerClassName="min-h-[30px] py-0.5 text-xs mt-1 w-32"
                          options={[
                            { value: '__unassigned__', label: 'Assign unit' },
                            ...rooms.map((r) => ({
                              value: r.roomNumber,
                              label: `Unit ${r.roomNumber}`,
                            })),
                          ]}
                        />
                      </TableCell>
                      <TableCell className="font-mono-tabular text-xs">
                        {b.checkIn} → {b.checkOut}
                        <span className="block text-stone-500">{b.nights} nights</span>
                      </TableCell>
                      <TableCell>
                        <CustomSelect
                          value={b.status}
                          onValueChange={async (val) => {
                            await updateBooking.mutateAsync({
                              id: b.id,
                              patch: { status: val as BookingStatus },
                            });
                            toast.success('Booking status updated');
                          }}
                          triggerClassName="min-h-[34px] py-1 text-xs w-32"
                          options={[
                            { value: 'pending', label: 'Pending' },
                            { value: 'confirmed', label: 'Confirmed' },
                            { value: 'checked_in', label: 'Checked In' },
                            { value: 'checked_out', label: 'Checked Out' },
                            { value: 'cancelled', label: 'Cancelled' },
                          ]}
                        />
                      </TableCell>
                      <TableCell>
                        <CustomSelect
                          value={b.paymentStatus}
                          onValueChange={async (val) => {
                            await updateBooking.mutateAsync({
                              id: b.id,
                              patch: { paymentStatus: val as PaymentStatus },
                            });
                            toast.success('Payment status updated');
                          }}
                          triggerClassName="min-h-[34px] py-1 text-xs w-36"
                          options={[
                            { value: 'pay_at_property', label: 'Pay at Property' },
                            { value: 'authorized', label: 'Authorized' },
                            { value: 'paid', label: 'Paid' },
                            { value: 'refunded', label: 'Refunded' },
                          ]}
                        />
                      </TableCell>
                      <TableCell className="text-right font-mono-tabular font-semibold">
                        ${b.totalUsd}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setInspectBooking(b)}
                          aria-label={`Inspect booking ${b.bookingRef}`}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </>
      )}

      <Dialog open={Boolean(inspectBooking)} onOpenChange={() => setInspectBooking(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Booking Folio · {inspectBooking?.bookingRef}</DialogTitle>
          </DialogHeader>
          {inspectBooking && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-stone-200 dark:border-[#223238] bg-stone-50 dark:bg-[#0B1215] p-4">
                <div>
                  <p className="text-xs text-stone-500">Guest</p>
                  <p className="font-medium">{inspectBooking.guestName}</p>
                  <p className="text-xs text-stone-500">{inspectBooking.guestEmail}</p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">Phone / Nationality</p>
                  <p className="font-mono-tabular text-xs">{inspectBooking.guestPhone}</p>
                  <p className="text-xs text-stone-500">{inspectBooking.nationality || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">Stay</p>
                  <p className="font-mono-tabular text-xs">
                    {inspectBooking.checkIn} → {inspectBooking.checkOut} ({inspectBooking.nights} nights)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">Total / Payment</p>
                  <p className="font-mono-tabular font-semibold">
                    ${inspectBooking.totalUsd} · {inspectBooking.paymentStatus.replace('_', ' ')}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-stone-500">Room</p>
                <p className="font-medium">
                  {inspectBooking.roomName}
                  {inspectBooking.assignedRoomNumber
                    ? ` (Unit ${inspectBooking.assignedRoomNumber})`
                    : ''}
                </p>
              </div>

              {inspectBooking.extras.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-stone-500 mb-1">Requested Extras</p>
                  <ul className="text-xs space-y-1 text-stone-600 dark:text-stone-300">
                    {inspectBooking.extras.map((exId) => {
                      const extra = BOOKING_EXTRAS.find((e) => e.id === exId);
                      return <li key={exId}>· {extra ? extra.nameEn : exId}</li>;
                    })}
                  </ul>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-stone-500">Guest Arrival Notes</p>
                <p className="text-xs text-stone-600 dark:text-stone-300">
                  {inspectBooking.notes || 'No special notes provided.'}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
