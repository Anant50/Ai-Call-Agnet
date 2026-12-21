"use client";

export interface WebRtcRealtimeOptions {
  ephemeralKey: string;
  model?: string;
  openingLine?: string;
  userSpeaksFirst?: boolean;
  onStatus?: (status: string) => void;
  onUserTranscript?: (text: string) => void;
  onAssistantDelta?: (delta: string) => void;
  onAssistantDone?: (text: string) => void;
  onAudioLevel?: (rmsVolume: number, isAiSpeaking: boolean) => void;
  onError?: (err: string) => void;
}

export class WebRtcRealtimeClient {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private localStream: MediaStream | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private analyserCtx: AudioContext | null = null;
  private rafId: number | null = null;
  private aiSpeaking = false;
  private assistantTranscriptBuf = "";

  async connect(opts: WebRtcRealtimeOptions): Promise<void> {
    const pc = new RTCPeerConnection();
    this.pc = pc;

    const audioEl = document.createElement("audio");
    audioEl.autoplay = true;
    this.audioEl = audioEl;

    pc.ontrack = (event) => {
      const remoteStream = event.streams[0];
      if (!remoteStream) return;
      audioEl.srcObject = remoteStream;
      void audioEl.play().catch(() => undefined);

      // Drive live 5-bar pulse amplitude directly from WebRTC remote audio stream
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        this.analyserCtx = ctx;
        const src = ctx.createMediaStreamSource(remoteStream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (!this.pc) return;
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) {
            const norm = (data[i] - 128) / 128;
            sum += norm * norm;
          }
          const rms = Math.sqrt(sum / data.length);
          opts.onAudioLevel?.(rms, this.aiSpeaking || rms > 0.02);
          this.rafId = window.requestAnimationFrame(tick);
        };
        this.rafId = window.requestAnimationFrame(tick);
      } catch {
        // Optional visualizer fallback
      }
    };

    const localStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
      },
    });
    this.localStream = localStream;
    localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));

    const dc = pc.createDataChannel("oai-events");
    this.dc = dc;

    dc.onopen = () => {
      opts.onStatus?.("Listening (WebRTC Live)...");
      if (!opts.userSpeaksFirst && opts.openingLine) {
        this.sendEvent({
          type: "response.create",
          response: {
            instructions: `Say this exact opening greeting warmly right now: "${opts.openingLine}"`,
          },
        });
      }
    };

    dc.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data as string) as {
          type?: string;
          delta?: string;
          transcript?: string;
          error?: { message?: string };
        };
        switch (msg.type) {
          case "input_audio_buffer.speech_started":
            this.aiSpeaking = false;
            opts.onStatus?.("Hearing you...");
            break;
          case "conversation.item.input_audio_transcription.completed":
            if (msg.transcript?.trim()) {
              opts.onUserTranscript?.(msg.transcript.trim());
            }
            break;
          case "response.audio_transcript.delta":
            if (msg.delta) {
              this.aiSpeaking = true;
              this.assistantTranscriptBuf += msg.delta;
              opts.onStatus?.("Speaking...");
              opts.onAssistantDelta?.(this.assistantTranscriptBuf);
            }
            break;
          case "response.audio_transcript.done":
            if (this.assistantTranscriptBuf.trim()) {
              opts.onAssistantDone?.(this.assistantTranscriptBuf.trim());
            }
            this.assistantTranscriptBuf = "";
            break;
          case "response.done":
            this.aiSpeaking = false;
            opts.onStatus?.("Listening (WebRTC Live)...");
            break;
          case "error":
            if (msg.error?.message) opts.onError?.(msg.error.message);
            break;
        }
      } catch {
        // ignore non-JSON datachannel packet
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const model = opts.model || "gpt-4o-realtime-preview";
    const sdpRes = await fetch(
      `https://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${opts.ephemeralKey}`,
          "Content-Type": "application/sdp",
        },
        body: offer.sdp,
      }
    );
    if (!sdpRes.ok) {
      throw new Error(`WebRTC SDP negotiation failed (${sdpRes.status})`);
    }
    const answerSdp = await sdpRes.text();
    await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
  }

  setMuted(muted: boolean) {
    this.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }

  sendUserText(text: string) {
    this.sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text }],
      },
    });
    this.sendEvent({ type: "response.create" });
  }

  private sendEvent(payload: Record<string, unknown>) {
    if (this.dc && this.dc.readyState === "open") {
      this.dc.send(JSON.stringify(payload));
    }
  }

  disconnect() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    try {
      this.dc?.close();
    } catch {
      // ignore
    }
    this.dc = null;
    try {
      this.pc?.close();
    } catch {
      // ignore
    }
    this.pc = null;
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.audioEl) {
      this.audioEl.srcObject = null;
      this.audioEl = null;
    }
    if (this.analyserCtx && this.analyserCtx.state !== "closed") {
      void this.analyserCtx.close().catch(() => undefined);
    }
    this.analyserCtx = null;
  }
}
