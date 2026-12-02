'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  PhoneOutgoing,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { WhatsAppCall } from '@/types';

interface StartOutboundParams {
  contactId?: string;
  conversationId?: string;
  to: string;
  contactName?: string;
}

interface CallManagerContextValue {
  incomingCall: WhatsAppCall | null;
  activeCall: WhatsAppCall | null;
  muted: boolean;
  elapsedSeconds: number;
  isBusy: boolean;
  startOutboundCall: (params: StartOutboundParams) => Promise<void>;
  acceptIncomingCall: (call: WhatsAppCall) => Promise<void>;
  rejectIncomingCall: (call: WhatsAppCall) => Promise<void>;
  hangupActiveCall: () => Promise<void>;
  toggleMute: () => void;
}

const CallManagerContext = createContext<CallManagerContextValue | null>(null);

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 900): Promise<void> {
  if (pc.iceGatheringState === 'complete') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', onState);
      resolve();
    }, timeoutMs);
    const onState = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

function formatCallTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CallManagerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { accountId } = useAuth();
  const [supabase] = useState(() => createClient());

  const [incomingCall, setIncomingCall] = useState<WhatsAppCall | null>(null);
  const [activeCall, setActiveCall] = useState<WhatsAppCall | null>(null);
  const [muted, setMuted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [contactLabel, setContactLabel] = useState<string>('');

  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteDescAppliedRef = useRef(false);
  const activeCallRef = useRef<WhatsAppCall | null>(null);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  const cleanupPeerConnection = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (peerRef.current) {
      try {
        peerRef.current.close();
      } catch {
        // Ignore close errors
      }
      peerRef.current = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    remoteDescAppliedRef.current = false;
    setMuted(false);
    setElapsedSeconds(0);
  }, []);

  const createPeerConnection = useCallback(async () => {
    cleanupPeerConnection();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    });
    localStreamRef.current = stream;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    peerRef.current = pc;

    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    pc.ontrack = (event) => {
      const audioEl = remoteAudioRef.current;
      if (!audioEl) return;
      const [remoteStream] = event.streams;
      if (remoteStream) {
        audioEl.srcObject = remoteStream;
        void audioEl.play().catch(() => undefined);
      }
    };

    pc.onconnectionstatechange = () => {
      if (
        pc.connectionState === 'failed' ||
        pc.connectionState === 'closed'
      ) {
        cleanupPeerConnection();
      }
    };

    return pc;
  }, [cleanupPeerConnection]);

  // Subtle Web Audio ringtone while an inbound call is ringing
  useEffect(() => {
    if (!incomingCall) return;
    let stopped = false;
    let audioCtx: AudioContext | null = null;

    const playChime = () => {
      if (stopped || typeof window === 'undefined') return;
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctx) return;
        audioCtx = audioCtx ?? new Ctx();
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.14);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      } catch {
        // Browser may suspend AudioContext until first click; safe to ignore
      }
    };

    playChime();
    const interval = setInterval(playChime, 2600);
    return () => {
      stopped = true;
      clearInterval(interval);
      if (audioCtx) {
        void audioCtx.close().catch(() => undefined);
      }
    };
  }, [incomingCall]);

  // Live call duration timer
  useEffect(() => {
    if (!activeCall || activeCall.status !== 'connected') {
      setElapsedSeconds(0);
      return;
    }
    const baseMs = activeCall.answered_at
      ? new Date(activeCall.answered_at).getTime()
      : Date.now();
    const tick = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - baseMs) / 1000)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeCall]);

  // Subscribe to account whatsapp_calls updates in real time
  useEffect(() => {
    if (!accountId) return;

    const channel = supabase
      .channel(`whatsapp_calls:${accountId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'whatsapp_calls',
          filter: `account_id=eq.${accountId}`,
        },
        (payload) => {
          const row = payload.new as WhatsAppCall | undefined;
          if (!row?.id) return;

          if (row.direction === 'inbound' && row.status === 'ringing') {
            if (!activeCallRef.current) {
              setIncomingCall(row);
            }
            return;
          }

          setIncomingCall((prev) => (prev?.id === row.id ? null : prev));

          const current = activeCallRef.current;
          if (current && current.id === row.id) {
            if (
              row.direction === 'outbound' &&
              row.sdp_answer &&
              !remoteDescAppliedRef.current &&
              peerRef.current
            ) {
              remoteDescAppliedRef.current = true;
              void peerRef.current
                .setRemoteDescription({ type: 'answer', sdp: row.sdp_answer })
                .catch((err) => {
                  console.error('[CallManager] setRemoteDescription answer failed:', err);
                });
            }

            if (
              row.status === 'completed' ||
              row.status === 'missed' ||
              row.status === 'rejected' ||
              row.status === 'failed'
            ) {
              cleanupPeerConnection();
              setActiveCall(null);
              if (row.status === 'failed') {
                toast.error(row.error_message || 'WhatsApp call failed');
              } else if (row.status === 'missed') {
                toast.info('Call was missed / unanswered');
              }
            } else {
              setActiveCall((prev) => (prev ? { ...prev, ...row } : row));
            }
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [accountId, supabase, cleanupPeerConnection]);

  const acceptIncomingCall = useCallback(
    async (call: WhatsAppCall) => {
      try {
        if (!call.sdp_offer) {
          toast.error('Call offer missing; cannot connect audio.');
          return;
        }
        const pc = await createPeerConnection();
        await pc.setRemoteDescription({ type: 'offer', sdp: call.sdp_offer });
        remoteDescAppliedRef.current = true;

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await waitForIceGathering(pc);

        const sdpAnswer = pc.localDescription?.sdp || answer.sdp;
        const res = await fetch(`/api/whatsapp/calls/${call.id}/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'accept',
            sdpAnswer,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          call?: WhatsAppCall;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || 'Could not accept call');
        }

        setIncomingCall(null);
        setContactLabel(call.contact?.name || call.from_number);
        setActiveCall(data.call ?? { ...call, status: 'connected' });
        toast.success('WhatsApp call connected');
      } catch (err) {
        cleanupPeerConnection();
        toast.error(
          err instanceof Error ? err.message : 'Failed to answer call',
        );
      }
    },
    [createPeerConnection, cleanupPeerConnection],
  );

  const rejectIncomingCall = useCallback(async (call: WhatsAppCall) => {
    try {
      const res = await fetch(`/api/whatsapp/calls/${call.id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject' }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Failed to reject call');
      }
      setIncomingCall((prev) => (prev?.id === call.id ? null : prev));
      toast.info('Call declined');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reject call failed');
    }
  }, []);

  const startOutboundCall = useCallback(
    async ({ contactId, conversationId, to, contactName }: StartOutboundParams) => {
      try {
        const pc = await createPeerConnection();
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        await waitForIceGathering(pc);

        const sdpOffer = pc.localDescription?.sdp || offer.sdp;
        const res = await fetch('/api/whatsapp/calls/outbound', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contactId,
            conversationId,
            to,
            sdpOffer,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          call?: WhatsAppCall;
          error?: string;
          code?: number;
        };

        if (!res.ok || !data.call) {
          const hint =
            data.code === 138006
              ? 'Customer has not granted Call Permission yet. Send a Call Permission Request first.'
              : data.error || 'Could not start WhatsApp call';
          throw new Error(hint);
        }

        setContactLabel(contactName || to);
        setActiveCall(data.call);
        toast.success('Ringing customer on WhatsApp...');
      } catch (err) {
        cleanupPeerConnection();
        toast.error(err instanceof Error ? err.message : 'Outbound call failed');
      }
    },
    [createPeerConnection, cleanupPeerConnection],
  );

  const hangupActiveCall = useCallback(async () => {
    const call = activeCallRef.current;
    if (!call) return;
    try {
      await fetch(`/api/whatsapp/calls/${call.id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'terminate' }),
      });
    } catch {
      // Local teardown still happens cleanly
    } finally {
      cleanupPeerConnection();
      setActiveCall(null);
      toast.info('Call ended');
    }
  }, [cleanupPeerConnection]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const next = !muted;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  }, [muted]);

  const value: CallManagerContextValue = {
    incomingCall,
    activeCall,
    muted,
    elapsedSeconds,
    isBusy: Boolean(activeCall),
    startOutboundCall,
    acceptIncomingCall,
    rejectIncomingCall,
    hangupActiveCall,
    toggleMute,
  };

  return (
    <CallManagerContext.Provider value={value}>
      {children}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Incoming Call Ring Overlay */}
      {incomingCall && !activeCall && (
        <div
          role="dialog"
          aria-label="Incoming WhatsApp call"
          className="fixed right-4 bottom-4 z-50 w-80 rounded-2xl border border-[#25D366]/40 bg-card p-4 shadow-2xl"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 animate-pulse items-center justify-center rounded-full bg-[#25D366]/20 text-[#25D366]">
              <PhoneIncoming className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#25D366]">
                Incoming WhatsApp Call (Free ₹0)
              </p>
              <p className="truncate text-sm font-semibold text-foreground">
                {incomingCall.contact?.name || incomingCall.from_number}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {incomingCall.from_number}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => void acceptIncomingCall(incomingCall)}
              className="flex-1 bg-[#25D366] text-[#0b141a] hover:bg-[#1ebe5d]"
            >
              <Phone className="mr-1.5 h-4 w-4" />
              Accept
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => void rejectIncomingCall(incomingCall)}
              className="flex-1"
            >
              <PhoneOff className="mr-1.5 h-4 w-4" />
              Decline
            </Button>
          </div>
          {incomingCall.conversation_id && (
            <Link
              href={`/inbox?c=${incomingCall.conversation_id}`}
              className="mt-2.5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Open conversation
            </Link>
          )}
        </div>
      )}

      {/* Active Call Floating Dock */}
      {activeCall && (
        <div
          role="status"
          aria-label="Active WhatsApp call"
          className="fixed right-4 bottom-4 z-50 w-80 rounded-2xl border border-border bg-card p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                  activeCall.status === 'connected'
                    ? 'bg-[#25D366]/20 text-[#25D366]'
                    : 'animate-pulse bg-amber-500/20 text-amber-400',
                )}
              >
                {activeCall.direction === 'outbound' ? (
                  <PhoneOutgoing className="h-4 w-4" />
                ) : (
                  <PhoneCall className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {contactLabel ||
                    activeCall.contact?.name ||
                    (activeCall.direction === 'inbound'
                      ? activeCall.from_number
                      : activeCall.to_number)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {activeCall.status === 'connected'
                    ? `Connected · ${formatCallTimer(elapsedSeconds)}`
                    : 'Ringing on WhatsApp...'}
                </p>
              </div>
            </div>
            {activeCall.conversation_id && (
              <Link
                href={`/inbox?c=${activeCall.conversation_id}`}
                title="Open chat"
                className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <MessageSquare className="h-4 w-4" />
              </Link>
            )}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={toggleMute}
              className="flex-1"
            >
              {muted ? (
                <>
                  <MicOff className="mr-1.5 h-4 w-4 text-amber-400" />
                  Unmute
                </>
              ) : (
                <>
                  <Mic className="mr-1.5 h-4 w-4" />
                  Mute
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => void hangupActiveCall()}
              className="flex-1"
            >
              <PhoneOff className="mr-1.5 h-4 w-4" />
              End Call
            </Button>
          </div>
        </div>
      )}
    </CallManagerContext.Provider>
  );
}

export function useOptionalCallManager(): CallManagerContextValue | null {
  return useContext(CallManagerContext);
}

export function useCallManager() {
  const ctx = useContext(CallManagerContext);
  if (!ctx) {
    throw new Error('useCallManager must be used inside CallManagerProvider');
  }
  return ctx;
                             }
