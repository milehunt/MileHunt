import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, Camera, CameraOff, Loader2, MessageCircle, Mic, MicOff, MonitorUp, MoreVertical, PhoneOff, Send, Users, Video } from 'lucide-react';
import { api } from '../lib/api';
import { useMileHuntStore } from '../store/useMileHuntStore';

interface InterviewRoom {
  applicationId: string;
  jobTitle: string;
  scheduledAt: string;
  note: string | null;
  peer: { id: string; name: string; role: string };
  isRecruiter: boolean;
}
interface InterviewEvent {
  id: number;
  senderId: string;
  kind: string;
  payload: string;
  createdAt: string;
}

export function InterviewRoomPage() {
  const { applicationId = '' } = useParams();
  const navigate = useNavigate();
  const user = useMileHuntStore((s) => s.user);
  const showToast = useMileHuntStore((s) => s.showToast);
  const [room, setRoom] = useState<InterviewRoom | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [shareAllowed, setShareAllowed] = useState(false);
  const [candidateFullscreen, setCandidateFullscreen] = useState<boolean | null>(null);
  const [entered, setEntered] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<'chat' | 'participants'>('chat');
  const [menuOpen, setMenuOpen] = useState(false);
  const [messages, setMessages] = useState<InterviewEvent[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const roomElementRef = useRef<HTMLElement>(null);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const cursorRef = useRef(0);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const offerSentRef = useRef(false);

  useEffect(() => {
    let active = true;
    void api.get<{ interview: InterviewRoom }>(`/api/interviews/${encodeURIComponent(applicationId)}`)
      .then(({ interview }) => { if (active) setRoom(interview); })
      .catch((err: Error) => { if (active) setError(err.message || 'This interview is unavailable.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applicationId]);

  useEffect(() => {
    if (!entered || !sessionId) return;
    let active = true;
    let acquired: MediaStream | null = null;
    void navigator.mediaDevices.getUserMedia({ audio: true, video: true })
      .then((stream) => {
        acquired = stream;
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return; }
        setLocalStream(stream);
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      })
      .catch(() => { if (active) setError('Allow camera and microphone access to join this interview.'); });
    return () => { active = false; acquired?.getTracks().forEach((track) => track.stop()); };
  }, [entered, sessionId]);

  const postEvent = useCallback(async (kind: string, payload = '') => {
    if (!sessionId) throw new Error('Interview session is not ready');
    await api.post(`/api/interviews/${encodeURIComponent(applicationId)}/events`, { sessionId, kind, payload });
  }, [applicationId, sessionId]);

  const endLocally = useCallback(() => {
    localStream?.getTracks().forEach((track) => track.stop());
    displayStreamRef.current?.getTracks().forEach((track) => track.stop());
    displayStreamRef.current = null;
    peerRef.current?.close();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    showToast('The recruiter ended this interview.', 'error');
    navigate('/applications', { replace: true });
  }, [localStream, navigate, showToast]);

  useEffect(() => {
    if (!entered || !room || sessionId) return;
    let active = true;
    let pending = false;
    const syncSession = async () => {
      if (pending) return;
      pending = true;
      try {
        if (room.isRecruiter) {
          const data = await api.post<{ sessionId: string }>(`/api/interviews/${encodeURIComponent(applicationId)}/session`);
          if (active) setSessionId(data.sessionId);
        } else {
          const data = await api.get<{ sessionId: string | null }>(`/api/interviews/${encodeURIComponent(applicationId)}/session`);
          if (active && data.sessionId) setSessionId(data.sessionId);
        }
      } catch (err) {
        if (active && room.isRecruiter) setError((err as Error).message || 'Unable to start the interview session.');
      } finally { pending = false; }
    };
    void syncSession();
    const timer = room.isRecruiter ? null : window.setInterval(() => { void syncSession(); }, 1500);
    return () => { active = false; if (timer !== null) window.clearInterval(timer); };
  }, [applicationId, entered, room, sessionId]);

  useEffect(() => {
    if (!entered || !room || room.isRecruiter || !sessionId) return;
    let active = true;
    let pending = false;
    const checkSession = async () => {
      if (!active || pending) return;
      pending = true;
      try {
        const data = await api.get<{ sessionId: string | null }>(`/api/interviews/${encodeURIComponent(applicationId)}/session`);
        if (active && data.sessionId !== sessionId) {
          active = false;
          endLocally();
        }
      } catch { /* The event poll handles transient connectivity loss. */ }
      finally { pending = false; }
    };
    const timer = window.setInterval(() => { void checkSession(); }, 1200);
    return () => { active = false; window.clearInterval(timer); };
  }, [applicationId, endLocally, entered, room, sessionId]);

  useEffect(() => {
    if (!room || !localStream || !user || !sessionId) return;
    const peer = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] });
    peerRef.current = peer;
    localStream.getTracks().forEach((track) => peer.addTrack(track, localStream));
    peer.ontrack = (event) => {
      const stream = event.streams[0];
      setRemoteStream(stream);
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = stream;
    };
    peer.onicecandidate = (event) => {
      if (event.candidate) void postEvent('ice', JSON.stringify(event.candidate.toJSON())).catch(() => undefined);
    };

    let active = true;
    const consumeEvents = async () => {
      try {
        const data = await api.get<{ items: InterviewEvent[] }>(`/api/interviews/${encodeURIComponent(applicationId)}/events?sessionId=${encodeURIComponent(sessionId)}&after=${cursorRef.current}`);
        for (const event of data.items) {
          cursorRef.current = Math.max(cursorRef.current, event.id);
          if (event.kind === 'chat') { setMessages((current) => current.some((item) => item.id === event.id) ? current : [...current, event]); continue; }
          if (event.kind === 'fullscreen') {
            if (room.isRecruiter && event.senderId === room.peer.id) setCandidateFullscreen(event.payload === 'true');
            continue;
          }
          if (event.kind === 'share_permission') {
            if (!room.isRecruiter && event.senderId === room.peer.id) {
              const allowed = event.payload === 'allow';
              setShareAllowed(allowed);
              if (!allowed && displayStreamRef.current) {
                displayStreamRef.current.getTracks().forEach((track) => track.stop());
                displayStreamRef.current = null;
                setSharing(false);
                const cameraTrack = localStream.getVideoTracks()[0];
                const sender = peer.getSenders().find((item) => item.track?.kind === 'video');
                if (cameraTrack && sender) await sender.replaceTrack(cameraTrack);
              }
            }
            continue;
          }
          if (event.senderId === user.id) continue;
          if (event.kind === 'joined' && room.isRecruiter && !offerSentRef.current) {
            offerSentRef.current = true;
            const offer = await peer.createOffer();
            await peer.setLocalDescription(offer);
            await postEvent('offer', JSON.stringify(offer));
          } else if (event.kind === 'offer' && !room.isRecruiter) {
            await peer.setRemoteDescription(JSON.parse(event.payload) as RTCSessionDescriptionInit);
            for (const candidate of pendingIceRef.current.splice(0)) await peer.addIceCandidate(candidate);
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            await postEvent('answer', JSON.stringify(answer));
          } else if (event.kind === 'answer' && room.isRecruiter) {
            await peer.setRemoteDescription(JSON.parse(event.payload) as RTCSessionDescriptionInit);
            for (const candidate of pendingIceRef.current.splice(0)) await peer.addIceCandidate(candidate);
          } else if (event.kind === 'ice') {
            const candidate = JSON.parse(event.payload) as RTCIceCandidateInit;
            if (peer.remoteDescription) await peer.addIceCandidate(candidate);
            else pendingIceRef.current.push(candidate);
          }
        }
      } catch { /* Poll again; transient network errors should not end the call. */ }
    };
    void postEvent('joined').catch(() => undefined);
    void consumeEvents();
    const timer = window.setInterval(() => { if (active) void consumeEvents(); }, 900);
    return () => { active = false; window.clearInterval(timer); peer.close(); peerRef.current = null; };
  }, [applicationId, entered, localStream, postEvent, room, sessionId, user]);

  useEffect(() => { if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream; }, [remoteStream]);

  useEffect(() => {
    if (!entered || !room || room.isRecruiter) return;
    const report = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      void postEvent('fullscreen', active ? 'true' : 'false').catch(() => undefined);
    };
    document.addEventListener('fullscreenchange', report);
    report();
    return () => document.removeEventListener('fullscreenchange', report);
  }, [entered, postEvent, room]);

  useEffect(() => {
    const update = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const enterInterview = async () => {
    const roomElement = roomElementRef.current;
    if (!roomElement?.requestFullscreen) {
      setError('Fullscreen is unavailable in this browser. Please use a supported desktop or mobile browser.');
      return;
    }
    try {
      await roomElement.requestFullscreen();
      setEntered(true);
      setError('');
    } catch {
      setError('Please allow fullscreen to start the interview.');
    }
  };

  const toggleMic = () => { const next = !micOn; localStream?.getAudioTracks().forEach((track) => { track.enabled = next; }); setMicOn(next); };
  const toggleCamera = () => { const next = !cameraOn; localStream?.getVideoTracks().forEach((track) => { track.enabled = next; }); setCameraOn(next); };
  const shareScreen = async () => {
    if (!room?.isRecruiter && !shareAllowed) return;
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      displayStreamRef.current = display;
      const track = display.getVideoTracks()[0];
      const sender = peerRef.current?.getSenders().find((item) => item.track?.kind === 'video');
      if (sender) await sender.replaceTrack(track);
      setSharing(true);
      track.onended = () => {
        const cameraTrack = localStream?.getVideoTracks()[0];
        if (cameraTrack && sender) void sender.replaceTrack(cameraTrack);
        setSharing(false);
        displayStreamRef.current?.getTracks().forEach((item) => item.stop());
        displayStreamRef.current = null;
      };
    } catch { /* User may cancel the browser's screen share prompt. */ }
  };
  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = message.trim();
    if (!text) return;
    setMessage('');
    try { await postEvent('chat', text); } catch { setMessage(text); }
  };
  const leave = async () => {
    if (room?.isRecruiter && sessionId) {
      try {
        await api.post(`/api/interviews/${encodeURIComponent(applicationId)}/session/end`, { sessionId });
      } catch { /* Leave the local call even if the server cannot be reached. */ }
    }
    localStream?.getTracks().forEach((track) => track.stop());
    displayStreamRef.current?.getTracks().forEach((track) => track.stop());
    peerRef.current?.close();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    navigate(room?.isRecruiter ? '/recruiter' : '/applications');
  };

  if (loading) return <main className="flex min-h-[70vh] flex-1 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-[#F97316]" /></main>;
  if (error && !room) return <main className="mx-auto flex flex-1 max-w-2xl flex-col items-center justify-center px-5 text-center"><p className="text-lg font-bold text-[#0F172A]">Interview room unavailable</p><p className="mt-2 text-sm text-slate-500">{error}</p><button onClick={() => navigate(-1)} className="mt-5 rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold">Go back</button></main>;
  if (!room) return null;

  return <main ref={roomElementRef} className={`interview-room mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col px-3 py-4 sm:px-6 ${isFullscreen ? 'interview-room-active' : ''}`}>
    {!entered ? <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-3 text-center">
      <div className="w-full rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-[#F97316]"><Video className="h-7 w-7" /></div>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-[#0F172A]">{room.jobTitle} interview</h1>
        <p className="mt-2 text-sm text-slate-600">with {room.peer.name}</p>
        <p className="mt-1 text-xs text-slate-500">{new Date(room.scheduledAt).toLocaleString()}</p>
        {room.note && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-left text-sm text-slate-600">{room.note}</p>}
        {error && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}
        <p className="mt-4 text-xs text-slate-500">Your browser will ask for camera and microphone access. The meeting opens in fullscreen.</p>
        <button type="button" onClick={() => void enterInterview()} className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F97316] px-6 py-3 text-sm font-bold text-white hover:bg-orange-600"><Video className="h-4 w-4" />Join in fullscreen</button>
      </div>
    </div> : <>
    <header className="relative mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3">
      <div className="flex items-center gap-3"><button aria-label="Leave interview" onClick={() => void leave()} className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><ArrowLeft className="h-5 w-5" /></button><div><h1 className="font-display text-base font-extrabold text-[#0F172A]">{room.jobTitle} interview</h1><p className="text-xs text-slate-500">with {room.peer.name} · {new Date(room.scheduledAt).toLocaleString()}</p></div></div>
      <div className="flex flex-wrap items-center gap-2">{!isFullscreen && <button type="button" onClick={() => void roomElementRef.current?.requestFullscreen().catch(() => setError('Please allow fullscreen to continue.'))} className="rounded-full border border-orange-200 bg-white px-3 py-1.5 text-xs font-bold text-orange-700">Return to fullscreen</button>}{room.isRecruiter && <button type="button" onClick={() => { const allowed = !shareAllowed; setShareAllowed(allowed); void postEvent('share_permission', allowed ? 'allow' : 'revoke').catch(() => setShareAllowed(!allowed)); }} className={`rounded-full px-3 py-1.5 text-xs font-bold ${shareAllowed ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>{shareAllowed ? 'Candidate screen share allowed' : 'Allow candidate to share screen'}</button>}<span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700"><CalendarClock className="h-3.5 w-3.5" />MileHunt interview room</span><button type="button" aria-label="Open meeting menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="rounded-full border border-[#E2E8F0] p-2 text-slate-600 hover:bg-slate-50"><MoreVertical className="h-4 w-4" /></button>{menuOpen && <div className="absolute right-3 top-full z-20 mt-2 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-xl"><button type="button" onClick={() => { setActivePanel('chat'); setMenuOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#0F172A] hover:bg-slate-50"><MessageCircle className="h-4 w-4 text-[#F97316]" />Chat</button><button type="button" onClick={() => { setActivePanel('participants'); setMenuOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#0F172A] hover:bg-slate-50"><Users className="h-4 w-4 text-[#F97316]" />Participants (2)</button></div>}</div>
    </header>
    {room.isRecruiter && candidateFullscreen === false && <p role="alert" className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">The candidate left fullscreen mode.</p>}
    {room.isRecruiter && candidateFullscreen === true && <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">Candidate is in fullscreen mode.</p>}
    {error && <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}
    {room.note && <p className="mb-3 rounded-xl border border-[#E2E8F0] bg-white p-3 text-sm text-slate-600">{room.note}</p>}
    <div className="interview-grid grid min-h-[60vh] flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="interview-video-panel flex min-h-[55vh] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="interview-main-video relative min-h-[45vh] flex-1 bg-[#0F172A]">
          <video ref={remoteVideoRef} autoPlay playsInline className="h-full min-h-[45vh] w-full object-contain" />
          {!remoteStream && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white"><div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-2xl font-bold">{room.peer.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div><p className="text-sm">Waiting for {room.peer.name} to join…</p></div>}
          <div className="absolute bottom-3 right-3 h-20 w-28 overflow-hidden rounded-xl border-2 border-white/80 bg-slate-800 sm:h-24 sm:w-36"><video ref={localVideoRef} autoPlay muted playsInline className="h-full w-full object-cover" />{!cameraOn && <span className="absolute inset-0 flex items-center justify-center bg-[#0F172A] text-[10px] text-white">Camera off</span>}</div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[#E2E8F0] bg-white p-3">
          <button onClick={toggleMic} className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold ${micOn ? 'bg-slate-100 text-[#0F172A]' : 'bg-orange-100 text-orange-700'}`}>{micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}{micOn ? 'Mute' : 'Unmute'}</button>
          <button onClick={toggleCamera} className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold ${cameraOn ? 'bg-slate-100 text-[#0F172A]' : 'bg-orange-100 text-orange-700'}`}>{cameraOn ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}{cameraOn ? 'Camera off' : 'Camera on'}</button>
          <button onClick={() => void shareScreen()} disabled={!room.isRecruiter && !shareAllowed} title={!room.isRecruiter && !shareAllowed ? 'Wait for the recruiter to allow screen sharing' : undefined} className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${sharing ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-[#0F172A]'}`}><MonitorUp className="h-4 w-4" />{sharing ? 'Sharing screen' : 'Share screen'}</button>
          <button onClick={() => void leave()} className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-4 py-2.5 text-sm font-bold text-white"><PhoneOff className="h-4 w-4" />Leave</button>
        </div>
      </section>
      <aside className="interview-chat-panel flex min-h-[350px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
        {activePanel === 'chat' ? <>
        <h2 className="flex items-center gap-2 border-b border-[#E2E8F0] px-4 py-3 text-sm font-bold text-[#0F172A]"><MessageCircle className="h-4 w-4 text-[#F97316]" />Interview chat</h2>
        <div className="flex-1 space-y-2 overflow-y-auto p-3" aria-live="polite">{messages.map((item) => <div key={item.id} className={`max-w-[90%] rounded-xl px-3 py-2 text-sm ${item.senderId === user?.id ? 'ml-auto bg-[#FFF3EB] text-[#0F172A]' : 'bg-slate-100 text-[#0F172A]'}`}><p className="mb-0.5 text-[10px] font-bold text-slate-500">{item.senderId === user?.id ? 'You' : room.peer.name}</p><p className="whitespace-pre-wrap break-words">{item.payload}</p></div>)}</div>
        <form onSubmit={(event) => void sendMessage(event)} className="flex gap-2 border-t border-[#E2E8F0] p-3"><input value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} placeholder="Write a message…" className="min-w-0 flex-1 rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#F97316]" /><button aria-label="Send message" className="rounded-xl bg-[#F97316] p-2.5 text-white"><Send className="h-4 w-4" /></button></form>
        </> : <><h2 className="flex items-center gap-2 border-b border-[#E2E8F0] px-4 py-3 text-sm font-bold text-[#0F172A]"><Users className="h-4 w-4 text-[#F97316]" />Participants (2)</h2><div className="space-y-2 p-3"><div className="flex items-center justify-between rounded-xl bg-slate-50 p-3"><div><p className="text-sm font-bold text-[#0F172A]">{user?.name ?? 'You'} (You)</p><p className="text-xs text-slate-500">{room.isRecruiter ? 'Recruiter' : 'Candidate'}</p></div><span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">In meeting</span></div><div className="flex items-center justify-between rounded-xl bg-slate-50 p-3"><div><p className="text-sm font-bold text-[#0F172A]">{room.peer.name}</p><p className="text-xs capitalize text-slate-500">{room.peer.role}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${remoteStream ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{remoteStream ? 'Connected' : 'Waiting'}</span></div></div></>}
      </aside>
    </div>
    </>}
  </main>;
}
