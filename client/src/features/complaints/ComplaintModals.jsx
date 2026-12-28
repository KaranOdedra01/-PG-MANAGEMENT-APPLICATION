import React, { useState, useEffect } from 'react';
import {
  Wrench,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  Modal,
  FormField,
  Input,
  Select,
  Textarea,
  Button,
} from '../../components/ui';

export const RaiseComplaintModal = ({
  isOpen,
  onClose,
  onSubmit,
  isTenant,
  defaultRoomNumber = '',
  submitting = false,
  error = '',
}) => {
  const [formData, setFormData] = useState({
    title: '',
    category: 'electrical',
    priority: 'medium',
    roomNumber: defaultRoomNumber,
    description: '',
  });

  useEffect(() => {
    if (isOpen) {
      setFormData({
        title: '',
        category: 'electrical',
        priority: 'medium',
        roomNumber: defaultRoomNumber || '',
        description: '',
      });
    }
  }, [isOpen, defaultRoomNumber]);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const payload = {
      title: formData.title.trim(),
      category: formData.category,
      roomNumber: formData.roomNumber.trim() || undefined,
      description: formData.description.trim(),
      ...(isTenant ? {} : { priority: formData.priority }),
    };
    onSubmit(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Raise Maintenance Ticket"
      subtitle="Report a room or facility issue for quick turnaround."
      icon={Wrench}
      tone="warning"
      size="md"
      busy={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="raise-complaint-form" loading={submitting}>
            Submit Ticket
          </Button>
        </>
      }
    >
      <form id="raise-complaint-form" onSubmit={handleFormSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <FormField label="Issue Title" required>
          <Input
            type="text"
            required
            maxLength={150}
            placeholder="e.g. AC cooling low or fan regulator broken"
            value={formData.title}
            onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Category" required>
            <Select
              value={formData.category}
              onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
            >
              <option value="electrical">Electrical</option>
              <option value="plumbing">Plumbing</option>
              <option value="cleaning">Cleaning</option>
              <option value="internet">WiFi / Internet</option>
              <option value="security">Security</option>
              <option value="carpentry">Carpentry</option>
              <option value="appliance">Appliance</option>
              <option value="other">General</option>
            </Select>
          </FormField>

          {!isTenant ? (
            <FormField label="Priority Level" required>
              <Select
                value={formData.priority}
                onChange={(e) => setFormData((prev) => ({ ...prev, priority: e.target.value }))}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </FormField>
          ) : (
            <div className="flex flex-col justify-end">
              <div className="p-2.5 rounded-xl bg-brand-soft border border-brand/25 text-[11px] text-brand-text flex items-start gap-2 leading-snug">
                <ShieldCheck className="w-4 h-4 text-brand-text shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold">Admin-assessed:</strong> Priority is assigned upon review.
                </span>
              </div>
            </div>
          )}
        </div>

        <FormField
          label="Room Number"
          required={!isTenant}
          hint={isTenant ? 'Linked automatically to your assigned room.' : undefined}
        >
          <Input
            type="text"
            required={!isTenant}
            maxLength={30}
            placeholder="e.g. 204"
            value={formData.roomNumber}
            onChange={(e) => setFormData((prev) => ({ ...prev, roomNumber: e.target.value }))}
          />
        </FormField>

        <FormField label="Detailed Description" required hint="Minimum 5 characters">
          <Textarea
            rows={3}
            required
            minLength={5}
            maxLength={2000}
            placeholder="Describe what happened, when it started, and any helpful details..."
            value={formData.description}
            onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
          />
        </FormField>
      </form>
    </Modal>
  );
};

export const AssignStaffModal = ({
  isOpen,
  onClose,
  ticket,
  staffList = [],
  onSubmit,
  submitting = false,
  error = '',
}) => {
  const [selectedStaffId, setSelectedStaffId] = useState('');

  useEffect(() => {
    if (isOpen) {
      const currentAssigned = ticket?.assignedStaffId?._id || ticket?.assignedStaffId || '';
      const validCurrent = staffList.some((s) => s._id === currentAssigned) ? currentAssigned : '';
      setSelectedStaffId(validCurrent || staffList[0]?._id || '');
    }
  }, [isOpen, ticket, staffList]);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!selectedStaffId) return;
    onSubmit(selectedStaffId);
  };

  return (
    <Modal
      isOpen={isOpen && !!ticket}
      onClose={onClose}
      title="Assign Maintenance Staff"
      subtitle={ticket ? `Ticket: ${ticket.title}${ticket.roomNumber ? ` · Room #${ticket.roomNumber}` : ''}` : ''}
      icon={UserCheck}
      size="sm"
      busy={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="assign-staff-form"
            loading={submitting}
            disabled={!selectedStaffId || staffList.length === 0}
          >
            Assign Staff
          </Button>
        </>
      }
    >
      <form id="assign-staff-form" onSubmit={handleFormSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <FormField label="Verified Personnel" required>
          <Select
            required
            value={selectedStaffId}
            onChange={(e) => setSelectedStaffId(e.target.value)}
            disabled={staffList.length === 0}
          >
            {staffList.length > 0 ? (
              staffList.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({String(s.role || 'staff').toUpperCase()})
                </option>
              ))
            ) : (
              <option value="">No active staff accounts found</option>
            )}
          </Select>
        </FormField>

        {staffList.length === 0 && (
          <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 p-3 rounded-xl">
            Add an active staff member under Staff Management before assigning tickets.
          </p>
        )}
      </form>
    </Modal>
  );
};

export const ResolveTicketModal = ({
  isOpen,
  onClose,
  ticket,
  onSubmit,
  submitting = false,
  error = '',
  requireNote = false,
}) => {
  const [resolutionNote, setResolutionNote] = useState('');
  const [actualCost, setActualCost] = useState('');

  useEffect(() => {
    if (isOpen) {
      setResolutionNote('');
      setActualCost('');
    }
  }, [isOpen, ticket?._id]);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const parsedCost = actualCost === '' ? 0 : Math.max(0, Number(actualCost) || 0);
    onSubmit({
      resolutionNote: resolutionNote.trim() || 'Resolved and inspected by maintenance team.',
      actualCost: parsedCost,
    });
  };

  return (
    <Modal
      isOpen={isOpen && !!ticket}
      onClose={onClose}
      title="Complete & Resolve Ticket"
      subtitle={
        ticket
          ? `${ticket.ticketNumber ? `#${ticket.ticketNumber} · ` : ''}${ticket.title}${ticket.roomNumber ? ` (Room #${ticket.roomNumber})` : ''}`
          : ''
      }
      icon={CheckCircle2}
      tone="success"
      size="sm"
      busy={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="resolve-ticket-form" variant="success" loading={submitting}>
            Mark as Resolved
          </Button>
        </>
      }
    >
      <form id="resolve-ticket-form" onSubmit={handleFormSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <FormField
          label="Resolution Summary"
          required={requireNote}
          hint="Shared with the resident so they can confirm the fix."
        >
          <Textarea
            rows={3}
            required={requireNote}
            maxLength={1000}
            placeholder="e.g. Replaced faulty socket and tested load safety."
            value={resolutionNote}
            onChange={(e) => setResolutionNote(e.target.value)}
          />
        </FormField>

        <FormField
          label="Actual Repair Cost (₹)"
          hint="Optional parts or technician cost for records."
        >
          <Input
            type="number"
            min="0"
            step="1"
            inputMode="decimal"
            placeholder="0"
            value={actualCost}
            onChange={(e) => setActualCost(e.target.value)}
          />
        </FormField>
      </form>
    </Modal>
  );
};
