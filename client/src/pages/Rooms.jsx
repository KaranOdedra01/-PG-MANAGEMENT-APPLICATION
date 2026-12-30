import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import { formatCurrency } from '../config/brand';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import {
  Card,
  StatCard,
  PageHeader,
  Button,
  Badge,
  StatusBadge,
  Modal,
  FormField,
  Input,
  Select,
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  GlidingTabs,
  EASE_OUT,
} from '../components/ui';
import {
  DoorOpen,
  Plus,
  Search,
  Edit3,
  Trash2,
  Wrench,
  AlertCircle,
  Bed,
  Check,
  RefreshCw,
  BedDouble,
  LayoutGrid,
  Layers,
  UserPlus,
} from 'lucide-react';

const AVAILABLE_AMENITIES = [
  'AC',
  'Attached Bathroom',
  'High-Speed WiFi',
  'Balcony',
  'Wardrobe',
  'Study Table & Chair',
  'Geyser / Hot Water',
  'Smart TV',
  'Mini Fridge',
];

export const Rooms = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'staff';

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [viewMode, setViewMode] = useState('grid');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [formData, setFormData] = useState({
    roomNumber: '',
    floor: 1,
    type: 'double',
    capacity: 2,
    rent: 7500,
    amenities: ['High-Speed WiFi', 'Attached Bathroom'],
  });
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingRoom, setDeletingRoom] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchRooms = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/rooms');
      if (res.data?.success) setRooms(res.data.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load rooms';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const floorOptions = useMemo(() => {
    return [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b);
  }, [rooms]);

  const filteredRooms = rooms.filter((r) => {
    const matchesSearch = String(r.roomNumber || '').toLowerCase().includes(search.toLowerCase());
    const matchesFloor = selectedFloor === 'all' || r.floor === Number(selectedFloor);
    const matchesStatus = selectedStatus === 'all' || r.status === selectedStatus;
    const matchesType = selectedType === 'all' || r.type === selectedType;
    return matchesSearch && matchesFloor && matchesStatus && matchesType;
  });

  const totalBeds = rooms.reduce((acc, r) => acc + (r.capacity || 0), 0);
  const occupiedBeds = rooms.reduce((acc, r) => acc + (r.occupiedBeds || 0), 0);
  const vacantBeds = Math.max(0, totalBeds - occupiedBeds);
  const maintenanceRooms = rooms.filter((r) => r.status === 'maintenance').length;

  const openAddModal = () => {
    setEditingRoom(null);
    setFormData({
      roomNumber: '',
      floor: 1,
      type: 'double',
      capacity: 2,
      rent: 7500,
      amenities: ['High-Speed WiFi', 'Attached Bathroom'],
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const openEditModal = (room) => {
    setEditingRoom(room);
    setFormData({
      roomNumber: room.roomNumber,
      floor: room.floor,
      type: room.type,
      capacity: room.capacity,
      rent: room.rent,
      amenities: room.amenities || [],
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const handleTypeChange = (newType) => {
    const capMap = { single: 1, double: 2, triple: 3, dormitory: 4 };
    const nextCap = Math.max(editingRoom?.occupiedBeds || 1, capMap[newType] || 2);
    setFormData((prev) => ({ ...prev, type: newType, capacity: nextCap }));
  };

  const toggleAmenity = (amenity) => {
    setFormData((prev) => {
      const current = prev.amenities || [];
      return {
        ...prev,
        amenities: current.includes(amenity)
          ? current.filter((a) => a !== amenity)
          : [...current, amenity],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    const payload = { ...formData, floor: Number(formData.floor), capacity: Number(formData.capacity), rent: Number(formData.rent) };
    try {
      if (editingRoom) {
        await api.put(`/rooms/${editingRoom._id}`, payload);
        toast.success(`Room #${formData.roomNumber} updated`);
      } else {
        await api.post('/rooms', payload);
        toast.success(`Room #${formData.roomNumber} created`);
      }
      setIsModalOpen(false);
      fetchRooms();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (room) => {
    const nextStatus = room.status === 'maintenance' ? 'available' : 'maintenance';
    try {
      await api.patch(`/rooms/${room._id}/status`, { status: nextStatus });
      toast.success(`Room #${room.roomNumber} marked as ${nextStatus}`);
      fetchRooms();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingRoom) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/rooms/${deletingRoom._id}`);
      toast.success(`Room #${deletingRoom.roomNumber} deleted`);
      setDeletingRoom(null);
      fetchRooms();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete room');
    } finally {
      setDeleteLoading(false);
    }
  };

  const getResidentForBed = (room, bed) => {
    if (!bed?.tenantId || !Array.isArray(room.tenants)) return null;
    return room.tenants.find((t) => String(t._id || t) === String(bed.tenantId));
  };

  const roomsByFloor = useMemo(() => {
    const map = new Map();
    filteredRooms.forEach((room) => {
      const f = Number(room.floor ?? 0);
      if (!map.has(f)) map.set(f, []);
      map.get(f).push(room);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredRooms]);

  const renderRoomCard = (room) => {
    const beds = room.beds?.length
      ? room.beds
      : Array.from({ length: room.capacity }).map((_, idx) => ({
          bedNumber: `Bed ${idx + 1}`,
          isOccupied: idx < (room.occupiedBeds || 0),
        }));
    const roomVacant = Math.max(0, room.capacity - (room.occupiedBeds || 0));
    const hasOccupants = (room.occupiedBeds || 0) > 0;
    const fillPct = room.capacity > 0 ? Math.round(((room.occupiedBeds || 0) / room.capacity) * 100) : 0;

    return (
      <motion.div
        layout="position"
        key={room._id}
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 6 }}
        transition={{ duration: 0.2, ease: EASE_OUT }}
        className="h-full"
      >
        <Card hover className="p-5 flex flex-col h-full gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold text-ink">Room #{room.roomNumber}</h2>
                <Badge tone="neutral" dot={false}>
                  {room.floor === 0 ? 'Ground' : `Floor ${room.floor}`}
                </Badge>
              </div>
              <p className="text-xs font-medium text-brand-text capitalize mt-0.5">{room.type} Sharing</p>
            </div>
            <StatusBadge status={room.status} />
          </div>

          {/* Visual Bed Slots — Vacant beds are clickable to quick-onboard */}
          <div className="p-3.5 rounded-xl bg-surface-muted/55 border border-line dark:border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-muted font-medium inline-flex items-center gap-1.5">
                <Bed className="w-3.5 h-3.5 text-brand" />
                Beds ({room.occupiedBeds || 0}/{room.capacity})
              </span>
              <span className="font-semibold text-ink tabular-nums">{roomVacant} Vacant</span>
            </div>

            <div className="h-1.5 rounded-full bg-line/70 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  room.status === 'maintenance' ? 'bg-amber-500' : fillPct >= 100 ? 'bg-brand' : 'bg-emerald-500'
                }`}
                style={{ width: `${fillPct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              {beds.map((bed, idx) => {
                const resident = getResidentForBed(room, bed);
                const isMaint = room.status === 'maintenance';
                const canQuickOnboard = isAdmin && !isMaint && !bed.isOccupied;

                if (canQuickOnboard) {
                  return (
                    <button
                      type="button"
                      key={bed._id || idx}
                      onClick={() => navigate(`/tenants?onboardRoom=${encodeURIComponent(room._id)}`)}
                      title={`Click to onboard a resident into Room #${room.roomNumber} · ${bed.bedNumber}`}
                      className="group/bed px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-between gap-1 truncate bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 dark:bg-emerald-500/10 dark:border-emerald-500/25 dark:text-emerald-300 dark:hover:bg-emerald-500/20 transition-all active:scale-[0.97]"
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-emerald-500" />
                        <span className="truncate">{bed.bedNumber}</span>
                      </span>
                      <UserPlus className="w-3 h-3 opacity-0 group-hover/bed:opacity-100 transition-opacity shrink-0" />
                    </button>
                  );
                }

                const cls = isMaint
                  ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-500/10 dark:border-amber-500/25 dark:text-amber-300'
                  : bed.isOccupied
                  ? 'bg-brand-soft border-brand/30 text-brand-text'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/25 dark:text-emerald-300';
                const dot = isMaint ? 'bg-amber-500' : bed.isOccupied ? 'bg-brand' : 'bg-emerald-500';

                return (
                  <div
                    key={bed._id || idx}
                    title={resident?.name ? `${bed.bedNumber}: ${resident.name}` : isMaint ? 'Under maintenance' : bed.isOccupied ? 'Occupied' : 'Vacant'}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 truncate ${cls}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} />
                    <span className="truncate">{resident?.name ? `${bed.bedNumber} · ${resident.name.split(' ')[0]}` : bed.bedNumber}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-auto space-y-3">
            <div className="flex items-baseline justify-between py-2.5 border-y border-line">
              <span className="text-xs font-medium text-ink-subtle">Monthly Rent</span>
              <span className="font-display text-lg font-bold text-ink tabular-nums">
                {formatCurrency(room.rent)}
                <span className="text-[11px] font-normal text-ink-subtle"> / bed</span>
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 min-h-[26px]">
              {(room.amenities?.length ? room.amenities : ['Standard Amenities']).map((amenity) => (
                <span key={amenity} className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-surface-muted border border-line text-ink-muted">
                  {amenity}
                </span>
              ))}
            </div>
          </div>

          {(isAdmin || isStaff) && (
            <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
              <Button
                variant="secondary"
                size="xs"
                disabled={room.status !== 'maintenance' && hasOccupants}
                title={hasOccupants && room.status !== 'maintenance' ? 'Reallocate occupants before setting maintenance' : undefined}
                onClick={() => handleToggleStatus(room)}
              >
                <Wrench className="w-3.5 h-3.5 text-amber-500" />
                {room.status === 'maintenance' ? 'Set Available' : 'Maintenance'}
              </Button>

              {isAdmin && (
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => openEditModal(room)}
                    aria-label={`Edit Room ${room.roomNumber}`}
                    title="Edit Room"
                  >
                    <Edit3 className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setDeletingRoom(room)}
                    aria-label={`Delete Room ${room.roomNumber}`}
                    title="Delete Room"
                    className="hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </motion.div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Property Inventory"
        title="Rooms & Bed Matrix"
        subtitle="Floor-by-floor occupancy, bed-level tenant assignments, and rental pricing."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <GlidingTabs
              layoutId="rooms-view-mode"
              value={viewMode}
              onChange={setViewMode}
              items={[
                { id: 'grid', label: 'Grid', icon: LayoutGrid },
                { id: 'floor', label: 'By Floor', icon: Layers },
              ]}
            />
            {isAdmin && (
              <Button onClick={openAddModal}>
                <Plus className="w-4 h-4" />
                Add New Room
              </Button>
            )}
          </div>
        }
      />

      {rooms.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Rooms" value={rooms.length} icon={DoorOpen} tone="brand" />
          <StatCard label="Vacant Beds" value={vacantBeds} icon={Bed} tone="success" />
          <StatCard label="Occupied Beds" value={occupiedBeds} icon={BedDouble} tone="info" />
          <StatCard label="Maintenance" value={maintenanceRooms} icon={Wrench} tone="warning" />
        </div>
      )}

      {error && <ErrorState message={error} onRetry={fetchRooms} />}

      {/* Filter Bar */}
      <Card className="p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
          <Input
            type="text"
            aria-label="Search rooms"
            placeholder="Search by room number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by floor"
            value={selectedFloor}
            onChange={(e) => setSelectedFloor(e.target.value)}
            className="w-auto py-2 text-xs"
          >
            <option value="all">All Floors</option>
            {floorOptions.map((f) => (
              <option key={f} value={f}>{f === 0 ? 'Ground Floor' : `Floor ${f}`}</option>
            ))}
          </Select>

          <Select
            aria-label="Filter by room type"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-auto py-2 text-xs"
          >
            <option value="all">All Types</option>
            <option value="single">Single</option>
            <option value="double">Double</option>
            <option value="triple">Triple</option>
            <option value="dormitory">Dormitory</option>
          </Select>

          <GlidingTabs
            layoutId="rooms-status-tab"
            className="status-filters"
            value={selectedStatus}
            onChange={setSelectedStatus}
            items={[
              { id: 'all', label: 'All' },
              { id: 'available', label: 'Available' },
              { id: 'occupied', label: 'Occupied' },
              { id: 'maintenance', label: 'Maintenance' },
            ]}
          />

          <Button variant="secondary" size="icon" onClick={fetchRooms} aria-label="Reload rooms" title="Reload rooms">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {/* Room Cards */}
      {loading ? (
        <CardGridSkeleton count={6} className="lg:grid-cols-3" />
      ) : filteredRooms.length === 0 ? (
        <EmptyState
          icon={DoorOpen}
          title="No rooms match your filters"
          description="Try clearing your search or floor filter, or add a new room."
          action={
            isAdmin && (
              <Button onClick={openAddModal}>
                <Plus className="w-4 h-4" /> Add New Room
              </Button>
            )
          }
        />
      ) : viewMode === 'floor' ? (
        <div className="space-y-8">
          {roomsByFloor.map(([floorNum, floorRooms]) => {
            const fTotalBeds = floorRooms.reduce((s, r) => s + (r.capacity || 0), 0);
            const fOccupied = floorRooms.reduce((s, r) => s + (r.occupiedBeds || 0), 0);
            const fVacant = Math.max(0, fTotalBeds - fOccupied);
            return (
              <section key={floorNum} className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-line">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-brand-soft text-brand font-display font-bold text-xs flex items-center justify-center">
                      {floorNum === 0 ? 'G' : `F${floorNum}`}
                    </span>
                    <h2 className="font-display text-base font-bold text-ink">
                      {floorNum === 0 ? 'Ground Floor' : `Floor ${floorNum}`}
                    </h2>
                    <Badge tone="neutral" dot={false}>
                      {floorRooms.length} {floorRooms.length === 1 ? 'room' : 'rooms'}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-ink-muted tabular-nums">
                    <span><strong className="text-ink">{fOccupied}</strong>/{fTotalBeds} occupied</span>
                    <Badge tone={fVacant > 0 ? 'success' : 'neutral'} dot={false}>{fVacant} vacant</Badge>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  <AnimatePresence mode="popLayout">
                    {floorRooms.map(renderRoomCard)}
                  </AnimatePresence>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          <AnimatePresence mode="popLayout">
            {filteredRooms.map(renderRoomCard)}
          </AnimatePresence>
        </div>
      )}

      {/* Add / Edit Room Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        busy={submitting}
        icon={DoorOpen}
        title={editingRoom ? `Edit Room #${editingRoom.roomNumber}` : 'Add New Room'}
        subtitle="Configure floor, bed capacity, rent per bed, and included amenities."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)} disabled={submitting}>Cancel</Button>
            <Button type="submit" form="room-form" loading={submitting}>
              {editingRoom ? 'Save Changes' : 'Create Room'}
            </Button>
          </>
        }
      >
        <form id="room-form" onSubmit={handleSubmit} className="space-y-4">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Room Number" required>
              <Input
                type="text"
                required
                value={formData.roomNumber}
                onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
                placeholder="e.g. 101, 204A"
              />
            </FormField>

            <FormField label="Floor Level" required hint="Use 0 for Ground floor">
              <Input
                type="number"
                required
                min={0}
                max={100}
                step={1}
                value={formData.floor}
                onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Sharing Type" required>
              <Select value={formData.type} onChange={(e) => handleTypeChange(e.target.value)}>
                <option value="single">Single</option>
                <option value="double">Double</option>
                <option value="triple">Triple</option>
                <option value="dormitory">Dormitory</option>
              </Select>
            </FormField>

            <FormField label="Bed Capacity" required hint={editingRoom?.occupiedBeds ? `Min ${editingRoom.occupiedBeds} occupied` : undefined}>
              <Input
                type="number"
                required
                min={editingRoom?.occupiedBeds || 1}
                max={50}
                step={1}
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
              />
            </FormField>

            <FormField label="Monthly Rent (₹)" required>
              <Input
                type="number"
                required
                min={0}
                step="0.01"
                value={formData.rent}
                onChange={(e) => setFormData({ ...formData, rent: e.target.value })}
              />
            </FormField>
          </div>

          <div>
            <p className="text-xs font-semibold text-ink-muted mb-2">Room Amenities</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {AVAILABLE_AMENITIES.map((amenity) => {
                const isChecked = formData.amenities?.includes(amenity);
                return (
                  <button
                    type="button"
                    key={amenity}
                    onClick={() => toggleAmenity(amenity)}
                    aria-pressed={isChecked}
                    className={`px-3 py-2 rounded-xl border text-xs font-medium text-left flex items-center justify-between gap-2 transition-all ${
                      isChecked
                        ? 'bg-brand-soft border-brand/40 text-brand'
                        : 'bg-surface border-line text-ink-muted hover:border-line-strong hover:text-ink'
                    }`}
                  >
                    <span className="truncate">{amenity}</span>
                    {isChecked && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        isOpen={Boolean(deletingRoom)}
        title={`Delete Room #${deletingRoom?.roomNumber || ''}?`}
        message="This permanently removes the room record. Occupied rooms or rooms with active visitors cannot be deleted."
        confirmLabel="Delete Room"
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingRoom(null)}
      />
    </div>
  );
};

export default Rooms;
