import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Globe,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import {
  getCountryByCode,
  getSportById,
  getTeamById,
  OpponentMode,
  SportId,
} from '../data/sports';
import {
  ActiveMatchInfo,
  ChatMessage,
  LivePresenceStats,
  PeerMediaState,
  SignalHandler,
} from '../hooks/useFanSocket';
import { MatchConfig } from './MatchSetupWizard';
import { TeamCrest } from './TeamCrest';
import { useAuth } from '../context/AuthContext';
import { ReportReason } from '../lib/firestoreService';
import { playMatchChime } from '../lib/soundFx';

const SPORT_ICEBREAKERS: Record<SportId, string[]> = {
  football: [
    'Who is your club’s most underrated player right now?',
    'Predict the scoreline for your next rivalry match!',
    'Pick one all-time club legend to add to this season’s XI.',
  ],
  cricket: [
    'Best death-overs bowler in world cricket right now?',
    'Which stadium has the loudest matchday atmosphere?',
    'One player from your rival team you secretly wish you had?',
  ],
  basketball: [
    'Who takes the last shot with 5 seconds left on the clock?',
    'Which franchise wins the championship this season?',
    'Best playoff series you have ever watched?',
  ],
  motorsport: [
    'Best pure wheel-to-wheel racer on the grid right now?',
    'Favorite circuit on the F1 calendar and why?',
    'Wet-weather masterclass — which Grand Prix comes to mind first?',
  ],
  american_football: [
    'Which quarterback do you trust most in a two-minute drill?',
    'Loudest stadium in the NFL on third down?',
    'Boldest Super Bowl prediction right now?',
  ],
  baseball: [
    'Pitching dominance or walk-off home run — what makes October baseball better?',
    'Best rivalry series in baseball history?',
    'Who wins the World Series this year?',
  ],
  kabaddi: [
    'Most clutch do-or-die raid you have ever seen in PKL?',
    'Best corner defender in Kabaddi right now?',
    'Super 10 prediction for your team’s lead raider?',
  ],
  ice_hockey: [
    'Game 7 overtime — who scores the winner for your squad?',
    'Best goalie performance in Stanley Cup history?',
    'Toughest barn to play an away game in?',
  ],
  tennis: [
    'Greatest five-set Grand Slam final of all time?',
    'Best surface battle: Wimbledon grass or Roland Garros clay?',
    'Who lifts the next Grand Slam trophy?',
  ],
  esports: [
    'Biggest draft diff or upset in tournament history?',
    'Who is the most clutch player on your roster right now?',
    'Which region wins the next international major?',
  ],
};

const QUICK_REACTIONS = [
  '🔥 Hot Take!',
  '👏 Fair point',
  '🏆 Check the trophies',
  '⏱️ Crunch time!',
];

const VIDEO_TONES = [
  '',
  'contrast-110 saturate-115',
  'brightness-105 contrast-105 saturate-125',
];

const DEFAULT_ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
        'stun:stun3.l.google.com:19302',
        'stun:stun4.l.google.com:19302',
        'stun:stun.cloudflare.com:3478',
      ],
    },
  ],
  iceCandidatePoolSize: 4,
};

function awaitWithTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, timeoutMs);
    promise
      .then((val) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
}

interface VideoCallRoomProps {
  mode: 'searching' | 'matched';
  config: MatchConfig;
  peerId: string | null;
  liveStats: LivePresenceStats;
  queueSize: number;
  activeMatch: ActiveMatchInfo | null;
  messages: ChatMessage[];
  lastDisconnectReason: string | null;
  setSignalHandlers: (handlers: SignalHandler, roomId?: string | null) => void;
  sendSignal: (
    type: 'webrtc:offer' | 'webrtc:answer' | 'webrtc:ice-candidate' | 'call:media_state',
    payload: unknown,
    roomId?: string
  ) => void;
  onSendChat: (text: string) => void;
  onNextOpponent: () => void;
  onEndCall: () => void;
  onCancelSearch: () => void;
  onRelaxFilter: (patch: Partial<MatchConfig>) => void;
  onReportAndBlock: (input: {
    targetId: string;
    name: string;
    teamId: string;
    roomId: string;
    reason: ReportReason;
    details: string;
    alsoBlock: boolean;
  }) => Promise<void>;
  onRecordSessionEnd: (
    match: ActiveMatchInfo,
    durationSeconds: number,
    messagesCount: number,
    outcome: 'completed' | 'skipped' | 'reported'
  ) => void;
}

const REPORT_REASONS: Array<{ id: ReportReason; label: string }> = [
  { id: 'harassment', label: 'Harassment or abusive language' },
  { id: 'inappropriate_video', label: 'Inappropriate video content' },
  { id: 'hate_speech', label: 'Hate speech or slurs' },
  { id: 'spam', label: 'Spam or commercial promotion' },
  { id: 'other', label: 'Other safety concern' },
];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VideoCallRoom({
  mode,
  config,
  peerId,
  liveStats,
  queueSize,
  activeMatch,
  messages,
  lastDisconnectReason,
  setSignalHandlers,
  sendSignal,
  onSendChat,
  onNextOpponent,
  onEndCall,
  onCancelSearch,
  onRelaxFilter,
  onReportAndBlock,
  onRecordSessionEnd,
}: VideoCallRoomProps) {
  const { activeDisplayName } = useAuth();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const mediaPromiseRef = useRef<Promise<MediaStream | null>>(Promise.resolve(null));
  const iceConfigRef = useRef<RTCConfiguration>(DEFAULT_ICE_CONFIG);
  const iceConfigPromiseRef = useRef<Promise<RTCConfiguration>>(Promise.resolve(DEFAULT_ICE_CONFIG));
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const activeRoomRef = useRef<string | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const makingOfferRef = useRef(false);
  const suppressNegotiationRef = useRef(false);
  const suppressNegotiationUntilRef = useRef(0);
  const iceRestartAttemptedRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const callStartedAtRef = useRef<number | null>(null);
  const recordedRoomRef = useRef<string | null>(null);

  const [cameraOn, setCameraOn] = useState(config.startWithVideo);
  const [micOn, setMicOn] = useState(config.startWithAudio);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [retryingMedia, setRetryingMedia] = useState(false);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [peerMediaState, setPeerMediaState] = useState<PeerMediaState>({
    videoEnabled: true,
    audioEnabled: true,
  });
  const [connectionStatus, setConnectionStatus] = useState<string>('Connecting peer...');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [chatInput, setChatInput] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [seenCount, setSeenCount] = useState(0);
  const [localExpanded, setLocalExpanded] = useState(false);
  const [toneIdx, setToneIdx] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>('harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [submittingReport, setSubmittingReport] = useState(false);

  // Refs synced on render so PeerConnection lifecycle effect does not restart on chat or callback changes
  const cameraOnRef = useRef(cameraOn);
  const micOnRef = useRef(micOn);
  const messagesCountRef = useRef(messages.length);
  const sendSignalRef = useRef(sendSignal);
  const setSignalHandlersRef = useRef(setSignalHandlers);
  const onRecordSessionEndRef = useRef(onRecordSessionEnd);
  cameraOnRef.current = cameraOn;
  micOnRef.current = micOn;
  messagesCountRef.current = messages.length;
  sendSignalRef.current = sendSignal;
  setSignalHandlersRef.current = setSignalHandlers;
  onRecordSessionEndRef.current = onRecordSessionEnd;

  const myTeam = getTeamById(config.teamId);
  const myCountry = getCountryByCode(config.myCountryCode);
  const peerTeam = activeMatch ? getTeamById(activeMatch.peer.teamId) : undefined;
  const peerCountry = activeMatch ? getCountryByCode(activeMatch.peer.countryCode) : undefined;

  const unreadCount = chatOpen ? 0 : Math.max(0, messages.length - seenCount);

  useEffect(() => {
    if (chatOpen) {
      setSeenCount(messages.length);
    }
  }, [chatOpen, messages.length]);

  // Fetch STUN/TURN ICE config once on mount
  useEffect(() => {
    const loadIce = async (): Promise<RTCConfiguration> => {
      try {
        const res = await fetch('/api/ice-config', { signal: AbortSignal.timeout(1500) });
        if (!res.ok) return DEFAULT_ICE_CONFIG;
        const data = (await res.json()) as { iceServers?: RTCIceServer[] };
        if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
          const cfg: RTCConfiguration = {
            iceServers: data.iceServers,
            iceCandidatePoolSize: 4,
          };
          iceConfigRef.current = cfg;
          return cfg;
        }
      } catch {
        // Use default STUN configuration
      }
      return DEFAULT_ICE_CONFIG;
    };
    iceConfigPromiseRef.current = loadIce();
  }, []);

  const attachLocalTracksToPc = useCallback(
    async (pc: RTCPeerConnection | null, stream: MediaStream | null, ensureRecvTransceivers = false) => {
      if (!pc || pc.signalingState === 'closed') return;

      const transceivers = pc.getTransceivers();
      const videoTrack = stream?.getVideoTracks()[0] || null;
      const audioTrack = stream?.getAudioTracks()[0] || null;

      if (stream && videoTrack) {
        videoTrack.enabled = cameraOnRef.current;
        const existingSender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (existingSender) {
          if (existingSender.track !== videoTrack) {
            await existingSender.replaceTrack(videoTrack);
          }
        } else {
          const matchingTransceiver = transceivers.find(
            (t) =>
              t.receiver.track?.kind === 'video' &&
              (!t.sender.track || t.sender.track.readyState === 'ended')
          );
          if (matchingTransceiver) {
            await matchingTransceiver.sender.replaceTrack(videoTrack);
            if (matchingTransceiver.direction === 'recvonly') {
              matchingTransceiver.direction = 'sendrecv';
            }
          } else {
            pc.addTrack(videoTrack, stream);
          }
        }
      } else if (ensureRecvTransceivers) {
        const hasVideoLine = transceivers.some(
          (t) => t.sender.track?.kind === 'video' || t.receiver.track?.kind === 'video'
        );
        if (!hasVideoLine) {
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
      }

      if (stream && audioTrack) {
        audioTrack.enabled = micOnRef.current;
        const existingSender = pc.getSenders().find((s) => s.track?.kind === 'audio');
        if (existingSender) {
          if (existingSender.track !== audioTrack) {
            await existingSender.replaceTrack(audioTrack);
          }
        } else {
          const matchingTransceiver = transceivers.find(
            (t) =>
              t.receiver.track?.kind === 'audio' &&
              (!t.sender.track || t.sender.track.readyState === 'ended')
          );
          if (matchingTransceiver) {
            await matchingTransceiver.sender.replaceTrack(audioTrack);
            if (matchingTransceiver.direction === 'recvonly') {
              matchingTransceiver.direction = 'sendrecv';
            }
          } else {
            pc.addTrack(audioTrack, stream);
          }
        }
      } else if (ensureRecvTransceivers) {
        const hasAudioLine = transceivers.some(
          (t) => t.sender.track?.kind === 'audio' || t.receiver.track?.kind === 'audio'
        );
        if (!hasAudioLine) {
          pc.addTransceiver('audio', { direction: 'recvonly' });
        }
      }
    },
    []
  );

  const acquireLocalMedia = useCallback(async (): Promise<MediaStream | null> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Camera and microphone access are not supported in this browser.');
      return null;
    }

    const requestWithFallback = async (): Promise<MediaStream> => {
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: true,
        });
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          throw err;
        }
        // Retry without HD constraints, then fall back to separate audio/video devices
        try {
          return await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } catch {
          const combined = new MediaStream();
          const [vidRes, audRes] = await Promise.allSettled([
            navigator.mediaDevices.getUserMedia({ video: true, audio: false }),
            navigator.mediaDevices.getUserMedia({ video: false, audio: true }),
          ]);
          if (vidRes.status === 'fulfilled') {
            vidRes.value.getTracks().forEach((t) => combined.addTrack(t));
          }
          if (audRes.status === 'fulfilled') {
            audRes.value.getTracks().forEach((t) => combined.addTrack(t));
          }
          if (combined.getTracks().length > 0) {
            return combined;
          }
          throw err;
        }
      }
    };

    const retryDelays = [0, 220, 550];
    let lastError: unknown = null;

    for (let attempt = 0; attempt < retryDelays.length; attempt++) {
      if (retryDelays[attempt] > 0) {
        await new Promise((r) => window.setTimeout(r, retryDelays[attempt]));
      }
      try {
        const stream = await requestWithFallback();
        stream.getVideoTracks().forEach((t) => {
          t.enabled = cameraOnRef.current;
        });
        stream.getAudioTracks().forEach((t) => {
          t.enabled = micOnRef.current;
        });
        localStreamRef.current?.getTracks().forEach((t) => t.stop());
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          void localVideoRef.current.play().catch(() => undefined);
        }
        setMediaError(null);
        await attachLocalTracksToPc(pcRef.current, stream, false);
        return stream;
      } catch (err) {
        lastError = err;
        const name = err instanceof DOMException ? err.name : '';
        // Retry only on transient hardware lock (e.g. lobby preview releasing)
        if (name !== 'NotReadableError' && name !== 'AbortError') {
          break;
        }
      }
    }

    const msg =
      lastError instanceof DOMException && lastError.name === 'NotAllowedError'
        ? 'Camera or microphone permission was denied. Allow access in your browser and click Retry.'
        : 'Camera or microphone is busy or unavailable. You can still use text chat or click Retry.';
    setMediaError(msg);
    return null;
  }, [attachLocalTracksToPc]);

  const handleRetryMedia = useCallback(async () => {
    setRetryingMedia(true);
    const p = acquireLocalMedia();
    mediaPromiseRef.current = p;
    await p;
    setRetryingMedia(false);
  }, [acquireLocalMedia]);

  // Acquire local webcam & microphone once on mount
  useEffect(() => {
    let active = true;
    const p = acquireLocalMedia().then((stream) => {
      if (!active && stream) {
        stream.getTracks().forEach((t) => t.stop());
        return null;
      }
      return stream;
    });
    mediaPromiseRef.current = p;

    return () => {
      active = false;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    };
  }, [acquireLocalMedia]);

  // Attach local & remote streams whenever video elements mount or layout toggles
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      void localVideoRef.current.play().catch(() => undefined);
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      remoteVideoRef.current.muted = false;
      remoteVideoRef.current.volume = 1;
      void remoteVideoRef.current.play().catch(() => undefined);
    }
  }, [mode, activeMatch?.roomId, localExpanded, hasRemoteStream]);

  const cleanupPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.ontrack = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.onnegotiationneeded = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    activeRoomRef.current = null;
    pendingIceRef.current = [];
    makingOfferRef.current = false;
    suppressNegotiationRef.current = false;
    suppressNegotiationUntilRef.current = 0;
    iceRestartAttemptedRef.current = false;
    remoteStreamRef.current = null;
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    setHasRemoteStream(false);
    setHasRemoteVideo(false);
    setAutoplayBlocked(false);
    setPeerMediaState({ videoEnabled: true, audioEnabled: true });
  }, []);

  // Manage WebRTC PeerConnection lifecycle when matched
  useEffect(() => {
    if (mode !== 'matched' || !activeMatch) {
      cleanupPeerConnection();
      setSignalHandlersRef.current({}, null);
      callStartedAtRef.current = null;
      setElapsedSeconds(0);
      setChatOpen(false);
      setSeenCount(0);
      setLocalExpanded(false);
      return;
    }

    let cancelled = false;
    const matchSnapshot = activeMatch;
    const roomId = matchSnapshot.roomId;
    const polite = !matchSnapshot.initiator;

    activeRoomRef.current = roomId;
    callStartedAtRef.current = Date.now();
    recordedRoomRef.current = null;
    iceRestartAttemptedRef.current = false;
    setElapsedSeconds(0);
    setConnectionStatus('Establishing live video...');
    setPeerMediaState({ videoEnabled: true, audioEnabled: true });
    playMatchChime(true);

    const timer = window.setInterval(() => {
      if (callStartedAtRef.current) {
        setElapsedSeconds(Math.floor((Date.now() - callStartedAtRef.current) / 1000));
      }
    }, 1000);

    const setupPeerConnection = async () => {
      const iceCfg = await awaitWithTimeout(iceConfigPromiseRef.current, 800, iceConfigRef.current);
      if (cancelled) return;

      const pc = new RTCPeerConnection(iceCfg);
      const remoteStream = new MediaStream();
      pcRef.current = pc;
      remoteStreamRef.current = remoteStream;

      const tryPlayRemote = () => {
        const videoEl = remoteVideoRef.current;
        if (!videoEl) return;
        if (videoEl.srcObject !== remoteStream) {
          videoEl.srcObject = remoteStream;
        }
        videoEl.muted = false;
        videoEl.volume = 1;
        void videoEl.play().then(
          () => {
            if (!cancelled) setAutoplayBlocked(false);
          },
          (err: unknown) => {
            if (cancelled) return;
            const name = err instanceof DOMException ? err.name : '';
            if (name === 'NotAllowedError') {
              setAutoplayBlocked(true);
            }
          }
        );
      };

      pc.ontrack = (event) => {
        if (cancelled || pcRef.current !== pc) return;
        const incomingTracks =
          event.streams.length > 0 ? event.streams[0].getTracks() : [event.track];
        for (const track of incomingTracks) {
          if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
            remoteStream.addTrack(track);
          }
          if (track.kind === 'video') {
            setHasRemoteVideo(true);
          }
          track.onunmute = () => {
            if (!cancelled) {
              if (track.kind === 'video') setHasRemoteVideo(true);
              tryPlayRemote();
            }
          };
        }
        setHasRemoteStream(true);
        tryPlayRemote();
      };

      pc.onicecandidate = (event) => {
        if (cancelled || pcRef.current !== pc) return;
        if (event.candidate) {
          sendSignalRef.current('webrtc:ice-candidate', event.candidate.toJSON(), roomId);
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (cancelled || pcRef.current !== pc) return;
        const iceState = pc.iceConnectionState;
        if (iceState === 'connected' || iceState === 'completed') {
          setConnectionStatus('Live video connected');
        } else if (iceState === 'checking') {
          setConnectionStatus('Connecting peer media...');
        } else if (iceState === 'disconnected') {
          setConnectionStatus('Reconnecting peer media...');
        } else if (iceState === 'failed') {
          if (!iceRestartAttemptedRef.current && matchSnapshot.initiator) {
            iceRestartAttemptedRef.current = true;
            setConnectionStatus('Retrying media route (ICE restart)...');
            void (async () => {
              try {
                makingOfferRef.current = true;
                const restartOffer = await pc.createOffer({ iceRestart: true });
                if (cancelled || pcRef.current !== pc) return;
                await pc.setLocalDescription(restartOffer);
                sendSignalRef.current(
                  'webrtc:offer',
                  { type: restartOffer.type, sdp: restartOffer.sdp },
                  roomId
                );
              } catch {
                // ignore
              } finally {
                makingOfferRef.current = false;
              }
            })();
          } else {
            setConnectionStatus(
              'Peer media blocked by strict firewall/NAT. Try Wi-Fi or Next Video Chat.'
            );
          }
        }
      };

      pc.onconnectionstatechange = () => {
        if (cancelled || pcRef.current !== pc) return;
        const state = pc.connectionState;
        if (state === 'connected') {
          setConnectionStatus('Live video connected');
        } else if (state === 'connecting') {
          setConnectionStatus('Connecting peer...');
        }
      };

      pc.onnegotiationneeded = async () => {
        if (
          cancelled ||
          pcRef.current !== pc ||
          suppressNegotiationRef.current ||
          Date.now() < suppressNegotiationUntilRef.current ||
          makingOfferRef.current ||
          pc.signalingState !== 'stable'
        ) {
          return;
        }
        try {
          makingOfferRef.current = true;
          const offer = await pc.createOffer();
          if (cancelled || pcRef.current !== pc || pc.signalingState !== 'stable') return;
          await pc.setLocalDescription(offer);
          sendSignalRef.current(
            'webrtc:offer',
            { type: offer.type, sdp: offer.sdp },
            roomId
          );
        } catch (err) {
          console.error('WebRTC renegotiation failed:', err);
        } finally {
          makingOfferRef.current = false;
        }
      };

      const flushPendingIce = async () => {
        while (pendingIceRef.current.length > 0 && pc.remoteDescription && !cancelled) {
          const cand = pendingIceRef.current.shift();
          if (cand) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {
              // Ignore stale ICE candidate
            }
          }
        }
      };

      // Register signal handlers with roomId so buffered early offers/ICE replay in order
      setSignalHandlersRef.current(
        {
          onOffer: async (offer, incomingRoomId) => {
            if (cancelled || incomingRoomId !== roomId || pcRef.current !== pc) return;
            try {
              if (!pc.remoteDescription) {
                await awaitWithTimeout(mediaPromiseRef.current, 2500, localStreamRef.current);
                if (cancelled || pcRef.current !== pc) return;
              }

              const offerCollision = makingOfferRef.current || pc.signalingState !== 'stable';
              if (!polite && offerCollision) {
                return;
              }

              suppressNegotiationRef.current = true;
              try {
                await pc.setRemoteDescription(new RTCSessionDescription(offer));
                await attachLocalTracksToPc(pc, localStreamRef.current, false);
                await flushPendingIce();
                const answer = await pc.createAnswer();
                if (cancelled || pcRef.current !== pc) return;
                await pc.setLocalDescription(answer);
                sendSignalRef.current(
                  'webrtc:answer',
                  { type: answer.type, sdp: answer.sdp },
                  roomId
                );
              } finally {
                suppressNegotiationUntilRef.current = Date.now() + 150;
                suppressNegotiationRef.current = false;
              }
            } catch (err) {
              console.error('WebRTC offer handling failed:', err);
            }
          },
          onAnswer: async (answer, incomingRoomId) => {
            if (cancelled || incomingRoomId !== roomId || pcRef.current !== pc) return;
            try {
              if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(answer));
                await flushPendingIce();
              }
            } catch (err) {
              console.error('WebRTC answer handling failed:', err);
            }
          },
          onIceCandidate: async (candidate, incomingRoomId) => {
            if (cancelled || incomingRoomId !== roomId || pcRef.current !== pc) return;
            if (pc.remoteDescription) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
              } catch {
                // Ignore stale ICE errors
              }
            } else {
              pendingIceRef.current.push(candidate);
            }
          },
          onMediaState: (state, incomingRoomId) => {
            if (cancelled || incomingRoomId !== roomId) return;
            setPeerMediaState({
              videoEnabled: Boolean(state?.videoEnabled),
              audioEnabled: Boolean(state?.audioEnabled),
            });
          },
          onPeerLeft: () => {
            if (
              recordedRoomRef.current !== matchSnapshot.roomId &&
              callStartedAtRef.current
            ) {
              recordedRoomRef.current = matchSnapshot.roomId;
              const secs = Math.max(1, Math.round((Date.now() - callStartedAtRef.current) / 1000));
              onRecordSessionEndRef.current(
                matchSnapshot,
                secs,
                messagesCountRef.current,
                'completed'
              );
            }
            cleanupPeerConnection();
          },
        },
        roomId
      );

      // Share current cam/mic mute status immediately
      sendSignalRef.current(
        'call:media_state',
        { videoEnabled: cameraOnRef.current, audioEnabled: micOnRef.current },
        roomId
      );

      if (matchSnapshot.initiator) {
        suppressNegotiationRef.current = true;
        try {
          await awaitWithTimeout(mediaPromiseRef.current, 2500, localStreamRef.current);
          if (cancelled || pcRef.current !== pc) return;

          await attachLocalTracksToPc(pc, localStreamRef.current, true);
          makingOfferRef.current = true;
          const offer = await pc.createOffer();
          if (cancelled || pcRef.current !== pc) return;
          await pc.setLocalDescription(offer);
          sendSignalRef.current(
            'webrtc:offer',
            { type: offer.type, sdp: offer.sdp },
            roomId
          );
        } catch (err) {
          console.error('WebRTC initial offer failed:', err);
        } finally {
          makingOfferRef.current = false;
          suppressNegotiationUntilRef.current = Date.now() + 150;
          suppressNegotiationRef.current = false;
        }
      }
    };

    void setupPeerConnection();

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      cleanupPeerConnection();
      setSignalHandlersRef.current({}, null);
    };
  }, [mode, activeMatch?.roomId, attachLocalTracksToPc, cleanupPeerConnection]);

  // Auto-scroll chat feed when drawer open
  useEffect(() => {
    if (chatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, chatOpen]);

  const toggleCamera = () => {
    const next = !cameraOn;
    setCameraOn(next);
    cameraOnRef.current = next;
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    if (activeRoomRef.current) {
      sendSignalRef.current(
        'call:media_state',
        { videoEnabled: next, audioEnabled: micOnRef.current },
        activeRoomRef.current
      );
    }
  };

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    micOnRef.current = next;
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    if (activeRoomRef.current) {
      sendSignalRef.current(
        'call:media_state',
        { videoEnabled: cameraOnRef.current, audioEnabled: next },
        activeRoomRef.current
      );
    }
  };

  const handleManualEnablePlayback = () => {
    const videoEl = remoteVideoRef.current;
    if (!videoEl) return;
    videoEl.muted = false;
    videoEl.volume = 1;
    void videoEl.play().then(
      () => setAutoplayBlocked(false),
      () => setAutoplayBlocked(true)
    );
  };

  const commitCurrentSession = useCallback(
    (outcome: 'completed' | 'skipped' | 'reported') => {
      if (
        activeMatch &&
        recordedRoomRef.current !== activeMatch.roomId &&
        callStartedAtRef.current
      ) {
        recordedRoomRef.current = activeMatch.roomId;
        const secs = Math.max(1, Math.round((Date.now() - callStartedAtRef.current) / 1000));
        onRecordSessionEnd(activeMatch, secs, messages.length, outcome);
      }
    },
    [activeMatch, messages.length, onRecordSessionEnd]
  );

  const handleNext = useCallback(() => {
    commitCurrentSession('skipped');
    cleanupPeerConnection();
    onNextOpponent();
  }, [commitCurrentSession, cleanupPeerConnection, onNextOpponent]);

  const handleEnd = useCallback(() => {
    if (mode === 'searching') {
      cleanupPeerConnection();
      onCancelSearch();
      return;
    }
    commitCurrentSession('completed');
    cleanupPeerConnection();
    onEndCall();
  }, [mode, commitCurrentSession, cleanupPeerConnection, onCancelSearch, onEndCall]);

  // Keyboard shortcuts matching the video chat bottom bar: ESC ends chat, ArrowRight skips to next fan
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (reportOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setReportOpen(false);
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        e.preventDefault();
        handleEnd();
        return;
      }

      if (e.key === 'ArrowRight' && mode === 'matched' && !isTyping) {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportOpen, mode, handleEnd, handleNext]);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatch) return;
    setSubmittingReport(true);
    try {
      commitCurrentSession('reported');
      await onReportAndBlock({
        targetId: activeMatch.peer.userId || activeMatch.peer.peerId,
        name: activeMatch.peer.displayName,
        teamId: activeMatch.peer.teamId,
        roomId: activeMatch.roomId,
        reason: reportReason,
        details: reportDetails,
        alsoBlock,
      });
      setReportOpen(false);
      setReportDetails('');
      cleanupPeerConnection();
    } finally {
      setSubmittingReport(false);
    }
  };

  const matchTypeLabel = (t: OpponentMode) => {
    if (t === 'rival') return 'Direct Rivalry';
    if (t === 'other') return 'Opposing Club';
    return 'Random Fan Match';
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-3 pb-4 min-h-[calc(100vh-68px)] flex flex-col justify-between gap-3.5">
      {/* MAIN SIDE-BY-SIDE DUAL VIDEO STAGE */}
      <div className="relative flex-1 grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
        {/* LEFT VIDEO PANEL: Your Camera */}
        <div
          className={`relative rounded-2xl overflow-hidden bg-[#121216] border border-[#262730] min-h-[320px] lg:min-h-[500px] flex items-center justify-center ${
            localExpanded ? 'lg:col-span-2' : ''
          }`}
        >
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover scale-x-[-1] transition-opacity duration-300 ${
              VIDEO_TONES[toneIdx]
            } ${cameraOn && !mediaError ? 'opacity-100' : 'opacity-0'}`}
          />

          {(!cameraOn || mediaError) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-3 bg-[radial-gradient(circle_at_50%_40%,rgba(239,35,42,0.12),#121216_72%)]">
              <TeamCrest team={myTeam} size="lg" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">
                  {mediaError ? 'Camera unavailable' : 'Camera paused'}
                </p>
                <p className="text-xs text-[#A1A1AA] max-w-xs">
                  {mediaError || 'Tap the camera button below to turn your video back on.'}
                </p>
              </div>
              {mediaError && (
                <button
                  type="button"
                  onClick={() => void handleRetryMedia()}
                  disabled={retryingMedia}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EF232A] hover:bg-[#DC2626] text-xs font-semibold text-white disabled:opacity-60 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retryingMedia ? 'animate-spin' : ''}`} />
                  {retryingMedia ? 'Connecting camera...' : 'Retry Camera & Mic'}
                </button>
              )}
            </div>
          )}

          {/* Top-Left Floating Circular Controls (Expand + Tone/Effects) */}
          <div className="absolute top-4 left-4 z-20 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setLocalExpanded((prev) => !prev)}
              aria-label={localExpanded ? 'Restore split view' : 'Expand my video'}
              title={localExpanded ? 'Restore split view' : 'Expand my video'}
              className="w-10 h-10 rounded-full bg-[#09090B]/70 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-[#181920] transition-colors"
            >
              {localExpanded ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setToneIdx((prev) => (prev + 1) % VIDEO_TONES.length)}
              aria-label="Toggle camera lighting tone"
              title="Toggle camera lighting tone"
              className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors ${
                toneIdx > 0
                  ? 'bg-[#231215]/90 border-[#EF232A]/70 text-[#FF6B70]'
                  : 'bg-[#09090B]/70 border-white/15 text-white hover:bg-[#181920]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>
          </div>

          {/* Bottom-Left Self Identity Pill */}
          <div className="absolute bottom-4 left-4 z-20 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#09090B]/75 backdrop-blur-md border border-white/15">
            <TeamCrest team={myTeam} size="xs" />
            <span className="text-xs font-semibold text-white truncate max-w-[160px]">
              You · {activeDisplayName}
            </span>
            <span className="text-xs">{myCountry.flag}</span>
          </div>
        </div>

        {/* RIGHT VIDEO PANEL: Remote Opponent (or Live Queue Search Stage) */}
        {!localExpanded && (
          <div className="relative rounded-2xl overflow-hidden bg-[#121216] border border-[#262730] min-h-[320px] lg:min-h-[500px] flex items-center justify-center">
            {mode === 'searching' ? (
              /* SEARCHING QUEUE PANEL */
              <div className="relative w-full h-full flex flex-col items-center justify-between p-6 text-center bg-[radial-gradient(circle_at_50%_45%,rgba(239,35,42,0.14),#0E0E12_74%)]">
                <div className="w-full flex items-center justify-between text-xs text-[#A1A1AA]">
                  <span className="inline-flex items-center gap-2 font-mono-num">
                    <span className="w-2 h-2 rounded-full bg-[#EF232A] animate-pulse" />
                    {getSportById(config.sportId)?.name} · {getCountryByCode(config.countryFilter).name}
                  </span>
                  <span className="font-mono-num">
                    {liveStats.onlineCount} online · {queueSize} queued
                  </span>
                </div>

                <div className="my-auto py-8 max-w-sm space-y-5">
                  {lastDisconnectReason && (
                    <div className="px-3.5 py-2 rounded-xl bg-[#181920] border border-[#262730] text-xs text-[#D4D4D8]">
                      Previous fan left ({lastDisconnectReason}). Matching next opponent...
                    </div>
                  )}

                  <div className="relative mx-auto w-20 h-20 rounded-2xl bg-[#231215] border border-[#EF232A]/45 flex items-center justify-center">
                    <Users className="w-9 h-9 text-[#EF232A] animate-pulse" />
                  </div>

                  <div className="space-y-1.5">
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                      Finding a fan to debate...
                    </h1>
                    <p className="text-xs sm:text-sm text-[#A1A1AA]">
                      {myTeam?.name} · {matchTypeLabel(config.opponentMode)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {config.opponentMode !== 'random' && (
                      <button
                        type="button"
                        onClick={() => onRelaxFilter({ opponentMode: 'random' })}
                        className="px-3.5 py-2 rounded-full bg-[#181920] border border-[#262730] text-xs font-medium text-white hover:border-[#EF232A] transition-colors"
                      >
                        Match Any Random Fan
                      </button>
                    )}
                    {config.countryFilter !== 'WORLDWIDE' && (
                      <button
                        type="button"
                        onClick={() => onRelaxFilter({ countryFilter: 'WORLDWIDE' })}
                        className="px-3.5 py-2 rounded-full bg-[#181920] border border-[#262730] text-xs font-medium text-white hover:border-[#EF232A] transition-colors inline-flex items-center gap-1.5"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        Switch to Worldwide
                      </button>
                    )}
                  </div>
                </div>

                <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#1F2028]">
                  <p className="text-[11px] text-[#A1A1AA] text-left">
                    Open a second window or share your arena link to test live 1-to-1 video.
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#181920] border border-[#262730] text-xs font-medium text-white hover:border-[#353744] transition-colors shrink-0"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                        Link Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Arena Link
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              /* ACTIVE 1-TO-1 REMOTE PEER STAGE */
              <>
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className={`w-full h-full object-cover ${
                    hasRemoteStream && hasRemoteVideo && peerMediaState.videoEnabled
                      ? 'opacity-100'
                      : 'opacity-0'
                  }`}
                />

                {(!hasRemoteStream || !hasRemoteVideo || !peerMediaState.videoEnabled) && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-2.5 bg-[radial-gradient(circle_at_50%_40%,rgba(239,35,42,0.1),#0E0E12_72%)]">
                    <TeamCrest team={peerTeam} size="lg" />
                    <p className="text-base font-semibold text-white">
                      {activeMatch?.peer.displayName}
                    </p>
                    <p className="text-xs text-[#A1A1AA]">
                      {hasRemoteStream && !peerMediaState.videoEnabled
                        ? 'Opponent paused their camera'
                        : connectionStatus}
                    </p>
                  </div>
                )}

                {(hasRemoteStream && (autoplayBlocked || !peerMediaState.audioEnabled)) && (
                  <div className="absolute top-4 left-4 z-20 flex flex-col items-start gap-2">
                    {autoplayBlocked && (
                      <button
                        type="button"
                        onClick={handleManualEnablePlayback}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#EF232A] hover:bg-[#DC2626] text-xs font-semibold text-white shadow-lg transition-colors"
                      >
                        <Volume2 className="w-4 h-4" />
                        Tap to Enable Audio &amp; Video
                      </button>
                    )}

                    {!peerMediaState.audioEnabled && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#09090B]/80 border border-white/15 text-[11px] font-medium text-[#D4D4D8]">
                        <MicOff className="w-3.5 h-3.5 text-[#EF232A]" />
                        Muted
                      </div>
                    )}
                  </div>
                )}

                {/* Subtle Bottom Scrim for Overlay Chips */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

                {/* Top-Right Shield / Report Button (matching Screenshot 1) */}
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  aria-label="Report or block fan"
                  title="Report or block fan"
                  className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-white text-[#09090B] hover:bg-[#EF232A] hover:text-white flex items-center justify-center shadow-lg transition-colors"
                >
                  <ShieldAlert className="w-5 h-5" />
                </button>

                {/* Bottom-Left FanZone26 Match Watermark & Room Code */}
                <div className="absolute bottom-4 left-4 z-20 flex items-center gap-2.5 pointer-events-none">
                  <div className="w-6 h-6 rounded-md bg-white p-0.5 overflow-hidden shrink-0">
                    <img
                      src="/assets/aistudio/back_fif_icon_6b515461.png"
                      alt=""
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="font-display text-lg font-extrabold tracking-tight text-white">
                    FanZone26
                  </span>
                  <span className="hidden sm:inline font-mono-num text-[11px] text-[#A1A1AA]">
                    {activeMatch?.roomId}
                  </span>
                </div>

                {/* Bottom-Right Opponent Pill + Floating Chat Toggle (matching Screenshot 1) */}
                <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2">
                  <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#09090B]/85 backdrop-blur-md border border-white/15">
                    <TeamCrest team={peerTeam} size="xs" />
                    <div className="text-left leading-tight">
                      <p className="text-xs font-bold text-white uppercase tracking-wide truncate max-w-[140px]">
                        {activeMatch?.peer.displayName}
                      </p>
                      <p className="text-[10px] text-[#D4D4D8] truncate max-w-[150px]">
                        {peerCountry?.flag} {peerCountry?.code} · {peerTeam?.shortName}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setChatOpen((prev) => !prev)}
                    aria-label={chatOpen ? 'Close match chat' : 'Open match chat'}
                    title={chatOpen ? 'Close match chat' : 'Open match chat'}
                    className={`relative w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors ${
                      chatOpen
                        ? 'bg-[#EF232A] border-[#EF232A] text-white'
                        : 'bg-[#09090B]/85 border-white/15 text-white hover:bg-[#181920]'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF232A] text-[10px] font-bold text-white flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                </div>

                {/* SLEEK FLOATING MATCH CHAT DRAWER (opened on chat button click) */}
                {chatOpen && (
                  <aside className="absolute bottom-16 right-4 z-30 w-[calc(100%-2rem)] sm:w-88 h-[360px] rounded-2xl bg-[#121216]/95 backdrop-blur-xl border border-[#262730] shadow-2xl flex flex-col overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#1F2028] flex items-center justify-between">
                      <div>
                        <h2 className="font-display text-base font-bold text-white">
                          Live Match Chat
                        </h2>
                        <p className="text-[11px] text-[#A1A1AA]">
                          {activeMatch ? matchTypeLabel(activeMatch.matchType) : 'Live Call'} ·{' '}
                          {messages.length} msgs
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setChatOpen(false)}
                        aria-label="Close chat panel"
                        className="w-7 h-7 rounded-full bg-[#181920] border border-[#262730] inline-flex items-center justify-center text-[#A1A1AA] hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                      {messages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center px-3 space-y-1.5">
                          <MessageSquare className="w-4 h-4 text-[#71717A]" />
                          <p className="text-xs text-[#A1A1AA]">
                            Say hello to {activeMatch?.peer.displayName} or drop a debate prompt
                            below.
                          </p>
                        </div>
                      ) : (
                        messages.map((msg) => {
                          const isMine = msg.senderPeerId === peerId;
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                            >
                              <div
                                className={`max-w-[85%] px-3 py-1.5 rounded-xl text-xs break-words ${
                                  isMine
                                    ? 'bg-[#EF232A] text-white font-medium'
                                    : 'bg-[#181920] border border-[#262730] text-[#F4F4F5]'
                                }`}
                              >
                                {msg.text}
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    <div className="px-3 py-2 border-t border-[#1F2028] bg-[#0E0E12] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const list =
                              SPORT_ICEBREAKERS[config.sportId] || SPORT_ICEBREAKERS.football;
                            const pick = list[Math.floor(Math.random() * list.length)];
                            onSendChat(`🎙️ Debate Topic: ${pick}`);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#231215] border border-[#EF232A]/45 hover:border-[#EF232A] text-[11px] font-medium text-[#FF6B70] transition-colors"
                        >
                          <Sparkles className="w-3 h-3" />
                          Debate Topic
                        </button>
                        <div className="flex items-center gap-1 overflow-x-auto">
                          {QUICK_REACTIONS.slice(0, 2).map((rx) => (
                            <button
                              key={rx}
                              type="button"
                              onClick={() => onSendChat(rx)}
                              className="px-2 py-1 rounded-md bg-[#121216] border border-[#262730] hover:border-[#353744] text-[10px] text-[#D4D4D8] hover:text-white whitespace-nowrap"
                            >
                              {rx}
                            </button>
                          ))}
                        </div>
                      </div>

                      <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          maxLength={400}
                          placeholder="Write a message..."
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#262730] text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#EF232A]"
                        />
                        <button
                          type="submit"
                          aria-label="Send message"
                          className="w-8 h-8 rounded-lg bg-[#EF232A] text-white hover:bg-[#DC2626] inline-flex items-center justify-center shrink-0 transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    </div>
                  </aside>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM ACTION BAR (Exact Screenshot 1 layout: ESC Left + Audio/Video/Timer Center + Next Video Chat Right) */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        {/* Left: ESC / End Video Chat */}
        <button
          type="button"
          onClick={handleEnd}
          className="group inline-flex items-center gap-3 text-left focus:outline-none"
        >
          <span className="w-11 h-11 rounded-full bg-[#181920] border border-[#262730] group-hover:bg-[#EF232A] group-hover:border-[#EF232A] inline-flex items-center justify-center text-xs font-semibold text-white transition-colors shrink-0">
            esc
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-bold text-white group-hover:text-[#FF6B70] transition-colors">
              {mode === 'searching' ? 'Cancel Search' : 'End Video Chat'}
            </span>
            <span className="block text-xs text-[#A1A1AA]">
              Press ESC to {mode === 'searching' ? 'leave the queue' : 'end the video chat'}
            </span>
          </span>
        </button>

        {/* Center Compact Mic, Camera & Live Call Timer */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMic}
            aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
            className={`w-10 h-10 rounded-full border inline-flex items-center justify-center transition-colors ${
              micOn
                ? 'bg-[#181920] border-[#262730] text-white hover:bg-[#22232D]'
                : 'bg-[#EF232A] border-[#EF232A] text-white'
            }`}
          >
            {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleCamera}
            aria-label={cameraOn ? 'Turn camera off' : 'Turn camera on'}
            className={`w-10 h-10 rounded-full border inline-flex items-center justify-center transition-colors ${
              cameraOn
                ? 'bg-[#181920] border-[#262730] text-white hover:bg-[#22232D]'
                : 'bg-[#EF232A] border-[#EF232A] text-white'
            }`}
          >
            {cameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          </button>

          {mode === 'matched' && (
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#121216] border border-[#262730] text-xs font-mono-num text-[#D4D4D8]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EF232A] animate-pulse" />
              <span>{formatTimer(elapsedSeconds)}</span>
            </div>
          )}
        </div>

        {/* Right: Next Video Chat (or Spacer during searching) */}
        {mode === 'matched' ? (
          <button
            type="button"
            onClick={handleNext}
            className="group inline-flex items-center gap-3 text-right focus:outline-none ml-auto sm:ml-0"
          >
            <span className="leading-tight">
              <span className="block text-sm font-bold text-white group-hover:text-[#FF6B70] transition-colors">
                Next Video Chat
              </span>
              <span className="block text-xs text-[#A1A1AA]">
                Press right key to meet others
              </span>
            </span>
            <span className="w-11 h-11 rounded-full bg-[#181920] border border-[#262730] group-hover:bg-[#EF232A] group-hover:border-[#EF232A] inline-flex items-center justify-center text-white transition-colors shrink-0">
              <ArrowRight className="w-5 h-5" />
            </span>
          </button>
        ) : (
          <div className="hidden sm:block w-44" aria-hidden="true" />
        )}
      </div>

      {/* Report / Block Safety Modal */}
      {reportOpen && activeMatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
        >
          <div className="w-full max-w-md bg-[#121216] border border-[#262730] rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
                <h3
                  id="report-modal-title"
                  className="font-display text-2xl font-bold text-white"
                >
                  Report or Block {activeMatch.peer.displayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report dialog"
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#A1A1AA] hover:text-white hover:bg-[#181920]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#D4D4D8]">Reason</label>
                <div className="space-y-1.5">
                  {REPORT_REASONS.map((r) => (
                    <label
                      key={r.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                        reportReason === r.id
                          ? 'bg-[#1D1A14] border-amber-500/60 text-white'
                          : 'bg-[#0E0E12] border-[#262730] text-[#D4D4D8]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        checked={reportReason === r.id}
                        onChange={() => setReportReason(r.id)}
                        className="accent-amber-500"
                      />
                      <span>{r.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#D4D4D8]">
                  Additional details (optional)
                </span>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  maxLength={400}
                  rows={3}
                  placeholder="Describe what happened..."
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#262730] text-sm text-white placeholder-[#71717A] focus:outline-none focus:border-amber-500"
                />
              </label>

              <label className="flex items-center gap-2.5 text-sm text-[#D4D4D8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoBlock}
                  onChange={(e) => setAlsoBlock(e.target.checked)}
                  className="accent-[#EF232A] w-4 h-4"
                />
                <span>Block this fan so matchmaking never pairs us again</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#181920] border border-[#262730] text-sm font-medium text-white hover:bg-[#22232D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-4 py-2 rounded-lg bg-[#EF232A] text-white text-sm font-semibold hover:bg-[#DC2626] disabled:opacity-60"
                >
                  {submittingReport ? 'Submitting...' : 'Submit & End Call'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
