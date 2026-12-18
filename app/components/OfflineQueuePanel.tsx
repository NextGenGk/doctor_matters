'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  CheckCircle2,
  Banknote,
  RefreshCw,
  Clock,
  RotateCcw,
  Users,
  Megaphone,
  ArrowUp,
  ArrowDown,
  GripVertical,
  XCircle,
  Edit3,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { fetchWithAuth } from '@/lib/fetchWithAuth';

interface QueueToken {
  aid: string;
  token_number: number | null;
  queue_position: number | null;
  queue_order: number | null;
  queue_status: string;
  estimated_wait_minutes: number | null;
  estimated_start_at: string | null;
  eta_source?: 'auto' | 'manual' | string;
  scheduled_date: string;
  scheduled_time: string;
  status: string;
  chief_complaint: string;
  payment_method: string;
  payment_status: string;
  cash_collected_at?: string | null;
  consultation_fee?: number | string | null;
  patient_name: string;
  patient_phone: string | null;
}

interface QueueState {
  current_token: number;
  last_issued_token: number;
  avg_consult_minutes: number;
  is_paused: boolean;
}

function padToken(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  return String(Number(n)).padStart(3, '0');
}

export default function OfflineQueuePanel({ token }: { token: string | null }) {
  const [state, setState] = useState<QueueState>({
    current_token: 0,
    last_issued_token: 0,
    avg_consult_minutes: 15,
    is_paused: false,
  });
  const [tokens, setTokens] = useState<QueueToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [draggedAid, setDraggedAid] = useState<string | null>(null);
  const [editingEtaAid, setEditingEtaAid] = useState<string | null>(null);
  const [etaTimeInput, setEtaTimeInput] = useState<string>('');
  const [confirmCancelAid, setConfirmCancelAid] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const res = await fetchWithAuth('/api/doctor/queue', token);
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        setTokens(data.tokens || []);
      }
    } catch (err) {
      console.error('Failed to load offline queue:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  async function runAction(
    action: string,
    extra: Record<string, unknown> = {},
    successMsg?: string,
  ) {
    if (!token || busy) return;
    setBusy(action + String(extra.aid || ''));
    try {
      const res = await fetchWithAuth('/api/doctor/queue', token, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Queue update failed');
      }
      if (successMsg) toast.success(successMsg);
      await loadQueue();
    } catch (err: any) {
      toast.error(err?.message || 'Queue update failed');
    } finally {
      setBusy(null);
    }
  }

  const activeWaitingTokens = tokens.filter(
    (t) => t.status !== 'completed' && t.status !== 'cancelled' && ['waiting', 'called'].includes(t.queue_status),
  );
  const waitingCount = activeWaitingTokens.length;

  const handleDropOn = (targetAid: string) => {
    if (!draggedAid || draggedAid === targetAid) {
      setDraggedAid(null);
      return;
    }
    const ids = activeWaitingTokens.map((t) => t.aid);
    const fromIdx = ids.indexOf(draggedAid);
    const toIdx = ids.indexOf(targetAid);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedAid(null);
      return;
    }
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedAid);
    setDraggedAid(null);
    void runAction('reorder_queue', { ordered_aids: ids }, 'Queue order updated');
  };

  const handleSaveCustomEta = (t: QueueToken) => {
    if (!etaTimeInput.trim()) return;
    const baseDate = String(t.scheduled_date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const targetIso = new Date(`${baseDate}T${etaTimeInput}:00+05:30`).toISOString();
    setEditingEtaAid(null);
    void runAction('adjust_eta', { aid: t.aid, estimated_start_at: targetIso }, 'Estimated arrival updated');
  };

  return (
    <div className="mb-8 rounded-[2rem] border border-blue-100 bg-white p-5 sm:p-6 shadow-[var(--shadow-sm)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700">
              <Users className="h-3.5 w-3.5" />
              In-Clinic OPD Token Queue
            </span>
            {state.is_paused && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                PAUSED
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm text-blue-700/80">
            Now Serving:{' '}
            <span className="font-black text-blue-900">
              {state.current_token > 0 ? `#${padToken(state.current_token)}` : '—'}
            </span>{' '}
            · Waiting: <span className="font-bold">{waitingCount}</span> · Avg:{' '}
            <span className="font-bold">{state.avg_consult_minutes}m</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadQueue()}
            disabled={loading || Boolean(busy)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() =>
              void runAction(
                'toggle_pause',
                {},
                state.is_paused ? 'Queue resumed — patients notified' : 'Queue paused — patients notified',
              )
            }
            disabled={Boolean(busy)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
          >
            {state.is_paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {state.is_paused ? 'Resume Queue' : 'Pause Queue'}
          </button>

          <button
            type="button"
            onClick={() => void runAction('call_next', {}, 'Called next patient token')}
            disabled={Boolean(busy) || waitingCount === 0 || state.is_paused}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            <Megaphone className="h-3.5 w-3.5" />
            Call Next Token
          </button>
        </div>
      </div>

      {tokens.length === 0 ? (
        <p className="rounded-2xl bg-blue-50/50 px-4 py-4 text-center text-xs font-medium text-blue-600">
          No in-clinic tokens issued for today yet. Accept an offline appointment to issue Token #001.
        </p>
      ) : (
        <div className="space-y-3">
          {tokens.map((t) => {
            const isCashPending = t.payment_method === 'cash' && t.payment_status !== 'paid';
            const isCashPaid = t.payment_method === 'cash' && t.payment_status === 'paid';
            const isReorderable = ['waiting', 'called'].includes(t.queue_status) && t.status !== 'completed';
            const activeIdx = activeWaitingTokens.findIndex((x) => x.aid === t.aid);
            const feeNum = Number(t.consultation_fee || 0);

            return (
              <div
                key={t.aid}
                draggable={isReorderable}
                onDragStart={() => isReorderable && setDraggedAid(t.aid)}
                onDragOver={(e) => {
                  if (isReorderable) e.preventDefault();
                }}
                onDrop={() => isReorderable && handleDropOn(t.aid)}
                className={`rounded-2xl border px-4 py-3.5 transition-colors ${
                  draggedAid === t.aid
                    ? 'border-blue-400 bg-blue-50/80'
                    : 'border-blue-100/80 bg-blue-50/30'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {isReorderable && (
                      <div className="flex flex-col items-center gap-0.5 pt-0.5">
                        <GripVertical className="h-4 w-4 text-blue-300 cursor-grab" />
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            aria-label={`Move Token #${padToken(t.token_number)} up`}
                            disabled={Boolean(busy) || activeIdx <= 0}
                            onClick={() =>
                              void runAction('reorder_queue', { aid: t.aid, direction: 'up' }, 'Queue reordered')
                            }
                            className="rounded p-0.5 text-blue-600 hover:bg-blue-100 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Move Token #${padToken(t.token_number)} down`}
                            disabled={Boolean(busy) || activeIdx === -1 || activeIdx >= activeWaitingTokens.length - 1}
                            onClick={() =>
                              void runAction('reorder_queue', { aid: t.aid, direction: 'down' }, 'Queue reordered')
                            }
                            className="rounded p-0.5 text-blue-600 hover:bg-blue-100 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-600 text-white">
                      <span className="text-[8px] font-bold uppercase opacity-80">Token</span>
                      <span className="text-sm font-black leading-none">#{padToken(t.token_number)}</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-blue-950">{t.patient_name}</p>
                        {t.queue_position != null && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                            Pos #{t.queue_position}
                          </span>
                        )}
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-blue-700 border border-blue-100">
                          {t.queue_status}
                        </span>
                        {t.payment_method === 'cash' ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              isCashPaid
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isCashPaid ? 'Pay at Clinic · PAID' : 'Pay at Clinic · PENDING'}
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                            Online Paid
                          </span>
                        )}
                        {feeNum > 0 && (
                          <span className="text-[11px] font-bold text-blue-900">₹{feeNum}</span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-blue-700/80">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Slot {t.scheduled_time}
                        </span>
                        {t.estimated_start_at && (
                          <span>
                            · ETA:{' '}
                            <strong className="text-blue-950">
                              {new Date(t.estimated_start_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </strong>
                          </span>
                        )}
                        {t.eta_source === 'manual' && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-700">
                            Manual ETA
                          </span>
                        )}
                        {isCashPaid && t.cash_collected_at && (
                          <span className="text-[10px] text-emerald-700">
                            · Confirmed {new Date(t.cash_collected_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isCashPending && (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction('collect_cash', { aid: t.aid }, 'Payment confirmed as received')
                        }
                        disabled={Boolean(busy)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Banknote className="h-3.5 w-3.5" />
                        Confirm Payment Received
                      </button>
                    )}

                    {t.queue_status === 'waiting' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void runAction('call_token', { aid: t.aid }, `Called Token #${padToken(t.token_number)}`)
                          }
                          disabled={Boolean(busy) || state.is_paused}
                          className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                        >
                          Call
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void runAction('skip_token', { aid: t.aid }, `Skipped Token #${padToken(t.token_number)}`)
                          }
                          disabled={Boolean(busy)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                        >
                          <SkipForward className="h-3 w-3" />
                          Skip
                        </button>
                      </>
                    )}

                    {t.queue_status === 'called' && (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction('start_consultation', { aid: t.aid }, 'Consultation started')
                        }
                        disabled={Boolean(busy)}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        Start Consult
                      </button>
                    )}

                    {['waiting', 'called', 'in_consultation'].includes(t.queue_status) && t.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction('complete_consultation', { aid: t.aid }, 'Consultation marked completed')
                        }
                        disabled={Boolean(busy)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Mark Completed
                      </button>
                    )}

                    {isReorderable && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEtaAid(editingEtaAid === t.aid ? null : t.aid);
                          setEtaTimeInput(
                            t.estimated_start_at
                              ? new Date(t.estimated_start_at).toTimeString().slice(0, 5)
                              : '10:30',
                          );
                        }}
                        disabled={Boolean(busy)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                      >
                        <Edit3 className="h-3 w-3" />
                        Adjust ETA
                      </button>
                    )}

                    {t.status !== 'completed' && t.status !== 'cancelled' && (
                      confirmCancelAid === t.aid ? (
                        <div className="inline-flex items-center gap-1 rounded-lg bg-red-50 border border-red-200 px-2 py-1">
                          <span className="text-[10px] font-bold text-red-700">Cancel?</span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmCancelAid(null);
                              void runAction('cancel_token', { aid: t.aid }, `Cancelled Token #${padToken(t.token_number)}`);
                            }}
                            className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelAid(null)}
                            className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-gray-600 border border-gray-200"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelAid(t.aid)}
                          disabled={Boolean(busy)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3 w-3" />
                          Cancel
                        </button>
                      )
                    )}

                    {t.queue_status === 'skipped' && (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction('requeue_token', { aid: t.aid }, `Requeued Token #${padToken(t.token_number)}`)
                        }
                        disabled={Boolean(busy)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Requeue
                      </button>
                    )}
                  </div>
                </div>

                {editingEtaAid === t.aid && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-100 bg-white p-2.5">
                    <span className="text-[11px] font-bold text-indigo-800">Manual ETA:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEtaAid(null);
                        void runAction('adjust_eta', { aid: t.aid, offset_minutes: -10 }, 'ETA moved 10m earlier');
                      }}
                      className="rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700"
                    >
                      -10m
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEtaAid(null);
                        void runAction('adjust_eta', { aid: t.aid, offset_minutes: 15 }, 'ETA shifted +15m');
                      }}
                      className="rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700"
                    >
                      +15m
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEtaAid(null);
                        void runAction('adjust_eta', { aid: t.aid, offset_minutes: 30 }, 'ETA shifted +30m');
                      }}
                      className="rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700"
                    >
                      +30m
                    </button>
                    <input
                      type="time"
                      value={etaTimeInput}
                      onChange={(e) => setEtaTimeInput(e.target.value)}
                      className="rounded-lg border border-indigo-200 px-2 py-1 text-xs text-blue-950"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCustomEta(t)}
                      className="rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-bold text-white"
                    >
                      Set Time
                    </button>
                    {t.eta_source === 'manual' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEtaAid(null);
                          void runAction('reset_eta', { aid: t.aid }, 'Reset to automatic ETA');
                        }}
                        className="rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-semibold text-gray-600"
                      >
                        Reset Auto
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
