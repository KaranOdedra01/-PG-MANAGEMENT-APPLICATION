import React, { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  closestCorners,
} from '@dnd-kit/core';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  UserCheck,
  GripVertical,
  AlertCircle,
  Clock,
  CheckCircle2,
  PauseCircle,
  UserCog,
  Hand,
} from 'lucide-react';
import { Badge, StatusBadge, Button } from '../../components/ui';
import { EASE_OUT } from '../../components/ui/motionTokens';

const ACTIVE_COLUMNS = [
  { id: 'open', label: 'Open', icon: AlertCircle, dot: 'bg-rose-500', dropRing: 'ring-rose-500/55 bg-rose-500/[0.06]' },
  { id: 'assigned', label: 'Assigned', icon: UserCog, dot: 'bg-sky-500', dropRing: 'ring-sky-500/55 bg-sky-500/[0.06]' },
  { id: 'in-progress', label: 'In Progress', icon: Clock, dot: 'bg-amber-500', dropRing: 'ring-amber-500/55 bg-amber-500/[0.06]' },
  { id: 'waiting-for-parts', label: 'Waiting Parts', icon: PauseCircle, dot: 'bg-orange-500', dropRing: 'ring-orange-500/55 bg-orange-500/[0.06]' },
];

const COMPLETED_COLUMNS = [
  { id: 'resolved', label: 'Resolved', icon: CheckCircle2, dot: 'bg-emerald-500', dropRing: 'ring-emerald-500/55 bg-emerald-500/[0.06]' },
  { id: 'closed', label: 'Closed', icon: Check, dot: 'bg-slate-400', dropRing: 'ring-slate-400/55 bg-slate-400/[0.06]' },
];

const TicketCardContent = ({
  ticket,
  canManage,
  isAdmin,
  dragHandleProps,
  onOpenAssign,
  onOpenResolve,
  isOverlay = false,
}) => (
  <div className="space-y-2.5">
    <div className="flex items-start justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone="brand" dot={false}>#{ticket.roomNumber || '—'}</Badge>
        <StatusBadge status={ticket.priority || 'medium'} dot={false} />
      </div>
      {canManage && (
        <span
          {...(dragHandleProps || {})}
          className="p-0.5 -m-0.5 rounded text-ink-subtle/70 hover:text-ink touch-none cursor-grab active:cursor-grabbing shrink-0"
          aria-label="Drag ticket handle"
        >
          <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      )}
    </div>

    <div>
      <h4 className="text-xs font-bold text-ink leading-snug line-clamp-2">
        {ticket.title}
      </h4>
      <p className="text-[11px] text-ink-muted mt-1 line-clamp-2 leading-relaxed">
        {ticket.description}
      </p>
    </div>

    <div className="text-[10px] text-ink-subtle flex items-center justify-between gap-2 pt-2 border-t border-line">
      <span className="truncate">{ticket.tenantName || 'Resident'}</span>
      <span className="truncate font-medium text-ink-muted">
        {ticket.assignedStaffId?.name || 'Unassigned'}
      </span>
    </div>

    {!isOverlay && canManage && ticket.status !== 'closed' && ticket.status !== 'resolved' && (
      <div className="flex items-center gap-1.5 pt-1">
        {isAdmin && (
          <Button
            variant="secondary"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              onOpenAssign?.(ticket);
            }}
            className="flex-1 py-1 text-[11px]"
          >
            <UserCheck className="w-3 h-3 text-brand" />
            Assign
          </Button>
        )}
        <Button
          variant="success"
          size="xs"
          onClick={(e) => {
            e.stopPropagation();
            onOpenResolve?.(ticket);
          }}
          className="flex-1 py-1 text-[11px]"
        >
          <Check className="w-3 h-3" />
          Resolve
        </Button>
      </div>
    )}
  </div>
);

const DraggableTicket = ({ ticket, canManage, isAdmin, onOpenAssign, onOpenResolve }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: ticket._id,
    disabled: !canManage,
  });

  return (
    <motion.article
      layout="position"
      ref={setNodeRef}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: isDragging ? 0.3 : 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
      {...(canManage ? attributes : {})}
      {...(canManage ? listeners : {})}
      className={`p-3.5 rounded-xl bg-surface border border-line dark:border-white/[0.08] shadow-card transition-shadow touch-manipulation select-none ${
        canManage ? 'cursor-grab active:cursor-grabbing hover:shadow-card-hover hover:border-line-strong' : ''
      } ${isDragging ? 'ring-2 ring-brand/40' : ''}`}
    >
      <TicketCardContent
        ticket={ticket}
        canManage={canManage}
        isAdmin={isAdmin}
        onOpenAssign={onOpenAssign}
        onOpenResolve={onOpenResolve}
      />
    </motion.article>
  );
};

const DroppableColumn = ({
  col,
  tickets,
  compact = false,
  isDraggingAny,
  canManage,
  isAdmin,
  onOpenAssign,
  onOpenResolve,
}) => {
  const ColIcon = col.icon;
  const { setNodeRef, isOver } = useDroppable({ id: col.id, disabled: !canManage });

  return (
    <section
      ref={setNodeRef}
      aria-label={`${col.label} column`}
      className={`rounded-2xl border p-3 flex flex-col gap-2.5 transition-all duration-150 ${
        compact ? 'min-h-[120px]' : 'min-h-[290px]'
      } ${
        isOver
          ? `ring-2 ${col.dropRing} border-transparent scale-[1.008]`
          : 'bg-surface-muted/45 border-line dark:border-white/[0.06]'
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between px-1 py-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${col.dot}`} />
          <ColIcon className="w-3.5 h-3.5 text-ink-muted shrink-0" />
          <h3 className="text-xs font-bold text-ink tracking-tight truncate">{col.label}</h3>
        </div>
        <span className="text-[11px] font-bold text-ink-subtle bg-surface border border-line rounded-full px-2 py-0.5 tabular-nums shrink-0">
          {tickets.length}
        </span>
      </div>

      {/* Cards */}
      <div className={compact && tickets.length > 0 ? 'grid grid-cols-1 xl:grid-cols-2 gap-2.5' : 'flex-1 space-y-2.5'}>
        <AnimatePresence mode="popLayout">
          {tickets.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`${compact ? 'h-16' : 'h-24'} rounded-xl border border-dashed flex items-center justify-center text-[11px] px-3 text-center transition-colors ${
                isOver
                  ? 'border-brand/60 text-brand font-semibold bg-brand-soft/40'
                  : 'border-line-strong/60 text-ink-subtle'
              }`}
            >
              {canManage && isDraggingAny
                ? `Drop here to move to ${col.label}`
                : compact
                ? `No ${col.label.toLowerCase()} tickets yet`
                : 'No tickets'}
            </motion.div>
          ) : (
            tickets.map((ticket) => (
              <DraggableTicket
                key={ticket._id}
                ticket={ticket}
                canManage={canManage}
                isAdmin={isAdmin}
                onOpenAssign={onOpenAssign}
                onOpenResolve={onOpenResolve}
              />
            ))
          )}
        </AnimatePresence>
      </div>
    </section>
  );
};

export const ComplaintKanban = ({
  tickets = [],
  canManage = false,
  isAdmin = false,
  onMoveStatus,
  onOpenAssign,
  onOpenResolve,
}) => {
  const [activeId, setActiveId] = useState(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor)
  );

  const activeTicket = activeId ? tickets.find((t) => t._id === activeId) : null;

  const handleDragStart = (event) => {
    if (!canManage) return;
    setActiveId(String(event.active.id));
  };

  const handleDragCancel = () => setActiveId(null);

  const handleDragEnd = (event) => {
    const { active, over } = event;
    setActiveId(null);
    if (!canManage || !over) return;
    const ticket = tickets.find((t) => t._id === String(active.id));
    const targetCol = String(over.id);
    if (!ticket || ticket.status === targetCol) return;
    if (targetCol === 'resolved') {
      onOpenResolve?.(ticket);
    } else {
      onMoveStatus?.(ticket, targetCol);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragCancel={handleDragCancel}
      onDragEnd={handleDragEnd}
    >
      <div className="space-y-4">
        {canManage && (
          <p className="inline-flex items-center gap-1.5 text-[11px] text-ink-subtle px-1">
            <Hand className="w-3.5 h-3.5 text-brand/80 shrink-0" />
            Drag cards across columns to update status — on touch screens, press and hold briefly to drag.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {ACTIVE_COLUMNS.map((col) => (
            <DroppableColumn
              key={col.id}
              col={col}
              tickets={tickets.filter((t) => t.status === col.id)}
              isDraggingAny={Boolean(activeId)}
              canManage={canManage}
              isAdmin={isAdmin}
              onOpenAssign={onOpenAssign}
              onOpenResolve={onOpenResolve}
            />
          ))}
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle px-1">
            Completed Drop Zones
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {COMPLETED_COLUMNS.map((col) => (
              <DroppableColumn
                key={col.id}
                col={col}
                tickets={tickets.filter((t) => t.status === col.id)}
                compact
                isDraggingAny={Boolean(activeId)}
                canManage={canManage}
                isAdmin={isAdmin}
                onOpenAssign={onOpenAssign}
                onOpenResolve={onOpenResolve}
              />
            ))}
          </div>
        </div>
      </div>

      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}>
        {activeTicket ? (
          <div className="p-3.5 rounded-xl bg-surface border border-brand/50 shadow-popover rotate-[1.5deg] scale-[1.03] w-[260px] max-w-[85vw]">
            <TicketCardContent ticket={activeTicket} canManage={canManage} isAdmin={isAdmin} isOverlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
