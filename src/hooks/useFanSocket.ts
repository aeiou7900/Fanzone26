import { useCallback, useEffect, useRef, useState } from 'react';
import { OpponentMode, SportId } from '../data/sports';

export interface OnlinePeerSummary {
  peerId: string;
  displayName: string;
  sportId: SportId;
  teamId: string;
  countryCode: string;
  status: 'idle' | 'searching' | 'in_call';
}

export interface LivePresenceStats {
  onlineCount: number;
  searchingCount: number;
  inCallCount: number;
  activeRooms: number;
  bySport: Record<string, number>;
  onlinePeers?: OnlinePeerSummary[];
}

export interface MatchedPeer {
  peerId: string;
  userId: string;
  displayName: string;
  sportId: SportId;
  teamId: string;
  countryCode: string;
}

export interface ActiveMatchInfo {
  roomId: string;
  initiator: boolean;
  matchType: OpponentMode;
  peer: MatchedPeer;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderPeerId: string;
  senderName: string;
  senderTeamId: string;
  text: string;
  timestamp: number;
}

export interface QueueJoinParams {
  userId: string;
  displayName: string;
  sportId: SportId;
  teamId: string;
  countryCode: string;
  opponentMode: OpponentMode;
  countryFilter: string;
  blockedIds: string[];
}

export interface PeerMediaState {
  videoEnabled: boolean;
  audioEnabled: boolean;
}

export interface SignalHandler {
  onOffer?: (payload: RTCSessionDescriptionInit, roomId: string) => void;
  onAnswer?: (payload: RTCSessionDescriptionInit, roomId: string) => void;
  onIceCandidate?: (payload: RTCIceCandidateInit, roomId: string) => void;
  onMediaState?: (payload: PeerMediaState, roomId: string) => void;
  onPeerLeft?: (reason: string, roomId: string) => void;
}

type BufferedSignal =
  | { type: 'webrtc:offer'; roomId: string; payload: RTCSessionDescriptionInit }
  | { type: 'webrtc:answer'; roomId: string; payload: RTCSessionDescriptionInit }
  | { type: 'webrtc:ice-candidate'; roomId: string; payload: RTCIceCandidateInit }
  | { type: 'call:media_state'; roomId: string; payload: PeerMediaState };

const DEFAULT_STATS: LivePresenceStats = {
  onlineCount: 1,
  searchingCount: 0,
  inCallCount: 0,
  activeRooms: 0,
  bySport: {
    football: 0,
    cricket: 0,
    basketball: 0,
    motorsport: 0,
    american_football: 0,
    baseball: 0,
    kabaddi: 0,
    ice_hockey: 0,
    tennis: 0,
    esports: 0,
  },
};

export function useFanSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const signalHandlersRef = useRef<SignalHandler>({});
  const signalHandlerRoomRef = useRef<string | null>(null);
  const pendingSignalsRef = useRef<BufferedSignal[]>([]);

  const [connected, setConnected] = useState(false);
  const [peerId, setPeerId] = useState<string | null>(null);
  const [stats, setStats] = useState<LivePresenceStats>(DEFAULT_STATS);
  const [queueState, setQueueState] = useState<'idle' | 'searching' | 'matched'>('idle');
  const [queueSize, setQueueSize] = useState(0);
  const [activeMatch, setActiveMatch] = useState<ActiveMatchInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lastDisconnectReason, setLastDisconnectReason] = useState<string | null>(null);

  const sendRaw = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  useEffect(() => {
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!unmounted) setConnected(true);
      };

      ws.onmessage = (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }

        const type = typeof data.type === 'string' ? data.type : '';
        switch (type) {
          case 'session:ready': {
            if (typeof data.peerId === 'string') setPeerId(data.peerId);
            if (data.stats && typeof data.stats === 'object') {
              const s = data.stats as LivePresenceStats;
              setStats({
                onlineCount: s.onlineCount ?? 1,
                searchingCount: s.searchingCount ?? 0,
                inCallCount: s.inCallCount ?? 0,
                activeRooms: s.activeRooms ?? 0,
                bySport: s.bySport ?? DEFAULT_STATS.bySport,
                onlinePeers: Array.isArray(s.onlinePeers) ? s.onlinePeers : [],
              });
            }
            break;
          }

          case 'presence:stats': {
            setStats({
              onlineCount: Number(data.onlineCount) || 0,
              searchingCount: Number(data.searchingCount) || 0,
              inCallCount: Number(data.inCallCount) || 0,
              activeRooms: Number(data.activeRooms) || 0,
              bySport: (data.bySport as Record<string, number>) || DEFAULT_STATS.bySport,
              onlinePeers: Array.isArray(data.onlinePeers)
                ? (data.onlinePeers as OnlinePeerSummary[])
                : [],
            });
            break;
          }

          case 'queue:searching': {
            setQueueState('searching');
            setQueueSize(Number(data.queueSize) || 1);
            setLastDisconnectReason(null);
            break;
          }

          case 'match:found': {
            const matchInfo: ActiveMatchInfo = {
              roomId: String(data.roomId),
              initiator: Boolean(data.initiator),
              matchType: (data.matchType as OpponentMode) || 'random',
              peer: data.peer as MatchedPeer,
            };
            pendingSignalsRef.current = pendingSignalsRef.current.filter(
              (s) => s.roomId === matchInfo.roomId
            );
            setActiveMatch(matchInfo);
            setMessages([]);
            setQueueState('matched');
            setLastDisconnectReason(null);
            break;
          }

          case 'call:peer_left': {
            const reason = String(data.reason || 'ended');
            const roomId = String(data.roomId || '');
            pendingSignalsRef.current = pendingSignalsRef.current.filter(
              (s) => s.roomId !== roomId
            );
            setLastDisconnectReason(reason);
            setActiveMatch(null);
            setQueueState('idle');
            signalHandlersRef.current.onPeerLeft?.(reason, roomId);
            break;
          }

          case 'chat:message': {
            const incomingMsg: ChatMessage = {
              id: String(data.id),
              roomId: String(data.roomId),
              senderPeerId: String(data.senderPeerId),
              senderName: String(data.senderName),
              senderTeamId: String(data.senderTeamId || ''),
              text: String(data.text),
              timestamp: Number(data.timestamp) || Date.now(),
            };
            // Idempotent append guard
            setMessages((prev) => {
              if (prev.some((m) => m.id === incomingMsg.id)) return prev;
              return [...prev, incomingMsg];
            });
            break;
          }

          case 'webrtc:offer': {
            const roomId = String(data.roomId || '');
            const payload = data.payload as RTCSessionDescriptionInit;
            if (signalHandlersRef.current.onOffer && signalHandlerRoomRef.current === roomId) {
              signalHandlersRef.current.onOffer(payload, roomId);
            } else if (roomId) {
              pendingSignalsRef.current.push({ type: 'webrtc:offer', roomId, payload });
            }
            break;
          }

          case 'webrtc:answer': {
            const roomId = String(data.roomId || '');
            const payload = data.payload as RTCSessionDescriptionInit;
            if (signalHandlersRef.current.onAnswer && signalHandlerRoomRef.current === roomId) {
              signalHandlersRef.current.onAnswer(payload, roomId);
            } else if (roomId) {
              pendingSignalsRef.current.push({ type: 'webrtc:answer', roomId, payload });
            }
            break;
          }

          case 'webrtc:ice-candidate': {
            const roomId = String(data.roomId || '');
            const payload = data.payload as RTCIceCandidateInit;
            if (
              signalHandlersRef.current.onIceCandidate &&
              signalHandlerRoomRef.current === roomId
            ) {
              signalHandlersRef.current.onIceCandidate(payload, roomId);
            } else if (roomId) {
              pendingSignalsRef.current.push({ type: 'webrtc:ice-candidate', roomId, payload });
            }
            break;
          }

          case 'call:media_state': {
            const roomId = String(data.roomId || '');
            const payload = data.payload as PeerMediaState;
            if (
              signalHandlersRef.current.onMediaState &&
              signalHandlerRoomRef.current === roomId
            ) {
              signalHandlersRef.current.onMediaState(payload, roomId);
            } else if (roomId) {
              pendingSignalsRef.current.push({ type: 'call:media_state', roomId, payload });
            }
            break;
          }

          default:
            break;
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setConnected(false);
        reconnectTimerRef.current = window.setTimeout(connect, 2000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, []);

  const setSignalHandlers = useCallback((handlers: SignalHandler, roomId?: string | null) => {
    signalHandlersRef.current = handlers;
    signalHandlerRoomRef.current = roomId ?? null;

    if (!roomId || pendingSignalsRef.current.length === 0) return;

    const remaining: BufferedSignal[] = [];
    const toFlush: BufferedSignal[] = [];
    for (const sig of pendingSignalsRef.current) {
      if (sig.roomId === roomId) {
        toFlush.push(sig);
      } else {
        remaining.push(sig);
      }
    }
    pendingSignalsRef.current = remaining;

    for (const sig of toFlush) {
      if (sig.type === 'webrtc:offer') {
        handlers.onOffer?.(sig.payload, sig.roomId);
      } else if (sig.type === 'webrtc:answer') {
        handlers.onAnswer?.(sig.payload, sig.roomId);
      } else if (sig.type === 'webrtc:ice-candidate') {
        handlers.onIceCandidate?.(sig.payload, sig.roomId);
      } else if (sig.type === 'call:media_state') {
        handlers.onMediaState?.(sig.payload, sig.roomId);
      }
    }
  }, []);

  const updatePresence = useCallback(
    (payload: {
      userId: string;
      displayName: string;
      sportId: SportId;
      teamId: string;
      countryCode: string;
    }) => {
      sendRaw({ type: 'presence:update', ...payload });
    },
    [sendRaw]
  );

  const joinQueue = useCallback(
    (params: QueueJoinParams) => {
      pendingSignalsRef.current = [];
      setMessages([]);
      setLastDisconnectReason(null);
      setQueueState('searching');
      sendRaw({ type: 'queue:join', ...params });
    },
    [sendRaw]
  );

  const leaveQueue = useCallback(() => {
    pendingSignalsRef.current = [];
    signalHandlerRoomRef.current = null;
    sendRaw({ type: 'queue:leave' });
    setQueueState('idle');
  }, [sendRaw]);

  const endCall = useCallback(() => {
    pendingSignalsRef.current = [];
    signalHandlerRoomRef.current = null;
    sendRaw({ type: 'call:end' });
    setActiveMatch(null);
    setQueueState('idle');
  }, [sendRaw]);

  const reportAndLeaveCall = useCallback(() => {
    pendingSignalsRef.current = [];
    signalHandlerRoomRef.current = null;
    sendRaw({ type: 'call:report' });
    setActiveMatch(null);
    setQueueState('idle');
  }, [sendRaw]);

  const nextMatch = useCallback(
    (params: QueueJoinParams) => {
      pendingSignalsRef.current = [];
      signalHandlerRoomRef.current = null;
      sendRaw({ type: 'call:next' });
      setActiveMatch(null);
      setMessages([]);
      setQueueState('searching');
      sendRaw({ type: 'queue:join', ...params });
    },
    [sendRaw]
  );

  const sendChatMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      sendRaw({ type: 'chat:message', text: trimmed.slice(0, 400) });
    },
    [sendRaw]
  );

  const sendSignal = useCallback(
    (
      type: 'webrtc:offer' | 'webrtc:answer' | 'webrtc:ice-candidate' | 'call:media_state',
      payload: unknown,
      roomId?: string
    ) => {
      sendRaw(roomId ? { type, roomId, payload } : { type, payload });
    },
    [sendRaw]
  );

  return {
    connected,
    peerId,
    stats,
    queueState,
    queueSize,
    activeMatch,
    messages,
    lastDisconnectReason,
    setSignalHandlers,
    updatePresence,
    joinQueue,
    leaveQueue,
    endCall,
    reportAndLeaveCall,
    nextMatch,
    sendChatMessage,
    sendSignal,
  };
}
