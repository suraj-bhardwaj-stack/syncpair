import { useEffect, useRef, useState } from 'react';

const ICE_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export function useWebRTCAudio(socket, roomCode) {
  const [isSharing, setIsSharing] = useState(false);
  const [isReceiving, setIsReceiving] = useState(false);
  const [audioError, setAudioError] = useState('');

  const pcRef = useRef(null);
  const streamRef = useRef(null);
  const audioRef = useRef(null);

  const stopSharing = () => {
    if (streamRef.current) {
      socket.emit('webrtc-stop', roomCode);
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
    setIsSharing(false);
  };

  const createPeerConnection = () => {
    pcRef.current?.close();
    const pc = new RTCPeerConnection(ICE_CONFIG);

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        socket.emit('webrtc-ice', { roomCode, candidate: e.candidate });
      }
    };

    pc.ontrack = (e) => {
      if (audioRef.current) {
        audioRef.current.srcObject = e.streams[0];
        audioRef.current.play().catch(() => {});
        setIsReceiving(true);
      }
    };

    pcRef.current = pc;
    return pc;
  };

  const startSharing = async () => {
    setAudioError('');
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        stream.getTracks().forEach((t) => t.stop());
        setAudioError('Audio select nahi hua! Tab/Screen choose karte waqt "Share audio" tick karo.');
        return;
      }

      streamRef.current = stream;
      const pc = createPeerConnection();
      audioTracks.forEach((track) => {
        pc.addTrack(track, stream);
        track.onended = () => stopSharing();
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('webrtc-offer', { roomCode, offer });
      setIsSharing(true);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setAudioError('Audio share cancel ya fail ho gaya.');
      }
    }
  };

  useEffect(() => {
    socket.on('webrtc-offer', async (offer) => {
      const pc = createPeerConnection();
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc-answer', { roomCode, answer });
    });

    socket.on('webrtc-answer', async (answer) => {
      if (pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
      }
    });

    socket.on('webrtc-ice', async (candidate) => {
      if (pcRef.current && candidate) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
    });

    socket.on('webrtc-stop', () => {
      if (audioRef.current) audioRef.current.srcObject = null;
      pcRef.current?.close();
      pcRef.current = null;
      setIsReceiving(false);
    });

    return () => {
      socket.off('webrtc-offer');
      socket.off('webrtc-answer');
      socket.off('webrtc-ice');
      socket.off('webrtc-stop');
      stopSharing();
    };
  }, [socket, roomCode]);

  return { isSharing, isReceiving, audioError, audioRef, startSharing, stopSharing };
}