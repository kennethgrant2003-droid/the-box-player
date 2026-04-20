import { useEffect, useMemo, useRef, useState } from "react";

type ThemeMode = "NEON" | "AMBER" | "ICE";

const BAR_COUNT = 48;

const THEMES: Record<ThemeMode, {
  bgTop: string;
  bgBottom: string;
  panelGlow: string;
  accentA: string;
  accentB: string;
  accentC: string;
  textGlow: string;
  flash: string;
}> = {
  NEON: {
    bgTop: "#08101d",
    bgBottom: "#020611",
    panelGlow: "rgba(90,130,255,0.18)",
    accentA: "#9bb2ff",
    accentB: "#45d8ff",
    accentC: "#84f7c5",
    textGlow: "rgba(120,140,255,0.28)",
    flash: "255,140,40",
  },
  AMBER: {
    bgTop: "#140d09",
    bgBottom: "#070403",
    panelGlow: "rgba(255,150,60,0.16)",
    accentA: "#ffd39a",
    accentB: "#ff9a3d",
    accentC: "#ffd96b",
    textGlow: "rgba(255,165,90,0.28)",
    flash: "255,132,36",
  },
  ICE: {
    bgTop: "#081018",
    bgBottom: "#04080c",
    panelGlow: "rgba(120,220,255,0.16)",
    accentA: "#daf7ff",
    accentB: "#7ce4ff",
    accentC: "#b7fff1",
    textGlow: "rgba(130,230,255,0.26)",
    flash: "120,220,255",
  },
};

const fmt = (value: number) => {
  if (!Number.isFinite(value)) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
};

function RingMeter({ label, value, theme }: { label: string; value: number; theme: ThemeMode }) {
  const t = THEMES[theme];
  const deg = Math.max(0, Math.min(100, value)) * 3.6;

  return (
    <div
      style={{
        width: 150,
        borderRadius: 28,
        padding: 22,
        background: "linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.025))",
        border: "1px solid rgba(255,255,255,0.08)",
        boxShadow: `0 0 24px ${t.panelGlow}, inset 0 1px 0 rgba(255,255,255,0.05)`,
        backdropFilter: "blur(18px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        minHeight: 520,
      }}
    >
      <div style={{ color: "rgba(220,228,255,0.72)", fontSize: 11, letterSpacing: 4, marginBottom: 26 }}>{label}</div>
      <div
        style={{
          width: 124,
          height: 124,
          borderRadius: "50%",
          background: `conic-gradient(${t.accentA} 0deg, ${t.accentB} ${deg * 0.5}deg, ${t.accentC} ${deg}deg, rgba(255,255,255,0.08) ${deg}deg)`,
          display: "grid",
          placeItems: "center",
          boxShadow: `0 0 18px ${t.panelGlow}`,
        }}
      >
        <div
          style={{
            width: 100,
            height: 100,
            borderRadius: "50%",
            background: "radial-gradient(circle at 35% 35%, #11192a 0%, #080d16 72%, #04070d 100%)",
            display: "grid",
            placeItems: "center",
            color: "#f6f8ff",
            fontSize: 18,
            fontWeight: 800,
            boxShadow: "inset 0 0 14px rgba(255,255,255,0.04)",
          }}
        >
          {Math.round(value)}
        </div>
      </div>
    </div>
  );
}

export default function BeatLevelPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const bassFilterRef = useRef<BiquadFilterNode | null>(null);
  const midFilterRef = useRef<BiquadFilterNode | null>(null);
  const trebleFilterRef = useRef<BiquadFilterNode | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const dataRef = useRef<Uint8Array | null>(null);
  const rafRef = useRef<number | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const title = "THE BOX";
  const [themeMode, setThemeMode] = useState<ThemeMode>("NEON");
  const [flashOn, setFlashOn] = useState(true);
  const [minimalMode, setMinimalMode] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [bass, setBass] = useState(0);
  const [mid, setMid] = useState(0);
  const [treble, setTreble] = useState(0);
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: BAR_COUNT }, (_, i) => 24 + ((i * 7) % 38)));
  const [peaks, setPeaks] = useState<number[]>(() => Array.from({ length: BAR_COUNT }, () => 18));
  const [leftLevel, setLeftLevel] = useState(31);
  const [rightLevel, setRightLevel] = useState(27);
  const [pulse, setPulse] = useState(1);
  const [flash, setFlash] = useState(0);
  const [shockwave, setShockwave] = useState(0);
  const [energyCore, setEnergyCore] = useState(0.22);
  const [glassSweep, setGlassSweep] = useState(-30);
  const [dropMode, setDropMode] = useState(0);
  const [idleBeat, setIdleBeat] = useState(0.18);

  // 🎥 RECORDING
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [bpm, setBpm] = useState<number | null>(null);
  const [detectingBpm, setDetectingBpm] = useState(false);
  const [dspOn, setDspOn] = useState(true);
  const [tapTimes, setTapTimes] = useState<number[]>([]);

  const t = THEMES[themeMode];

  const detectBpmFromAudio = async (file: File) => {
    try {
      setDetectingBpm(true);
      const arrayBuffer = await file.arrayBuffer();
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) { setBpm(null); setDetectingBpm(false); return; }

      const ctx = new Ctx();
      const buffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      await ctx.close?.();

      // 🔊 use mono mix (L+R) for stability
      const ch0 = buffer.getChannelData(0);
      const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
      const len = Math.min(ch0.length, ch1.length);
      const mono = new Float32Array(len);
      for (let i = 0; i < len; i++) mono[i] = (ch0[i] + ch1[i]) * 0.5;

      const sr = buffer.sampleRate;

      // ⚡ spectral flux (better onset detection)
      const win = 1024;
      const hop = 512;
      const flux: number[] = [];
      let prevEnergy = 0;

      for (let i = 0; i < mono.length - win; i += hop) {
        let energy = 0;
        for (let j = 0; j < win; j++) {
          const v = mono[i + j];
          energy += v * v;
        }
        energy = Math.sqrt(energy / win);
        const diff = Math.max(0, energy - prevEnergy);
        flux.push(diff);
        prevEnergy = energy;
      }

      // 🔎 dynamic threshold
      const avg = flux.reduce((a, b) => a + b, 0) / flux.length;
      const threshold = avg * 1.5;

      const peaks: number[] = [];
      for (let i = 1; i < flux.length - 1; i++) {
        if (flux[i] > threshold && flux[i] > flux[i - 1] && flux[i] > flux[i + 1]) {
          peaks.push((i * hop) / sr);
        }
      }

      if (peaks.length < 3) { setBpm(null); setDetectingBpm(false); return; }

      // 📊 interval histogram
      const hist = new Map<number, number>();
      for (let i = 1; i < peaks.length; i++) {
        const interval = peaks[i] - peaks[i - 1];
        if (interval < 0.2 || interval > 2) continue;

        let tempo = 60 / interval;
        while (tempo < 70) tempo *= 2;
        while (tempo > 180) tempo /= 2;

        const t = Math.round(tempo);
        hist.set(t, (hist.get(t) || 0) + 1);
      }

      const sorted = [...hist.entries()].sort((a, b) => b[1] - a[1]);
      const best = sorted[0]?.[0] ?? null;

      setBpm(best);
    } catch (err) {
      console.error("BPM detection failed", err);
      setBpm(null);
    } finally {
      setDetectingBpm(false);
    }
  };

  const setupAudio = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audioContextRef.current || audioContextRef.current.state === "closed") {
      audioContextRef.current = new AudioContext();
    }

    const ctx = audioContextRef.current;
    if (!ctx) return;

    if (!sourceRef.current) {
      sourceRef.current = ctx.createMediaElementSource(audio);
    }

    if (!analyserRef.current) {
      analyserRef.current = ctx.createAnalyser();
      analyserRef.current.fftSize = 256;
      analyserRef.current.smoothingTimeConstant = 0.82;
    }

    if (!bassFilterRef.current) {
      bassFilterRef.current = ctx.createBiquadFilter();
      bassFilterRef.current.type = "lowshelf";
      bassFilterRef.current.frequency.value = 200;
    }

    if (!midFilterRef.current) {
      midFilterRef.current = ctx.createBiquadFilter();
      midFilterRef.current.type = "peaking";
      midFilterRef.current.frequency.value = 1200;
      midFilterRef.current.Q.value = 1;
    }

    if (!trebleFilterRef.current) {
      trebleFilterRef.current = ctx.createBiquadFilter();
      trebleFilterRef.current.type = "highshelf";
      trebleFilterRef.current.frequency.value = 3200;
    }

    if (!compressorRef.current) {
      compressorRef.current = ctx.createDynamicsCompressor();
      compressorRef.current.threshold.value = -18;
      compressorRef.current.knee.value = 18;
      compressorRef.current.ratio.value = 3;
      compressorRef.current.attack.value = 0.003;
      compressorRef.current.release.value = 0.18;
    }

    if (!masterGainRef.current) {
      masterGainRef.current = ctx.createGain();
      masterGainRef.current.gain.value = 1.04;
    }

    try { sourceRef.current.disconnect(); } catch {}
    try { bassFilterRef.current.disconnect(); } catch {}
    try { midFilterRef.current.disconnect(); } catch {}
    try { trebleFilterRef.current.disconnect(); } catch {}
    try { compressorRef.current.disconnect(); } catch {}
    try { masterGainRef.current.disconnect(); } catch {}
    try { analyserRef.current.disconnect(); } catch {}

    sourceRef.current.connect(bassFilterRef.current);
    bassFilterRef.current.connect(midFilterRef.current);
    midFilterRef.current.connect(trebleFilterRef.current);
    trebleFilterRef.current.connect(compressorRef.current);
    compressorRef.current.connect(masterGainRef.current);
    masterGainRef.current.connect(analyserRef.current);
    analyserRef.current.connect(ctx.destination);

    dataRef.current = new Uint8Array(analyserRef.current.frequencyBinCount);

    if (ctx.state === "suspended") {
      await ctx.resume();
    }
  };

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    const bassGain = dspOn ? bass : 0;
    const midGain = dspOn ? mid : 0;
    const trebleGain = dspOn ? treble : 0;

    if (bassFilterRef.current) bassFilterRef.current.gain.value = bassGain;
    if (midFilterRef.current) midFilterRef.current.gain.value = midGain;
    if (trebleFilterRef.current) trebleFilterRef.current.gain.value = trebleGain;

    if (compressorRef.current) {
      compressorRef.current.threshold.value = dspOn ? -18 : 0;
      compressorRef.current.knee.value = dspOn ? 18 : 0;
      compressorRef.current.ratio.value = dspOn ? 3 : 1;
      compressorRef.current.attack.value = dspOn ? 0.003 : 0;
      compressorRef.current.release.value = dspOn ? 0.18 : 0;
    }

    if (masterGainRef.current) {
      const tonalBoost = Math.max(0, bassGain) * 0.004 + Math.max(0, midGain) * 0.002 + Math.max(0, trebleGain) * 0.002;
      masterGainRef.current.gain.value = dspOn ? 1.04 - tonalBoost : 1;
    }
  }, [bass, mid, treble, dspOn]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;

    const onLoaded = () => setDuration(a.duration || 0);
    const onTime = () => setTime(a.currentTime || 0);
    const onEnded = () => setPlaying(false);

    a.addEventListener("loadedmetadata", onLoaded);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("ended", onEnded);

    return () => {
      a.removeEventListener("loadedmetadata", onLoaded);
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("ended", onEnded);
    };
  }, [audioUrl]);

  useEffect(() => {
    if (playing) return;
    let raf = 0;
    const loop = () => {
      const now = performance.now() / 1000;
      setIdleBeat(0.16 + (Math.sin(now * 1.5) + 1) * 0.04);
      setGlassSweep((prev) => (prev > 130 ? -30 : prev + 0.18));
      setBars(Array.from({ length: BAR_COUNT }, (_, i) => 18 + Math.sin(now * 2.1 + i * 0.32) * 10 + Math.cos(now * 1.2 + i * 0.18) * 6));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => {
    if (!playing || !analyserRef.current || !dataRef.current) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      setPulse(1);
      setFlash(0);
      setShockwave(0);
      setDropMode(0);
      setEnergyCore(0.22);
      setPeaks(Array.from({ length: BAR_COUNT }, () => 18));
      setLeftLevel(31);
      setRightLevel(27);
      return;
    }

    const analyser = analyserRef.current;
    const data = dataRef.current;

    const animate = () => {
      if (!data) return;
      analyser.getByteFrequencyData(data as unknown as Uint8Array<ArrayBuffer>);

      const nextBars = Array.from({ length: BAR_COUNT }, (_, i) => {
        const start = Math.floor((i / BAR_COUNT) * data.length);
        const end = Math.max(start + 1, Math.floor(((i + 1) / BAR_COUNT) * data.length));
        let total = 0;
        for (let j = start; j < end; j++) total += data[j] || 0;
        const avg = total / (end - start);
        const bassWeight = 1.16 - (i / (BAR_COUNT - 1)) * 0.34;
        return 10 + (avg / 255) * 88 * bassWeight;
      });

      const left = nextBars.slice(0, BAR_COUNT / 2).reduce((a, b) => a + b, 0) / (BAR_COUNT / 2);
      const right = nextBars.slice(BAR_COUNT / 2).reduce((a, b) => a + b, 0) / (BAR_COUNT / 2);
      const bass = nextBars.slice(0, 8).reduce((a, b) => a + b, 0) / 8;
      const energy = nextBars.reduce((a, b) => a + b, 0) / nextBars.length;
      const dropHit = bass > 68 && energy > 40;

      setBars(nextBars);
      setPeaks((prev) => prev.map((p, i) => {
        const next = nextBars[i];
        return next > p ? next : Math.max(8, p - 1.2);
      }));
      setLeftLevel(left);
      setRightLevel(right);
      setPulse(1 + bass / 1500 + (dropHit ? 0.02 : 0));
      setEnergyCore(0.16 + bass / 180 + (dropHit ? 0.16 : 0));
      setGlassSweep((prev) => (prev > 130 ? -30 : prev + 0.9 + energy * 0.01));
      setDropMode((prev) => (dropHit ? 1 : prev * 0.9));

      if (bass > 62) {
        setShockwave(1);
        setFlash(1);
      } else {
        setShockwave((prev) => prev * 0.9);
        setFlash((prev) => prev * 0.85);
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing]);

  useEffect(() => {
    if (cameraOn && cameraVideoRef.current && cameraStreamRef.current) {
      cameraVideoRef.current.srcObject = cameraStreamRef.current;
      cameraVideoRef.current.play().catch(() => {});
    }
  }, [cameraOn]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const toggle = async () => {
    if (!audioRef.current || !audioUrl) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      await setupAudio();
      await audioRef.current.play();
      setPlaying(true);
    }
  };

  // 🎥 START RECORDING (screen + audio)
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const recorder = new MediaRecorder(stream);

      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "the-box-recording.webm";
        a.click();
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
    } catch (err) {
      console.error("Recording failed", err);
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 360 },
          facingMode: "user",
        },
        audio: false,
      });

      cameraStreamRef.current = stream;
      setCameraOn(true);
    } catch (err) {
      console.error("Camera failed", err);
    }
  };

  const stopCamera = () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraOn(false);
  };

  const tapBpm = () => {
    const now = performance.now();
    const next = [...tapTimes.filter((t) => now - t < 4000), now];
    setTapTimes(next);

    if (next.length >= 2) {
      const intervals: number[] = [];
      for (let i = 1; i < next.length; i++) {
        intervals.push(next[i] - next[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      if (avgInterval > 0) {
        let tempo = 60000 / avgInterval;
        while (tempo < 70) tempo *= 2;
        while (tempo > 180) tempo /= 2;
        setBpm(Math.round(tempo));
      }
    }
  };

  const halveBpm = () => {
    if (!bpm) return;
    setBpm(Math.max(35, Math.round(bpm / 2)));
  };

  const doubleBpm = () => {
    if (!bpm) return;
    setBpm(Math.min(360, Math.round(bpm * 2)));
  };

  const maxTime = useMemo(() => Math.max(duration, 1), [duration]);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: minimalMode
          ? `linear-gradient(180deg, ${t.bgTop} 0%, ${t.bgBottom} 100%)`
          : `radial-gradient(circle at 28% 10%, ${t.panelGlow}, transparent 24%), radial-gradient(circle at 72% 86%, rgba(${t.flash},0.10), transparent 22%), linear-gradient(180deg, ${t.bgTop} 0%, ${t.bgBottom} 100%)`,
        color: "white",
        padding: 24,
        fontFamily: "Inter, Arial, sans-serif",
        letterSpacing: 0.2,
      }}
    >
      {!minimalMode && (
        <>
          <div
            style={{
              position: "fixed",
              inset: 0,
              pointerEvents: "none",
              background: `radial-gradient(circle at center, rgba(${t.flash},${flashOn ? flash * 0.18 : 0}), transparent 56%)`,
              zIndex: 1,
            }}
          />
          <div
            style={{
              position: "fixed",
              left: "50%",
              top: "50%",
              width: `${180 + shockwave * 520}px`,
              height: `${180 + shockwave * 520}px`,
              transform: "translate(-50%, -50%)",
              borderRadius: "50%",
              border: `2px solid rgba(${t.flash},${shockwave * 0.16})`,
              boxShadow: `0 0 ${20 + shockwave * 28}px rgba(${t.flash},${shockwave * 0.16})`,
              pointerEvents: "none",
              zIndex: 1,
            }}
          />
        </>
      )}

      <style>{`@import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@600;800&display=swap');`}</style>

      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              background: `linear-gradient(135deg, ${t.accentA}, ${t.accentB})`,
              color: "#071018",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 900,
              boxShadow: `0 0 24px ${t.textGlow}`,
              fontFamily: "Orbitron, sans-serif",
            }}
          >
            BX
          </div>
          <div>
            <div style={{ fontSize: 11, opacity: 0.72, letterSpacing: 6, marginBottom: 4 }}>PLAYER</div>
            <div
              style={{
                fontFamily: "Orbitron, sans-serif",
                fontSize: 54,
                fontWeight: 800,
                letterSpacing: 2,
                background: `linear-gradient(90deg, ${t.accentA}, ${t.accentB})`,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                textShadow: `0 0 ${24 + energyCore * 60}px ${t.textGlow}, 0 0 ${8 + energyCore * 20}px ${t.accentB}`,
              }}
            >
              THE BOX
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1180, margin: "0 auto 18px auto", display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "center" }}>
        <button onClick={() => setFlashOn((v) => !v)} style={{ padding: "12px 18px", borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: flashOn ? `linear-gradient(135deg, ${t.accentB}, rgba(${t.flash},1))` : "rgba(255,255,255,0.05)", color: "white", fontWeight: 700, letterSpacing: 1, cursor: "pointer" }}>
          {flashOn ? "FLASH ON" : "FLASH OFF"}
        </button>
        <button onClick={() => setMinimalMode((v) => !v)} style={{ padding: "12px 18px", borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: minimalMode ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.05)", color: "white", fontWeight: 700, letterSpacing: 1, cursor: "pointer" }}>
          {minimalMode ? "MINIMAL ON" : "MINIMAL OFF"}
        </button>
        <button onClick={cameraOn ? stopCamera : startCamera} style={{ padding: "12px 18px", borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: cameraOn ? `linear-gradient(135deg, ${t.accentA}, ${t.accentB})` : "rgba(255,255,255,0.05)", color: cameraOn ? "#041018" : "white", fontWeight: 700, letterSpacing: 1, cursor: "pointer" }}>
          {cameraOn ? "CAM ON" : "CAM OFF"}
        </button>
        <button onClick={() => setDspOn((v) => !v)} style={{ padding: "12px 18px", borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: dspOn ? `linear-gradient(135deg, ${t.accentA}, ${t.accentB})` : "rgba(255,255,255,0.05)", color: dspOn ? "#041018" : "white", fontWeight: 700, letterSpacing: 1, cursor: "pointer" }}>
          {dspOn ? "DSP ON" : "DSP OFF"}
        </button>
        {(["NEON", "AMBER", "ICE"] as ThemeMode[]).map((mode) => (
          <button key={mode} onClick={() => setThemeMode(mode)} style={{ padding: "12px 18px", borderRadius: 16, border: "1px solid rgba(255,255,255,0.08)", background: themeMode === mode ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.05)", color: "white", fontWeight: 700, letterSpacing: 1, cursor: "pointer" }}>
            {mode}
          </button>
        ))}
        
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setAudioUrl(URL.createObjectURL(f));
              void detectBpmFromAudio(f);
            }
          }}
        />
      </div>

      <div
        style={{
          maxWidth: 1180,
          margin: "0 auto",
          padding: 24,
          borderRadius: 34,
          background: `linear-gradient(180deg, rgba(255,255,255,${minimalMode ? 0.03 : 0.055}), rgba(255,255,255,0.018))`,
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: `0 0 38px ${t.panelGlow}, inset 0 1px 0 rgba(255,255,255,0.05)`,
          backdropFilter: "blur(22px)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {!minimalMode && (
          <div
            style={{
              position: "absolute",
              top: -40,
              bottom: -40,
              left: `${glassSweep}%`,
              width: "18%",
              transform: "skewX(-18deg)",
              background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.02) 20%, rgba(255,255,255,0.14) 50%, rgba(255,255,255,0.02) 80%, transparent 100%)",
              filter: "blur(2px)",
              pointerEvents: "none",
            }}
          />
        )}

        <div style={{ display: "grid", gridTemplateColumns: "170px 1fr 170px", gap: 24, alignItems: "stretch" }}>
          {cameraOn && (
            <div
              style={{
                position: "absolute",
                right: 26,
                top: 26,
                width: 220,
                height: 124,
                borderRadius: 18,
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,0.12)",
                boxShadow: `0 0 22px ${t.panelGlow}, inset 0 1px 0 rgba(255,255,255,0.08)`,
                background: "rgba(0,0,0,0.35)",
                backdropFilter: "blur(10px)",
                zIndex: 3,
              }}
            >
              <video
                ref={cameraVideoRef}
                autoPlay
                muted
                playsInline
                style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 10,
                  top: 10,
                  padding: "5px 8px",
                  borderRadius: 999,
                  background: "rgba(255,0,0,0.85)",
                  color: "white",
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: 1.5,
                }}
              >
                LIVE CAM
              </div>
            </div>
          )}
          <RingMeter label="LEFT" value={leftLevel} theme={themeMode} />

          <div>
            <div
              style={{
                height: 255,
                borderRadius: 32,
                marginBottom: 24,
                position: "relative",
                overflow: "hidden",
                transform: `scale(${playing ? pulse : 1 + idleBeat * 0.02})`,
                transition: "transform 70ms linear",
                background: `radial-gradient(circle at center, rgba(${t.flash},${minimalMode ? 0.05 : 0.05 + energyCore * 0.08}) 0%, rgba(12,18,34,0.95) 45%, rgba(4,7,12,1) 100%)`,
                border: "1px solid rgba(255,255,255,0.08)",
                boxShadow: `0 0 ${18 + dropMode * 24}px ${t.panelGlow}`,
              }}
            >
              {!minimalMode && (
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: `${220 + energyCore * 180}px`,
                    height: `${220 + energyCore * 180}px`,
                    transform: "translate(-50%, -50%)",
                    borderRadius: "50%",
                    background: themeMode === "AMBER"
                      ? `radial-gradient(circle, rgba(255,170,90,${0.05 + energyCore * 0.1}) 0%, rgba(255,120,40,${0.08 + energyCore * 0.12}) 24%, rgba(255,220,140,${0.08 + energyCore * 0.1}) 40%, transparent 72%)`
                      : themeMode === "ICE"
                      ? `radial-gradient(circle, rgba(220,250,255,${0.08 + energyCore * 0.12}) 0%, rgba(120,230,255,${0.1 + energyCore * 0.12}) 24%, rgba(170,255,240,${0.08 + energyCore * 0.08}) 40%, transparent 72%)`
                      : `radial-gradient(circle, rgba(220,245,255,${0.08 + energyCore * 0.12}) 0%, rgba(110,170,255,${0.14 + energyCore * 0.14}) 18%, rgba(95,225,255,${0.12 + energyCore * 0.12}) 32%, rgba(180,245,255,${0.1 + energyCore * 0.08}) 44%, transparent 72%)`,
                    filter: "blur(10px)",
                  }}
                />
              )}
              <div style={{ position: "absolute", inset: 22, borderRadius: 26, border: "1px solid rgba(255,255,255,0.06)" }} />
              {!minimalMode && themeMode === "NEON" && (
                <>
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      bottom: -8,
                      width: 300,
                      height: 300,
                      transform: "translateX(-50%)",
                      borderRadius: "50%",
                      background: `radial-gradient(circle, rgba(245,250,255,0.95) 0%, rgba(140,210,255,0.95) 10%, rgba(90,150,255,0.8) 22%, rgba(70,220,255,0.45) 38%, rgba(70,120,255,0.18) 54%, transparent 72%)`,
                      filter: "blur(6px)",
                      opacity: 0.9,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      bottom: 56,
                      width: 190,
                      height: 190,
                      transform: "translateX(-50%)",
                      borderRadius: "50%",
                      background: `radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(160,235,255,0.9) 16%, rgba(100,165,255,0.75) 32%, rgba(80,110,255,0.22) 55%, transparent 74%)`,
                      boxShadow: "0 0 60px rgba(120,180,255,0.45)",
                      opacity: 0.95,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      bottom: 132,
                      width: 16,
                      height: 110,
                      transform: "translateX(-50%)",
                      background: "linear-gradient(180deg, rgba(255,255,255,0.8), rgba(120,210,255,0.12), transparent)",
                      filter: "blur(3px)",
                      opacity: 0.75,
                    }}
                  />
                </>
              )}
              <div style={{ position: "absolute", left: 0, right: 0, top: "50%", transform: "translateY(-50%)", textAlign: "center", padding: "0 30px" }}>
                <div style={{ fontSize: 14, letterSpacing: 6, opacity: 0.62, marginBottom: 10 }}>BEAT MODE</div>
                <div
                  style={{
                    fontFamily: "Orbitron, sans-serif",
                    fontSize: 42,
                    fontWeight: 800,
                    letterSpacing: 2,
                    lineHeight: 1.05,
                    background: `linear-gradient(90deg, ${t.accentA}, ${t.accentB})`,
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    textShadow: `0 0 ${20 + energyCore * 50}px ${t.textGlow}, 0 0 ${6 + energyCore * 18}px ${t.accentA}`,
                    marginBottom: 10,
                  }}
                >
                  {title}
                </div>
                <div style={{ fontSize: 12, fontWeight: 600, opacity: 0.6, letterSpacing: 3 }}>
                  AUDIO VISUALIZER
                </div>
              </div>
            </div>

            <div
              style={{
                height: 285,
                borderRadius: 26,
                background: `linear-gradient(180deg, rgba(5,10,20,${0.92 - dropMode * 0.08}), rgba(2,5,10,1))`,
                border: "1px solid rgba(255,255,255,0.08)",
                padding: 18,
                display: "flex",
                alignItems: "flex-end",
                gap: 5,
                position: "relative",
                overflow: "hidden",
                boxShadow: `inset 0 0 40px rgba(0,0,0,0.35)`
              }}
            >
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(255,255,255,0.04), transparent 30%, transparent 70%, rgba(255,255,255,0.02))", pointerEvents: "none" }} />
              {bars.map((h, i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: `${Math.max(8, h)}%`,
                    borderRadius: 999,
                    background: `linear-gradient(180deg, ${t.accentA} 0%, ${t.accentB} 54%, ${t.accentC} 100%)`,
                    boxShadow: minimalMode ? "none" : `0 0 12px ${t.panelGlow}`,
                    position: "relative",
                    transition: "height 0.04s linear",
                  }}
                >
                  {!minimalMode && (
                    <div
                      style={{
                        position: "absolute",
                        left: "50%",
                        transform: "translateX(-50%)",
                        bottom: `${Math.max(10, peaks[i])}%`,
                        width: "84%",
                        height: 4,
                        borderRadius: 999,
                        background: "rgba(255,245,215,0.95)",
                        boxShadow: "0 0 8px rgba(255,220,140,0.35)",
                      }}
                    />
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18, fontSize: 24, fontWeight: 700, alignItems: "center" }}>
              <span>{fmt(time)}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700, opacity: 0.82, letterSpacing: 2 }}>
                <button
                  onClick={tapBpm}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 999,
                    border: "1px solid rgba(255,255,255,0.12)",
                    background: "rgba(255,255,255,0.06)",
                    color: "white",
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: 1,
                    cursor: "pointer",
                  }}
                >
                  TAP
                </button>
                <button
                  onClick={halveBpm}
                  disabled={!bpm}
                  style={{
                    padding: "5px 8px",
                    borderRadius: 999,
                    border: "1px solid rgba(255,255,255,0.12)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: bpm ? "pointer" : "not-allowed",
                    opacity: bpm ? 1 : 0.45,
                  }}
                >
                  ÷2
                </button>
                <span>
                  {detectingBpm ? "DETECTING BPM..." : bpm ? `${bpm} BPM` : "BPM --"}
                </span>
                <button
                  onClick={doubleBpm}
                  disabled={!bpm}
                  style={{
                    padding: "5px 8px",
                    borderRadius: 999,
                    border: "1px solid rgba(255,255,255,0.12)",
                    background: "rgba(255,255,255,0.05)",
                    color: "white",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: bpm ? "pointer" : "not-allowed",
                    opacity: bpm ? 1 : 0.45,
                  }}
                >
                  ×2
                </button>
              </span>
              <span>{fmt(duration)}</span>
            </div>

            <input
              type="range"
              min={0}
              max={maxTime}
              step={0.01}
              value={time}
              onChange={(e) => {
                const next = Number(e.target.value);
                if (!audioRef.current) return;
                audioRef.current.currentTime = next;
                setTime(next);
              }}
              style={{ width: "100%", marginTop: 10, marginBottom: 16 }}
            />

            <div style={{ display: "flex", justifyContent: "center", marginTop: 8, marginBottom: 16 }}>
              <button
                onClick={toggle}
                disabled={!audioUrl}
                style={{
                  width: 92,
                  height: 92,
                  borderRadius: "50%",
                  border: "none",
                  background: `radial-gradient(circle at 35% 35%, ${t.accentA}, ${t.accentB})`,
                  color: "#05101a",
                  fontWeight: 900,
                  letterSpacing: 1,
                  boxShadow: `0 0 30px ${t.panelGlow}`,
                  cursor: audioUrl ? "pointer" : "not-allowed",
                }}
              >
                {playing ? "PAUSE" : "PLAY"}
              </button>

              {/* 🎥 RECORD BUTTON */}
              <button
                onClick={recording ? stopRecording : startRecording}
                style={{
                  width: 92,
                  height: 92,
                  borderRadius: "50%",
                  border: "none",
                  marginLeft: 16,
                  background: recording
                    ? "radial-gradient(circle, #ff3b3b, #ff0000)"
                    : "radial-gradient(circle, #22d3ee, #6366f1)",
                  color: "white",
                  fontWeight: 900,
                  letterSpacing: 1,
                  boxShadow: "0 0 30px rgba(255,0,0,0.4)",
                  cursor: "pointer",
                }}
              >
                {recording ? "STOP" : "REC"}
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 16, alignItems: "center", marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 11, opacity: 0.72, letterSpacing: 3, marginBottom: 8 }}>MASTER VOLUME</div>
                <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(e) => setVolume(Number(e.target.value))} style={{ width: "100%" }} />
              </div>
              <div style={{ fontSize: 30, fontWeight: 800 }}>{Math.round(volume * 100)}</div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, alignItems: "start" }}>
              <div>
                <div style={{ fontSize: 11, opacity: 0.72, letterSpacing: 3, marginBottom: 8 }}>BASS</div>
                <input type="range" min={-20} max={20} step={1} value={bass} onChange={(e) => setBass(Number(e.target.value))} style={{ width: "100%" }} />
                <div style={{ marginTop: 6, fontSize: 12, opacity: 0.75 }}>{bass > 0 ? `+${bass}` : bass}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, opacity: 0.72, letterSpacing: 3, marginBottom: 8 }}>MID</div>
                <input type="range" min={-20} max={20} step={1} value={mid} onChange={(e) => setMid(Number(e.target.value))} style={{ width: "100%" }} />
                <div style={{ marginTop: 6, fontSize: 12, opacity: 0.75 }}>{mid > 0 ? `+${mid}` : mid}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, opacity: 0.72, letterSpacing: 3, marginBottom: 8 }}>TREBLE</div>
                <input type="range" min={-20} max={20} step={1} value={treble} onChange={(e) => setTreble(Number(e.target.value))} style={{ width: "100%" }} />
                <div style={{ marginTop: 6, fontSize: 12, opacity: 0.75 }}>{treble > 0 ? `+${treble}` : treble}</div>
              </div>
            </div>
          </div>

          <RingMeter label="RIGHT" value={rightLevel} theme={themeMode} />
        </div>
      </div>

      <audio ref={audioRef} src={audioUrl ?? undefined} />

      <div style={{ textAlign: "center", marginTop: 22, opacity: 0.66, fontFamily: "Orbitron, sans-serif", letterSpacing: 2 }}>
        BY BEAT DOCTA
      </div>
    </div>
  );
}
