import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';

export const ConfirmDeleteModal = ({
  isOpen,
  onConfirm,
  onCancel,
  title = 'Confirm Deletion',
  message = 'Are you sure you want to delete this record? This action cannot be undone.',
  confirmLabel = 'Delete',
  isDanger = true,
  loading = false,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onCancel}
    title={title}
    size="sm"
    busy={loading}
    footer={
      <>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant={isDanger ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </>
    }
  >
    <div className="flex items-start gap-3.5">
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
          isDanger
            ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
            : 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
        }`}
      >
        <AlertTriangle className="w-5 h-5" />
      </div>
      <p className="text-sm text-ink-muted leading-relaxed pt-1">{message}</p>
    </div>
  </Modal>
);

export default ConfirmDeleteModal;
