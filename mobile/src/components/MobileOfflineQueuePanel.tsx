import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Image } from "expo-image";
import {
  Play,
  Pause,
  Megaphone,
  ArrowUp,
  ArrowDown,
  Banknote,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
} from "lucide-react-native";
import { COLORS, FONTS } from "@/constants/theme";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { globalShowToast as showToast } from "@/lib/NotificationContext";

interface QueueToken {
  aid: string;
  token_number: number | null;
  queue_position: number | null;
  queue_status: string;
  estimated_start_at: string | null;
  eta_source?: string;
  scheduled_time: string;
  status: string;
  payment_method: string;
  payment_status: string;
  consultation_fee?: number | string | null;
  patient_name: string;
  patient_phone?: string | null;
  patient_avatar?: string | null;
}

function getInitials(name?: string | null): string {
  const clean = String(name || "P").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

interface QueueState {
  current_token: number;
  avg_consult_minutes: number;
  is_paused: boolean;
}

function padToken(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(Number(n))) return "---";
  return String(Number(n)).padStart(3, "0");
}

export function MobileOfflineQueuePanel({
  getToken,
  onQueueChanged,
  fallback,
  embedded = false,
}: {
  getToken: () => Promise<string | null>;
  onQueueChanged?: () => void;
  fallback?: React.ReactNode;
  embedded?: boolean;
}) {
  const [state, setState] = useState<QueueState>({
    current_token: 0,
    avg_consult_minutes: 15,
    is_paused: false,
  });
  const [tokens, setTokens] = useState<QueueToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [etaAdjustAid, setEtaAdjustAid] = useState<string | null>(null);

  const loadQueue = useCallback(async (showFeedback = false) => {
    try {
      const token = await getToken();
      if (!token) {
        if (showFeedback) showToast("Not Signed In", "Please sign in again.", "error");
        return;
      }
      setLoading(true);
      const res = await fetchWithAuth("/api/doctor/queue", token);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error || `Failed (${res.status})`);
      }
      setState(data.state);
      setTokens(data.tokens || []);
      if (showFeedback) showToast("Refreshed", "OPD queue updated", "success");
    } catch (e: any) {
      console.error("[MobileOfflineQueue] load failed:", e);
      if (showFeedback) showToast("Error", e?.message || "Failed to refresh queue", "error");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const runAction = async (
    action: string,
    extra: Record<string, unknown> = {},
    msg?: string,
  ) => {
    if (busy) return;
    setBusy(action + String(extra.aid || ""));
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetchWithAuth("/api/doctor/queue", token, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok || !data.success)
        throw new Error(data.error || "Queue update failed");
      if (msg) showToast("Queue Updated", msg, "success");
      await loadQueue();
      onQueueChanged?.();
    } catch (err: any) {
      showToast("Error", err?.message || "Queue update failed", "error");
    } finally {
      setBusy(null);
    }
  };

  const activeWaiting = tokens.filter(
    (t) =>
      t.status !== "completed" &&
      t.status !== "cancelled" &&
      ["waiting", "called"].includes(t.queue_status || "waiting"),
  );

  if (!loading && tokens.length === 0 && embedded) {
    return null;
  }

  if (!loading && tokens.length === 0 && fallback) {
    return <>{fallback}</>;
  }

  return (
    <View style={[styles.card, embedded && styles.embeddedCard]}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.badgeRow}>
            <Text style={styles.title}>In-Clinic OPD Queue</Text>
            {state.is_paused && (
              <View style={styles.pausedPill}>
                <Text style={styles.pausedPillText}>PAUSED</Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.pauseIconBtn}
            disabled={Boolean(busy)}
            onPress={() =>
              void runAction(
                "toggle_pause",
                {},
                state.is_paused ? "Queue resumed" : "Queue paused",
              )
            }
            accessibilityLabel={state.is_paused ? "Play queue" : "Pause queue"}
          >
            {state.is_paused ? (
              <Play size={13} color="#92400E" />
            ) : (
              <Pause size={13} color="#92400E" />
            )}
            <Text style={styles.pauseIconBtnText}>
              {state.is_paused ? "Play" : "Pause"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => void loadQueue(true)}
            style={styles.refreshIconBtn}
            disabled={loading}
            accessibilityLabel="Refresh queue"
          >
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <RefreshCw size={13} color={COLORS.primary} />
            )}
            <Text style={styles.refreshIconBtnText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.subtitle}>
        Serving #{padToken(state.current_token)} · Waiting{" "}
        {activeWaiting.length} · Avg {state.avg_consult_minutes}m
      </Text>

      <TouchableOpacity
        style={[
          styles.callNextBtn,
          (activeWaiting.length === 0 || state.is_paused) && { opacity: 0.45 },
        ]}
        disabled={
          Boolean(busy) || activeWaiting.length === 0 || state.is_paused
        }
        onPress={() =>
          void runAction("call_next", {}, "Called next patient token")
        }
        activeOpacity={0.85}
      >
        <Megaphone size={14} color="#FFFFFF" />
        <Text style={styles.callNextText}>
          {state.is_paused ? "Queue Paused" : "Call Next Token"}
        </Text>
      </TouchableOpacity>

      {!loading && tokens.length === 0 ? (
        <View style={styles.emptyQueueBox}>
          <Text style={styles.emptyQueueText}>
            No active OPD tokens for today.
          </Text>
        </View>
      ) : null}

      {tokens.map((t) => {
        const qStatus = t.queue_status || "waiting";
        const isReorderable =
          ["waiting", "called"].includes(qStatus) && t.status !== "completed";
        const idx = activeWaiting.findIndex((x) => x.aid === t.aid);
        const isCashPending =
          t.payment_method === "cash" && t.payment_status !== "paid";

        if (!loading && tokens.length === 0 && fallback) {
    return <>{fallback}</>;
  }

  return (
          <View key={t.aid} style={styles.tokenItem}>
            <View style={styles.tokenTopRow}>
              {t.patient_avatar ? (
                <Image
                  source={{ uri: t.patient_avatar }}
                  style={styles.patientAvatar}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={styles.patientAvatarFallback}>
                  <Text style={styles.patientAvatarInitials}>
                    {getInitials(t.patient_name)}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <View style={styles.nameBadgeRow}>
                  <Text style={styles.patientName} numberOfLines={1}>
                    {t.patient_name}
                  </Text>
                  <View style={styles.tokenBadge}>
                    <Text style={styles.tokenBadgeText}>
                      #{padToken(t.token_number)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.metaText}>
                  #{t.queue_position ?? "—"} ·{" "}
                  {t.queue_status === "waiting"
                    ? "Waiting"
                    : t.queue_status.replace(/_/g, " ")}{" "}
                  ·{" "}
                  {t.estimated_start_at
                    ? new Date(t.estimated_start_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : t.scheduled_time}
                  {t.eta_source === "manual" ? " (Manual)" : ""}
                </Text>
                <Text
                  style={[
                    styles.paymentMeta,
                    t.payment_status === "paid" && { color: "#059669" },
                  ]}
                >
                  {t.payment_method === "cash"
                    ? t.payment_status === "paid"
                      ? "Cash Paid"
                      : `Pay at Clinic · ₹${Number(t.consultation_fee || 0)} pending`
                    : "Paid Online"}
                </Text>
              </View>

              {isReorderable && activeWaiting.length > 1 && (
                <View style={styles.reorderGroup}>
                  <TouchableOpacity
                    disabled={Boolean(busy) || idx <= 0}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    onPress={() => {
                      const nextOrder = activeWaiting.map((x) => x.aid);
                      if (idx > 0) {
                        [nextOrder[idx - 1], nextOrder[idx]] = [nextOrder[idx], nextOrder[idx - 1]];
                        void runAction("reorder_queue", { ordered_aids: nextOrder }, "Moved up");
                      }
                    }}
                    style={[styles.reorderBtn, idx <= 0 && { opacity: 0.3 }]}
                  >
                    <ArrowUp size={15} color={COLORS.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={
                      Boolean(busy) ||
                      idx === -1 ||
                      idx >= activeWaiting.length - 1
                    }
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    onPress={() => {
                      const nextOrder = activeWaiting.map((x) => x.aid);
                      if (idx !== -1 && idx < nextOrder.length - 1) {
                        [nextOrder[idx], nextOrder[idx + 1]] = [nextOrder[idx + 1], nextOrder[idx]];
                        void runAction("reorder_queue", { ordered_aids: nextOrder }, "Moved down");
                      }
                    }}
                    style={[
                      styles.reorderBtn,
                      (idx === -1 || idx >= activeWaiting.length - 1) && {
                        opacity: 0.3,
                      },
                    ]}
                  >
                    <ArrowDown size={15} color={COLORS.primary} />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <View style={styles.minimalActionsRow}>
              {isCashPending && (
                <TouchableOpacity
                  style={styles.softGreenPill}
                  disabled={Boolean(busy)}
                  onPress={() =>
                    void runAction(
                      "collect_cash",
                      { aid: t.aid },
                      "Payment confirmed",
                    )
                  }
                  activeOpacity={0.8}
                >
                  <Banknote size={13} color="#047857" />
                  <Text style={styles.softGreenText}>
                    Confirm ₹{Number(t.consultation_fee || 0)}
                  </Text>
                </TouchableOpacity>
              )}

              {["waiting", "called", "in_consultation"].includes(
                t.queue_status,
              ) &&
                t.status !== "completed" && (
                  <TouchableOpacity
                    style={styles.solidMinimalPill}
                    disabled={Boolean(busy)}
                    onPress={() =>
                      void runAction(
                        "complete_consultation",
                        { aid: t.aid },
                        "Consultation completed",
                      )
                    }
                    activeOpacity={0.85}
                  >
                    <CheckCircle2 size={13} color="#FFFFFF" />
                    <Text style={styles.solidMinimalText}>Complete</Text>
                  </TouchableOpacity>
                )}

              {isReorderable && (
                <TouchableOpacity
                  style={styles.etaIconBtn}
                  onPress={() =>
                    setEtaAdjustAid(etaAdjustAid === t.aid ? null : t.aid)
                  }
                  accessibilityLabel="Add Time"
                >
                  <Clock size={13} color={COLORS.primary} />
                  <Text style={styles.etaIconBtnText}>Add Time</Text>
                </TouchableOpacity>
              )}

              {t.status !== "completed" && t.status !== "cancelled" && (
                <TouchableOpacity
                  style={styles.cancelIconBtn}
                  accessibilityLabel="Close token"
                  onPress={() =>
                    Alert.alert(
                      "Close Token?",
                      `Close Token #${padToken(t.token_number)} for ${t.patient_name}?`,
                      [
                        { text: "No", style: "cancel" },
                        {
                          text: "Yes, Close",
                          style: "destructive",
                          onPress: () =>
                            void runAction(
                              "cancel_token",
                              { aid: t.aid },
                              "Token closed",
                            ),
                        },
                      ],
                    )
                  }
                >
                  <XCircle size={13} color="#DC2626" />
                  <Text style={styles.cancelIconBtnText}>Close</Text>
                </TouchableOpacity>
              )}
            </View>

            {etaAdjustAid === t.aid && (
              <View style={styles.etaRow}>
                {[-10, 15, 30].map((mins) => (
                  <TouchableOpacity
                    key={mins}
                    style={styles.etaChip}
                    onPress={() => {
                      setEtaAdjustAid(null);
                      void runAction(
                        "adjust_eta",
                        { aid: t.aid, offset_minutes: mins },
                        `ETA adjusted ${mins > 0 ? `+${mins}` : mins}m`,
                      );
                    }}
                  >
                    <Text style={styles.etaChipText}>
                      {mins > 0 ? `+${mins}m` : `${mins}m`}
                    </Text>
                  </TouchableOpacity>
                ))}
                {t.eta_source === "manual" && (
                  <TouchableOpacity
                    style={styles.etaChip}
                    onPress={() => {
                      setEtaAdjustAid(null);
                      void runAction(
                        "reset_eta",
                        { aid: t.aid },
                        "ETA reset to auto",
                      );
                    }}
                  >
                    <Text style={styles.etaChipText}>Auto</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  embeddedCard: {
    marginBottom: 0,
    borderRadius: 16,
    padding: 14,
    borderColor: "#DCE7F7",
    shadowOpacity: 0,
    elevation: 0,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  headerLeft: { flex: 1, minWidth: 140 },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  title: { fontSize: 16, fontFamily: FONTS.bold, color: "#0F172A" },
  pausedPill: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  pausedPillText: { fontSize: 10, fontFamily: FONTS.bold, color: "#92400E" },
  subtitle: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: "#64748B",
    marginBottom: 12,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  pauseIconBtn: {
    flexDirection: "row",
    height: 34,
    paddingHorizontal: 12,
    gap: 5,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  pauseIconBtnText: {
    color: "#92400E",
    fontSize: 12,
    fontFamily: FONTS.semiBold,
  },
  refreshIconBtn: {
    flexDirection: "row",
    height: 34,
    paddingHorizontal: 12,
    gap: 5,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },
  refreshIconBtnText: {
    color: COLORS.primary,
    fontSize: 12,
    fontFamily: FONTS.semiBold,
  },
  callNextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    minHeight: 44,
    borderRadius: 999,
    marginBottom: 4,
  },
  callNextText: { fontSize: 13, fontFamily: FONTS.semiBold, color: "#FFFFFF" },
  tokenItem: {
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 12,
    marginTop: 12,
  },
  tokenTopRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  patientAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
  },
  patientAvatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  patientAvatarInitials: {
    color: COLORS.primary,
    fontSize: 13,
    fontFamily: FONTS.bold,
  },
  nameBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tokenBadge: {
    backgroundColor: "#EFF6FF",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  tokenBadgeText: {
    color: COLORS.primary,
    fontSize: 11,
    fontFamily: FONTS.bold,
  },
  patientName: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: "#0F172A",
    flexShrink: 1,
  },
  metaText: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: "#64748B",
    marginTop: 1,
  },
  paymentMeta: {
    fontSize: 11,
    fontFamily: FONTS.medium,
    color: "#B45309",
    marginTop: 2,
  },
  reorderGroup: { flexDirection: "row", gap: 6 },
  reorderBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },
  minimalActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  softGreenPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 999,
  },
  softGreenText: { color: "#047857", fontSize: 13, fontFamily: FONTS.semiBold },
  solidMinimalPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#0F172A",
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 999,
  },
  solidMinimalText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: FONTS.semiBold,
  },
  trailingIcons: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  etaIconBtn: {
    flexDirection: "row",
    gap: 5,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },
  etaIconBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontFamily: FONTS.semiBold,
  },
  cancelIconBtn: {
    flexDirection: "row",
    gap: 5,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelIconBtnText: {
    color: "#DC2626",
    fontSize: 13,
    fontFamily: FONTS.semiBold,
  },
  etaRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  etaChip: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  etaChipText: { color: "#334155", fontSize: 12, fontFamily: FONTS.semiBold },
  emptyQueueBox: {
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    marginTop: 10,
    paddingTop: 14,
    paddingBottom: 4,
    alignItems: "center",
  },
  emptyQueueText: {
    fontSize: 13,
    fontFamily: FONTS.medium,
    color: "#64748B",
  },
});
