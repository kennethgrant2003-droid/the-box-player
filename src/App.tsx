import { useEffect, useMemo, useRef, useState } from "react";

type ThemeMode = "NEON" | "AMBER" | "ICE";

const BAR_COUNT = 56;

const THEMES: Record<ThemeMode, {
  bgTop: string;
  bgBottom: string;
  accentA: string;
  accentB: string;
  accentC: string;
  ringA: string;
  ringB: string;
  ringC: string;
  titleGradient: string;
  flash: string;
}> = {
  NEON: {
    bgTop: "#0b0d14",
    bgBottom: "#06070b",
    accentA: "#aebaff",
    accentB: "#2bd6ff",
    accentC: "#83f8c8",
    ringA: "#6f7cff",
    ringB: "#2bd6ff",
    ringC: "#9cff7d",
    titleGradient: "linear-gradient(90deg,#aebaff,#6f7cff,#2bd6ff)",
    flash: "255,120,0",
  },
  AMBER: {
    bgTop: "#140d08",
    bgBottom: "#080503",
    accentA: "#ffd7a1",
    accentB: "#ff9b2f",
    accentC: "#ffd36b",
    ringA: "#ffb347",
    ringB: "#ff7a1a",
    ringC: "#ffd36b",
    titleGradient: "linear-gradient(90deg,#ffe0b0,#ffb347,#ff7a1a)",
    flash: "255,126,32",
  },
  ICE: {
    bgTop: "#081018",
    bgBottom: "#04080d",
    accentA: "#d9f6ff",
    accentB: "#7ae2ff",
    accentC: "#b5ffe8",
    ringA: "#9fe8ff",
    ringB: "#4bcfff",
    ringC: "#b8fff0",
    titleGradient: "linear-gradient(90deg,#e4fbff,#9fe8ff,#4bcfff)",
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

function RingMeter({ label, value, colorShift = 0, theme }: { label: string; value: number; colorShift?: number; theme: ThemeMode }) {
  const deg = Math.max(0, Math.min(100, value)) * 3.6;
  const t = THEMES[theme];
  return (
    <div
      style={{
        borderRadius: 28,
        padding: 18,
        background: "linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.018))",
        border: "1px solid rgba(255,255,255,0.06)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div style={{ color: "#b7bdcc", fontSize: 11, letterSpacing: 3, marginBottom: 14, textAlign: "center" }}>{label}</div>
      <div
        style={{
          width: 112,
          height: 112,
          margin: "0 auto",
          borderRadius: "50%",
          background: `conic-gradient(${t.ringA} 0deg, ${t.ringB} ${deg * 0.5}deg, ${t.ringC} ${deg}deg, rgba(255,255,255,0.06) ${deg}deg)`,
          display: "grid",
          placeItems: "center",
          boxShadow: `0 0 20px rgba(55,140,255,${0.1 + colorShift * 0.002})`,
        }}
      >
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: "50%",
            background: "radial-gradient(circle at 30% 30%, #141927 0%, #090c14 72%, #05070c 100%)",
            display: "grid",
            placeItems: "center",
            color: "#f6f8ff",
            fontWeight: 800,
            fontSize: 21,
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
  const dataRef = useRef<Uint8Array | null>(null);
  const rafRef = useRef<number | null>(null);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("THE BOX");
  const [themeMode, setThemeMode] = useState<ThemeMode>("NEON");
  const [minimalMode, setMinimalMode] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: BAR_COUNT }, (_, i) => 18 + ((i * 7) % 26)));
  const [leftLevel, setLeftLevel] = useState(26);
  const [rightLevel, setRightLevel] = useState(34);
  const [pulse, setPulse] = useState(1);
  const [glow, setGlow] = useState(0.35);
  const [headlineGlow, setHeadlineGlow] = useState(0.15);
  const [brandGlow, setBrandGlow] = useState(0.18);
  const [colorShift, setColorShift] = useState(0);
  const [backgroundDrift, setBackgroundDrift] = useState({ x: 18, y: 16, x2: 82, y2: 84 });
  const [flash, setFlash] = useState(0);
  const [flashOn, setFlashOn] = useState(true);
  const [shockwave, setShockwave] = useState(0);
  const [peaks, setPeaks] = useState<number[]>(() => Array.from({ length: BAR_COUNT }, () => 14));
  const [glassSweep, setGlassSweep] = useState(-25);
  const [energyCore, setEnergyCore] = useState(0.2);
  const [dropMode, setDropMode] = useState(0);
  const [impactFreeze, setImpactFreeze] = useState(0);
  const [idleGlow, setIdleGlow] = useState(0.18);

  const t = THEMES[themeMode];

  const setupAudio = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audioContextRef.current || audioContextRef.current.state === "closed") {
      audioContextRef.current = new window.AudioContext();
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

    try { sourceRef.current.disconnect(); } catch {}
    try { analyserRef.current.disconnect(); } catch {}

    sourceRef.current.connect(analyserRef.current);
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
      setIdleGlow(0.16 + (Math.sin(now * 1.4) + 1) * 0.04);
      setGlassSweep((prev) => (prev > 130 ? -30 : prev + 0.18));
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
      setGlow(0.35);
      setHeadlineGlow(0.15);
      setBrandGlow(0.18);
      setColorShift(0);
      setFlash(0);
      setShockwave(0);
      setGlassSweep(-25);
      setEnergyCore(0.2);
      setDropMode(0);
      setImpactFreeze(0);
      setBars(Array.from({ length: BAR_COUNT }, (_, i) => 18 + ((i * 7) % 26)));
      setPeaks(Array.from({ length: BAR_COUNT }, () => 14));
      return;
    }

    const analyser = analyserRef.current;
    const data = dataRef.current;
    if (!data) return;

    const animate = () => {
      analyser.getByteFrequencyData(data as unknown as Uint8Array<ArrayBuffer>);

      const nextBars = Array.from({ length: BAR_COUNT }, (_, i) => {
        const start = Math.floor((i / BAR_COUNT) * data.length);
        const end = Math.max(start + 1, Math.floor(((i + 1) / BAR_COUNT) * data.length));
        let total = 0;
        for (let j = start; j < end; j++) total += data[j] || 0;
        const avg = total / (end - start);
        const bassWeight = 1.18 - (i / (BAR_COUNT - 1)) * 0.34;
        return 10 + (avg / 255) * 88 * bassWeight;
      });

      const left = nextBars.slice(0, 28).reduce((a, b) => a + b, 0) / 28;
      const right = nextBars.slice(28).reduce((a, b) => a + b, 0) / 28;
      const bass = nextBars.slice(0, 8).reduce((a, b) => a + b, 0) / 8;
      const energy = nextBars.reduce((a, b) => a + b, 0) / nextBars.length;
      const dropHit = bass > 72 && energy > 42;

      setBars(nextBars);
      setPeaks((prev) => prev.map((p, i) => {
        const next = nextBars[i];
        return next > p ? next : Math.max(8, p - 1.35);
      }));
      setLeftLevel(left);
      setRightLevel(right);
      setPulse(1 + bass / 1300 + (dropHit ? 0.022 : 0));
      setGlow(0.22 + bass / 130 + (dropHit ? 0.12 : 0));
      setHeadlineGlow(0.08 + energy / 320 + (dropHit ? 0.08 : 0));
      setBrandGlow(0.12 + bass / 260 + (dropHit ? 0.08 : 0));
      setEnergyCore(0.16 + bass / 180 + (dropHit ? 0.2 : 0));
      setColorShift(Math.min(80, energy * 0.55 + (dropHit ? 10 : 0)));
      setBackgroundDrift({
        x: 18 + bass * 0.08,
        y: 16 + energy * 0.05,
        x2: 82 - bass * 0.06,
        y2: 84 - energy * 0.04,
      });
      setGlassSweep((prev) => (prev > 130 ? -30 : prev + 0.85 + energy * 0.01));
      setDropMode((prev) => (dropHit ? 1 : prev * 0.9));
      setImpactFreeze((prev) => (dropHit ? 1 : prev * 0.82));

      if (bass > 65) {
        setFlash(1);
        setShockwave(1);
      } else {
        setFlash((prev) => prev * 0.85);
        setShockwave((prev) => prev * 0.9);
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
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

  const maxTime = useMemo(() => Math.max(duration, 1), [duration]);

  const rootBackground = minimalMode
    ? `linear-gradient(180deg, ${t.bgTop} 0%, ${t.bgBottom} 100%)`
    : `radial-gradient(circle at ${backgroundDrift.x}% ${backgroundDrift.y}%, rgba(${themeMode === "AMBER" ? "255,140,40" : themeMode === "ICE" ? "120,220,255" : `${80 + Math.round(colorShift)},120,255`},${0.14 + dropMode * 0.12}) , transparent 26%), radial-gradient(circle at ${backgroundDrift.x2}% ${backgroundDrift.y2}%, rgba(${themeMode === "AMBER" ? "255,180,80" : themeMode === "ICE" ? "150,240,255" : "43,214,255"},${0.12 + dropMode * 0.1}), transparent 28%), linear-gradient(180deg, ${t.bgTop} 0%, ${t.bgBottom} 100%)`;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: rootBackground,
        color: "white",
        padding: 24,
        fontFamily: "Inter, Arial, sans-serif",
        letterSpacing: 0.2,
        transform: `scale(${1 - impactFreeze * 0.006})`,
        transition: impactFreeze > 0.2 ? "none" : "transform 0.08s linear",
      }}
    >
      <div
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          background: `radial-gradient(circle at center, rgba(${t.flash},${flash * 0.25}), transparent 60%)`,
          opacity: flashOn && !minimalMode ? flash : 0,
          transition: "opacity 0.08s linear",
          zIndex: 1,
        }}
      />

      <div
        style={{
          position: "fixed",
          left: "50%",
          top: "50%",
          width: `${140 + shockwave * 520}px`,
          height: `${140 + shockwave * 520}px`,
          transform: "translate(-50%, -50%)",
          borderRadius: "50%",
          border: `2px solid rgba(${t.flash},${shockwave * 0.22})`,
          boxShadow: `0 0 ${18 + shockwave * 24}px rgba(${t.flash},${shockwave * 0.18})`,
          pointerEvents: "none",
          zIndex: 1,
          opacity: minimalMode ? 0 : 1,
        }}
      />

      <style>{`@import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@600;800&display=swap');`}</style>

      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: `linear-gradient(135deg,${t.accentA},${t.accentB})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 900,
              color: "#0b0d14",
              boxShadow: `0 0 ${10 + brandGlow * 26}px rgba(111,124,255,${0.24 + brandGlow * 0.45})`,
              fontFamily: "Orbitron, sans-serif",
              transform: `scale(${1 + brandGlow * 0.04})`,
            }}
          >
            BX
          </div>

          <div>
            <div style={{ color: "#8f98aa", letterSpacing: 4, fontSize: 11, marginBottom: 2 }}>
              PLAYER
            </div>
            <div
              style={{
                fontSize: 44,
                fontWeight: 800,
                fontFamily: "Orbitron, sans-serif",
                letterSpacing: 2,
                background: t.titleGradient,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                textShadow: `0 0 ${10 + brandGlow * 34}px rgba(111,124,255,${0.18 + brandGlow * 0.5})`,
              }}
            >
              THE BOX
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1160, margin: "0 auto 18px auto", display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <button
          onClick={() => setFlashOn((v) => !v)}
          style={{
            padding: "10px 14px",
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.1)",
            background: flashOn ? `linear-gradient(135deg,${t.accentB},${themeMode === "AMBER" ? "#ff4d00" : themeMode === "ICE" ? "#4bcfff" : "#ff4d00"})` : "rgba(255,255,255,0.05)",
            color: "white",
            fontWeight: 700,
            letterSpacing: 1,
            cursor: "pointer",
          }}
        >
          {flashOn ? "FLASH ON" : "FLASH OFF"}
        </button>

        <button
          onClick={() => setMinimalMode((v) => !v)}
          style={{
            padding: "10px 14px",
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.1)",
            background: minimalMode ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.05)",
            color: "white",
            fontWeight: 700,
            letterSpacing: 1,
            cursor: "pointer",
          }}
        >
          {minimalMode ? "MINIMAL ON" : "MINIMAL OFF"}
        </button>

        {(["NEON", "AMBER", "ICE"] as ThemeMode[]).map((mode) => (
          <button
            key={mode}
            onClick={() => setThemeMode(mode)}
            style={{
              padding: "10px 12px",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.1)",
              background: themeMode === mode ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.05)",
              color: "white",
              fontWeight: 700,
              letterSpacing: 1,
              cursor: "pointer",
            }}
          >
            {mode}
          </button>
        ))}

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value.toUpperCase())}
          placeholder="Beat title"
          style={{
            flex: 1,
            minWidth: 220,
            padding: 14,
            borderRadius: 14,
            border: "1px solid rgba(255,255,255,0.08)",
            background: "rgba(255,255,255,0.03)",
            color: "white",
            backdropFilter: "blur(10px)",
          }}
        />
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setAudioUrl(URL.createObjectURL(f));
            if (title === "MY BEAT") setTitle(f.name.replace(/\.[^/.]+$/, "").toUpperCase());
            setPlaying(false);
            setTime(0);
          }}
          style={{ flex: 1, minWidth: 220 }}
        />
      </div>

      <div
        style={{
          maxWidth: 1160,
          margin: "0 auto",
          borderRadius: 28,
          padding: 22,
          background: `linear-gradient(180deg, rgba(255,255,255,${minimalMode ? 0.025 : 0.04 + dropMode * 0.02}), rgba(255,255,255,0.015))`,
          border: "1px solid rgba(255,255,255,0.06)",
          boxShadow: `0 18px 56px rgba(0,0,0,0.45), 0 0 ${10 + dropMode * 30}px rgba(${t.flash},${minimalMode ? 0 : dropMode * 0.16}), inset 0 1px 0 rgba(255,255,255,0.05)`,
          backdropFilter: "blur(20px)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {!minimalMode && (
          <>
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at top left, rgba(111,124,255,0.12), transparent 28%), radial-gradient(circle at bottom right, rgba(43,214,255,0.08), transparent 30%)", pointerEvents: "none" }} />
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
                opacity: 0.7,
              }}
            />
          </>
        )}

        <div style={{ position: "relative", display: "grid", gridTemplateColumns: "148px 1fr 148px", gap: 18, alignItems: "stretch" }}>
          <RingMeter label="LEFT" value={leftLevel} colorShift={colorShift} theme={themeMode} />

          <div>
            <div
              style={{
                height: 220,
                borderRadius: 28,
                marginBottom: 18,
                position: "relative",
                overflow: "hidden",
                transform: `scale(${pulse + (playing ? 0 : idleGlow * 0.015)})`,
                transition: "transform 70ms linear",
                background: `radial-gradient(circle at top, ${themeMode === "AMBER" ? `rgba(255,150,60,${minimalMode ? 0.06 : 0.16})` : themeMode === "ICE" ? `rgba(120,220,255,${minimalMode ? 0.06 : 0.16})` : `hsla(${225 + colorShift * 0.4}, 90%, 72%, ${minimalMode ? 0.06 : 0.16})`} 0%, rgba(14,18,28,0.96) 42%, rgba(6,8,12,1) 100%)`,
                border: "1px solid rgba(255,255,255,0.08)",
                boxShadow: `0 0 ${16 + glow * 16}px rgba(${themeMode === "AMBER" ? "255,150,60" : themeMode === "ICE" ? "120,220,255" : "76,120,255"},${minimalMode ? 0.06 : 0.12 + glow * 0.12}), inset 0 0 26px rgba(255,255,255,0.025)`,
              }}
            >
              {!minimalMode && (
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: `${160 + energyCore * 180}px`,
                    height: `${160 + energyCore * 180}px`,
                    transform: "translate(-50%, -50%)",
                    borderRadius: "50%",
                    background: themeMode === "AMBER"
                      ? `radial-gradient(circle, rgba(255,160,60,${0.08 + energyCore * 0.14}) 0%, rgba(255,110,30,${0.08 + energyCore * 0.12}) 40%, transparent 72%)`
                      : themeMode === "ICE"
                      ? `radial-gradient(circle, rgba(180,245,255,${0.08 + energyCore * 0.14}) 0%, rgba(90,220,255,${0.08 + energyCore * 0.12}) 40%, transparent 72%)`
                      : `radial-gradient(circle, rgba(255,150,60,${0.06 + energyCore * 0.12}) 0%, rgba(111,124,255,${0.08 + energyCore * 0.12}) 36%, transparent 72%)`,
                    filter: "blur(10px)",
                    pointerEvents: "none",
                  }}
                />
              )}
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, rgba(255,255,255,0.12), transparent 28%, transparent 72%, rgba(255,255,255,0.05))", pointerEvents: "none", opacity: minimalMode ? 0.4 : 1 }} />
              <div style={{ position: "absolute", inset: 18, borderRadius: 22, border: "1px solid rgba(255,255,255,0.06)" }} />
              <div style={{ position: "absolute", left: 0, right: 0, top: "50%", transform: "translateY(-50%)", textAlign: "center", padding: "0 28px" }}>
                <div style={{ color: "#c7cfde", fontSize: 12, letterSpacing: 4, opacity: 0.72, marginBottom: 10 }}>BEAT MODE</div>
                <div style={{ color: "#f5f8ff", fontSize: 48, fontWeight: 800, lineHeight: 0.98, textShadow: `0 0 ${10 + headlineGlow * 18}px rgba(${themeMode === "AMBER" ? "255,150,60" : themeMode === "ICE" ? "120,220,255" : "102,140,255"},${headlineGlow * 0.8})` }}>{title}</div>
                <div style={{ marginTop: 14, color: "#8f98aa", fontSize: 11, letterSpacing: 3 }}>AUDIO-REACTIVE VISUAL EXPERIENCE</div>
              </div>
            </div>

            <div
              style={{
                height: 180,
                borderRadius: 20,
                background: `linear-gradient(180deg, rgba(10,12,18,${0.94 - dropMode * 0.08}), rgba(5,7,11,1))`,
                border: "1px solid rgba(255,255,255,0.08)",
                padding: 18,
                display: "flex",
                alignItems: "end",
                gap: 4,
                marginBottom: 18,
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(255,255,255,0.04), transparent 30%, transparent 70%, rgba(255,255,255,0.02))", pointerEvents: "none", opacity: minimalMode ? 0.4 : 1 }} />
              {bars.map((h, i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: `${Math.max(10, h)}%`,
                    borderRadius: 999,
                    background: `linear-gradient(180deg, ${t.accentA} 0%, ${t.accentB} 46%, ${t.accentC} 100%)`,
                    boxShadow: minimalMode ? "none" : `0 0 10px rgba(${themeMode === "AMBER" ? "255,160,60" : themeMode === "ICE" ? "120,220,255" : "65,215,255"},0.12)`,
                    transition: "height 0.01s linear, transform 0.08s linear",
                    position: "relative",
                    transform: `scaleX(${1 + dropMode * 0.045})`,
                  }}
                >
                  {!minimalMode && (
                    <div
                      style={{
                        position: "absolute",
                        left: "50%",
                        transform: "translateX(-50%)",
                        bottom: `${Math.max(10, peaks[i])}%`,
                        width: "85%",
                        height: 4,
                        borderRadius: 999,
                        background: "rgba(255,245,210,0.95)",
                        boxShadow: "0 0 8px rgba(255,210,120,0.35)",
                      }}
                    />
                  )}
                  {!minimalMode && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: 999,
                        background: "linear-gradient(180deg, rgba(255,255,255,0.12), transparent 45%)",
                        filter: "blur(1px)",
                        opacity: 0.4,
                      }}
                    />
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", color: "#eef3ff", fontSize: 20, fontWeight: 700, marginBottom: 12 }}>
              <span>{fmt(time)}</span>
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
              style={{ width: "100%", marginBottom: 20 }}
            />

            <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
              <button
                onClick={toggle}
                disabled={!audioUrl}
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: "50%",
                  border: "1px solid rgba(255,255,255,0.1)",
                  background: `radial-gradient(circle at 50% 18%, ${t.accentA} 0%, ${t.accentB} 34%, ${t.accentC} 100%)`,
                  color: "white",
                  fontSize: 18,
                  fontWeight: 800,
                  letterSpacing: 1,
                  cursor: audioUrl ? "pointer" : "not-allowed",
                  boxShadow: `0 0 ${24 + dropMode * 12}px rgba(${themeMode === "AMBER" ? "255,140,40" : themeMode === "ICE" ? "120,220,255" : "76,120,255"},${0.24 + dropMode * 0.14}), inset 0 0 18px rgba(255,255,255,0.14)`,
                  opacity: audioUrl ? 1 : 0.45,
                  transform: `scale(${1 + (playing ? (minimalMode ? 0.015 : brandGlow * 0.03) : 0)})`,
                }}
              >
                {playing ? "PAUSE" : "PLAY"}
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 16, alignItems: "center" }}>
              <div>
                <label style={{ display: "block", color: "#aeb6c9", marginBottom: 8, letterSpacing: 2, fontSize: 11 }}>MASTER VOLUME</label>
                <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(e) => setVolume(Number(e.target.value))} style={{ width: "100%" }} />
              </div>
              <div style={{ color: "#fff", fontSize: 28, fontWeight: 800, minWidth: 70, textAlign: "right" }}>{Math.round(volume * 100)}</div>
            </div>
          </div>

          <RingMeter label="RIGHT" value={rightLevel} colorShift={colorShift} theme={themeMode} />
        </div>
      </div>

      <audio ref={audioRef} src={audioUrl ?? undefined} />

      <div style={{ textAlign: "center", marginTop: 24 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: `linear-gradient(135deg,${t.accentA},${t.accentB})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 900,
              color: "#0b0d14",
              fontSize: 12,
              boxShadow: `0 0 ${8 + brandGlow * 18}px rgba(111,124,255,${0.2 + brandGlow * 0.4})`,
              fontFamily: "Orbitron, sans-serif",
              transform: `scale(${1 + brandGlow * 0.03})`,
            }}
          >
            BD
          </div>
          <div
            style={{
              fontFamily: "Orbitron, sans-serif",
              fontSize: 12,
              letterSpacing: 2,
              color: "#8f98aa",
              textShadow: `0 0 ${6 + brandGlow * 16}px rgba(111,124,255,${0.16 + brandGlow * 0.34})`,
            }}
          >
            BY BEAT DOCTA
          </div>
        </div>
      </div>
    </div>
  );
}
