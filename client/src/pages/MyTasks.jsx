import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import { ResolveTicketModal } from '../features/complaints/ComplaintModals';
import {
  PageHeader,
  StatCard,
  Card,
  DataTable,
  Button,
  Badge,
  StatusBadge,
  Select,
  ListSkeleton,
  EmptyState,
  ErrorState,
} from '../components/ui';
import { formatDate } from '../config/brand';
import {
  ClipboardList,
  Flame,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Check,
  Play,
  Clock,
} from 'lucide-react';

export const MyTasks = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  // Resolve Modal
  const [selectedTask, setSelectedTask] = useState(null);
  const [resolving, setResolving] = useState(false);
  const [modalError, setModalError] = useState('');

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.getAll('/complaints/my-tasks');
      if (res.data?.success) {
        setTasks(res.data.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load assigned tasks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleStartWork = async (taskId) => {
    try {
      await api.patch(`/complaints/${taskId}/status`, { status: 'in-progress' });
      toast.success('Task marked In Progress');
      fetchTasks();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update task status');
    }
  };

  const handleResolveSubmit = async ({ resolutionNote, actualCost }) => {
    if (!selectedTask) return;
    setModalError('');
    setResolving(true);
    try {
      await api.patch(`/complaints/${selectedTask._id}/status`, {
        status: 'resolved',
        resolutionNote,
        actualCost,
      });
      setSelectedTask(null);
      toast.success('Task marked as resolved');
      fetchTasks();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to resolve task');
    } finally {
      setResolving(false);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
      const matchesPriority = priorityFilter === 'all' || t.priority === priorityFilter;
      return matchesStatus && matchesPriority;
    });
  }, [tasks, statusFilter, priorityFilter]);

  const counts = useMemo(() => ({
    total: tasks.length,
    urgent: tasks.filter((t) => t.priority === 'urgent' || t.priority === 'high').length,
    inProgress: tasks.filter((t) => t.status === 'in-progress').length,
  }), [tasks]);

  const openTicketInHub = (task) => {
    const query = task.ticketNumber || task.title || '';
    navigate(query ? `/complaints?search=${encodeURIComponent(query)}` : '/complaints');
  };

  const columns = [
    {
      key: 'ticket',
      label: 'Ticket',
      render: (task) => (
        <div className="max-w-md space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-ink">{task.title}</span>
            {task.ticketNumber && <Badge tone="neutral">#{task.ticketNumber}</Badge>}
          </div>
          <p className="text-xs text-ink-subtle line-clamp-1">{task.description}</p>
        </div>
      ),
    },
    {
      key: 'location',
      label: 'Location',
      render: (task) => (
        <div>
          <span className="font-semibold text-ink block">Room #{task.roomNumber || '—'}</span>
          <span className="text-xs text-ink-subtle">{task.tenantName || 'Resident'}</span>
        </div>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (task) => <StatusBadge status={task.priority || 'medium'} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (task) => <StatusBadge status={task.status} />,
    },
    {
      key: 'createdAt',
      label: 'Logged',
      render: (task) => (
        <span className="text-xs text-ink-muted whitespace-nowrap">
          {formatDate(task.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (task) => (
        <div className="flex items-center justify-end gap-1.5">
          {task.status !== 'in-progress' && task.status !== 'resolved' && task.status !== 'closed' && (
            <Button variant="secondary" size="xs" onClick={() => handleStartWork(task._id)}>
              <Play className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Start
            </Button>
          )}
          <Button
            variant="success"
            size="xs"
            onClick={() => {
              setModalError('');
              setSelectedTask(task);
            }}
          >
            <Check className="w-3.5 h-3.5" />
            Resolve
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => openTicketInHub(task)}
            aria-label={`Open ${task.title} in Complaints`}
            title="View in Complaints Hub"
          >
            <ExternalLink className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 sd-fade-in">
      <PageHeader
        badge="Staff Queue"
        title="My Assigned Tasks"
        subtitle="Review, start, and resolve maintenance requests assigned to you, sorted by priority."
        actions={
          <Button
            variant="secondary"
            size="icon"
            onClick={fetchTasks}
            disabled={loading}
            aria-label="Refresh task queue"
            title="Refresh Queue"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-brand' : ''}`} />
          </Button>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Assigned"
          value={counts.total}
          hint="Active queue items"
          icon={ClipboardList}
          tone="brand"
        />
        <StatCard
          label="Urgent & High"
          value={counts.urgent}
          hint="Needs immediate attention"
          icon={Flame}
          tone="danger"
        />
        <StatCard
          label="In Progress"
          value={counts.inProgress}
          hint="Currently being worked"
          icon={Clock}
          tone="warning"
        />
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-ink-subtle">Filter by:</span>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter tasks by status"
          className="w-auto min-w-[150px] py-2 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open / Pending</option>
          <option value="assigned">Assigned</option>
          <option value="in-progress">In Progress</option>
          <option value="waiting-for-parts">Waiting For Parts</option>
        </Select>

        <Select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label="Filter tasks by priority"
          className="w-auto min-w-[140px] py-2 text-xs"
        >
          <option value="all">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </Select>

        {(statusFilter !== 'all' || priorityFilter !== 'all') && (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => {
              setStatusFilter('all');
              setPriorityFilter('all');
            }}
          >
            Clear
          </Button>
        )}
      </Card>

      {/* Queue Content */}
      {error ? (
        <ErrorState title="Could not load tasks" message={error} onRetry={fetchTasks} />
      ) : loading ? (
        <ListSkeleton rows={4} />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={tasks.length === 0 ? 'All caught up!' : 'No tasks match these filters'}
          description={
            tasks.length === 0
              ? 'You have no pending maintenance tasks assigned right now.'
              : 'Adjust the status or priority filters to view other assigned tasks.'
          }
          action={
            tasks.length > 0 ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setStatusFilter('all');
                  setPriorityFilter('all');
                }}
              >
                Reset Filters
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block">
            <DataTable columns={columns} rows={filteredTasks} />
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredTasks.map((task) => (
              <Card key={task._id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      {task.ticketNumber && <Badge tone="neutral">#{task.ticketNumber}</Badge>}
                      <StatusBadge status={task.priority || 'medium'} />
                      <StatusBadge status={task.status} />
                    </div>
                    <h3 className="text-sm font-bold text-ink">{task.title}</h3>
                    <p className="text-xs text-ink-muted mt-1 line-clamp-2">{task.description}</p>
                  </div>
                </div>

                <div className="text-xs text-ink-subtle flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
                  <span>
                    Room <strong className="text-ink">#{task.roomNumber || '—'}</strong> · {task.tenantName || 'Resident'}
                  </span>
                  <span>{formatDate(task.createdAt)}</span>
                </div>

                <div className="flex items-center gap-2">
                  {task.status !== 'in-progress' && task.status !== 'resolved' && task.status !== 'closed' && (
                    <Button
                      variant="secondary"
                      size="xs"
                      className="flex-1"
                      onClick={() => handleStartWork(task._id)}
                    >
                      <Play className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      Start Work
                    </Button>
                  )}
                  <Button
                    variant="success"
                    size="xs"
                    className="flex-1"
                    onClick={() => {
                      setModalError('');
                      setSelectedTask(task);
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    Resolve
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    onClick={() => openTicketInHub(task)}
                    aria-label={`Open ${task.title} in Complaints`}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <ResolveTicketModal
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        ticket={selectedTask}
        onSubmit={handleResolveSubmit}
        submitting={resolving}
        error={modalError}
        requireNote={true}
      />
    </div>
  );
};

export default MyTasks;
