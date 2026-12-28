import React from 'react';
import { Phone, Mail, Calendar, LogOut, Edit3, Trash2, HeartHandshake, Shield } from 'lucide-react';
import { formatCurrency, formatDate } from '../../config/brand';
import { Card, Avatar, Badge, StatusBadge, Button } from '../../components/ui';

export const TenantCard = ({ tenant, isAdmin, onEdit, onCheckout, onDelete }) => {
  const isCheckedOut = tenant.status === 'checked-out';

  return (
    <Card hover className="p-5 flex flex-col justify-between gap-4">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={tenant.name} size="md" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-ink truncate">{tenant.name}</h3>
              <p className="text-xs text-ink-subtle truncate mt-0.5">{tenant.email}</p>
              {tenant.userId?.memberId && (
                <span className="inline-flex items-center mt-1 px-1.5 py-0.5 rounded bg-accent-soft text-accent border border-accent/20 font-mono text-[10px] font-bold">
                  {tenant.userId.memberId}
                </span>
              )}
            </div>
          </div>
          <StatusBadge status={tenant.status} />
        </div>

        <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-surface-muted/60 border border-line text-xs">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle block">Room / Bed</span>
            <span className="font-bold text-ink mt-0.5 block truncate">
              #{tenant.roomNumber || '—'}{tenant.bedNumber ? ` · ${tenant.bedNumber}` : ''}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle block">Monthly Rent</span>
            <span className="font-bold text-brand-text tabular-nums mt-0.5 block">
              {tenant.monthlyRent != null ? formatCurrency(tenant.monthlyRent) : '—'}
            </span>
          </div>
        </div>

        <div className="space-y-1.5 text-xs text-ink-muted">
          <p className="flex items-center gap-2 truncate">
            <Phone className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
            <span className="tabular-nums">{tenant.phone || 'Not provided'}</span>
          </p>
          <p className="flex items-center gap-2 truncate">
            <Mail className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
            <span className="truncate">{tenant.email}</span>
          </p>
          <p className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
            <span>Joined {formatDate(tenant.checkInDate || tenant.createdAt)}</span>
          </p>
          {tenant.idProofType && (
            <p className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
              <span className="truncate">
                {tenant.idProofType}: <span className="font-mono text-[11px] text-ink">{tenant.idProofNumber || 'Pending'}</span>
              </span>
            </p>
          )}
          {tenant.emergencyContact?.name && (
            <p className="flex items-center gap-2 truncate">
              <HeartHandshake className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
              <span className="truncate">
                {tenant.emergencyContact.name}
                {tenant.emergencyContact.relation ? ` (${tenant.emergencyContact.relation})` : ''}
              </span>
            </p>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-line text-xs">
          <span className="text-ink-subtle">Security Deposit</span>
          <Badge tone="neutral" dot={false} className="tabular-nums">
            {formatCurrency(tenant.securityDeposit || 0)}
          </Badge>
        </div>
      </div>

      <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {!isCheckedOut && (
            <Button variant="secondary" size="xs" onClick={() => onCheckout(tenant)}>
              <LogOut className="w-3.5 h-3.5 text-amber-500" />
              Check-Out
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onEdit(tenant)}
            aria-label={`Edit ${tenant.name}`}
            title="Edit resident"
          >
            <Edit3 className="w-4 h-4" />
          </Button>
          {isAdmin && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onDelete(tenant)}
              aria-label={`Archive ${tenant.name}`}
              title="Archive resident"
              className="hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
};
