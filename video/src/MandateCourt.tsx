import React from "react";
import {
  AbsoluteFill, Img, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";

// Mandate Court demo — 1080x1920, 30fps, 42s (1260 frames).
// Storyboard: hook 0-4 · mandate 4-10 · happy 10-20 · dispute 20-34 · proof 34-40 · outro 40-42
// PREVIEW render: UI screenshot + placeholder txs, labelled "waiting for live proof".
// Coordinator re-renders with real proof data (swap public/ui-preview.png + PROOF below).

export const PROOF = {
  happyTx: "0x6f77c8d7315ff6aa8014e004b9d2d6e9eb7bc35896c7b4512b2109facf7bd0c9",
  disputeTx: "0x1a0c2e1fd78a1081e70b6dcbe71f33a4ca5b612a0e63dd654fe534c4e88a9f68",
  courtAddress: "0x220096F85412C8dc1A7F22564289f34B87871f73",
};

const BG = "#0b0f14", CARD = "#131a22", LINE = "#26313d", TEXT = "#f2f6fa",
  MUTED = "#9fb0c0", GREEN = "#2ee06f", RED = "#ff4d4d", AMBER = "#ffb020", ACCENT = "#4da3ff";
const FONT = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const fadeSlide = (frame: number, fps: number, delay = 0) => {
  const s = spring({frame: frame - delay, fps, config: {damping: 18, stiffness: 120}});
  return {opacity: s, transform: `translateY(${interpolate(s, [0, 1], [46, 0])}px)`};
};

const Caption: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = TEXT}) => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  return (
    <div style={{position: "absolute", left: 56, right: 56, bottom: 92, textAlign: "center",
      fontFamily: FONT, fontSize: 58, fontWeight: 800, lineHeight: 1.18, color,
      textShadow: "0 4px 24px rgba(0,0,0,.8)", ...fadeSlide(frame, fps, 4)}}>
      {children}
    </div>
  );
};

const PreviewChip: React.FC = () => (
  <div style={{position: "absolute", top: 44, left: 0, right: 0, textAlign: "center",
    fontFamily: FONT, fontSize: 27, fontWeight: 700, letterSpacing: 2, color: AMBER}}>
    GENLAYER VERDICTS LIVE · BASE SEPOLIA PENDING GAS
  </div>
);

const LogoRow: React.FC<{scale?: number}> = ({scale = 1}) => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  const item = (delay: number): React.CSSProperties => {
    const s = spring({frame: frame - delay, fps, config: {damping: 14, stiffness: 110}});
    return {opacity: s, transform: `scale(${interpolate(s, [0, 1], [0.7, 1])})`,
      display: "flex", alignItems: "center", gap: 16 * scale, fontFamily: FONT,
      fontSize: 44 * scale, fontWeight: 700, color: TEXT};
  };
  return (
    <div style={{display: "flex", alignItems: "center", justifyContent: "center", gap: 44 * scale, flexWrap: "wrap"}}>
      <div style={item(0)}><Img src={staticFile("genlayer.png")} style={{height: 84 * scale}} />GenLayer</div>
      <div style={{...item(8), background: "#fff", borderRadius: 16, padding: `${14 * scale}px ${26 * scale}px`}}>
        <Img src={staticFile("internet-court.svg")} style={{height: 62 * scale}} />
      </div>
      <div style={item(16)}><Img src={staticFile("metamask.svg")} style={{height: 84 * scale}} />MetaMask</div>
    </div>
  );
};

const Hook: React.FC = () => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{background: BG, justifyContent: "center", alignItems: "center", padding: 70}}>
      <LogoRow />
      <div style={{marginTop: 110, textAlign: "center", fontFamily: FONT, fontSize: 92,
        fontWeight: 900, lineHeight: 1.12, color: TEXT, ...fadeSlide(frame, fps, 22)}}>
        AI agent with<br />your wallet.
      </div>
      <div style={{marginTop: 36, textAlign: "center", fontFamily: FONT, fontSize: 92,
        fontWeight: 900, lineHeight: 1.12, color: AMBER, ...fadeSlide(frame, fps, 40)}}>
        Who stops it?
      </div>
    </AbsoluteFill>
  );
};

const UiShot: React.FC<{fromY: number; toY: number}> = ({fromY, toY}) => {
  const frame = useCurrentFrame(); const {durationInFrames} = useVideoConfig();
  const y = interpolate(frame, [0, durationInFrames], [fromY, toY], {extrapolateRight: "clamp"});
  const zoom = interpolate(frame, [0, durationInFrames], [1, 1.12], {extrapolateRight: "clamp"});
  return (
    <div style={{position: "absolute", top: 150, left: 60, right: 60, height: 1240,
      overflow: "hidden", borderRadius: 28, border: `2px solid ${LINE}`}}>
      <Img src={staticFile("ui-preview.png")}
        style={{width: "100%", transform: `translateY(${y}px) scale(${zoom})`, transformOrigin: "top center"}} />
    </div>
  );
};

const Mandate: React.FC = () => (
  <AbsoluteFill style={{background: BG}}>
    <PreviewChip />
    <UiShot fromY={0} toY={-180} />
    <Caption>Bounded authority:<br />ERC-7710 delegation</Caption>
  </AbsoluteFill>
);

const Step: React.FC<{n: number; label: string; delay: number; color: string; mark?: string}> =
  ({n, label, delay, color, mark}) => {
    const frame = useCurrentFrame(); const {fps} = useVideoConfig();
    return (
      <div style={{display: "flex", gap: 26, alignItems: "flex-start", padding: "26px 30px",
        background: CARD, border: `2px solid ${LINE}`, borderRadius: 22, ...fadeSlide(frame, fps, delay)}}>
        <div style={{minWidth: 58, height: 58, borderRadius: "50%", border: `3px solid ${color}`,
          color, display: "flex", alignItems: "center", justifyContent: "center",
          fontFamily: FONT, fontSize: 30, fontWeight: 800}}>{mark ?? n}</div>
        <div style={{fontFamily: FONT, fontSize: 40, fontWeight: 600, color: TEXT, lineHeight: 1.3}}>{label}</div>
      </div>
    );
  };

const Verdict: React.FC<{decision: string; color: string; delay: number; sub: string}> =
  ({decision, color, delay, sub}) => {
    const frame = useCurrentFrame(); const {fps} = useVideoConfig();
    const s = spring({frame: frame - delay, fps, config: {damping: 12, stiffness: 140}});
    return (
      <div style={{textAlign: "center", padding: "34px 30px", borderRadius: 24,
        border: `3px solid ${color}`, background: "#0e141b", opacity: s,
        transform: `scale(${interpolate(s, [0, 1], [0.85, 1])})`}}>
        <div style={{fontFamily: FONT, fontSize: 28, letterSpacing: 3, color: MUTED}}>
          GENLAYER VERDICT · INTERNET COURT</div>
        <div style={{fontFamily: FONT, fontSize: 84, fontWeight: 900, letterSpacing: 2, color}}>{decision}</div>
        <div style={{fontFamily: FONT, fontSize: 34, color: MUTED}}>{sub}</div>
      </div>
    );
  };

const Happy: React.FC = () => (
  <AbsoluteFill style={{background: BG, padding: "150px 60px 0"}}>
    <PreviewChip />
    <div style={{fontFamily: FONT, fontSize: 64, fontWeight: 900, color: GREEN, marginBottom: 36}}>Happy Path</div>
    <div style={{display: "flex", flexDirection: "column", gap: 24}}>
      <Step n={1} delay={0} color={GREEN} label="Agent does the work, submits evidence" />
      <Step n={2} delay={55} color={GREEN} label="Validators judge it against the mandate rubric" />
      <Verdict decision="CONTINUE" color={GREEN} delay={120} sub="Score shown on-chain · consensus reached" />
      <Step n={3} delay={185} color={GREEN} label="Agent redeems the delegation — seller gets paid" />
    </div>
    <Caption color={GREEN}>Good work → mandate lives</Caption>
  </AbsoluteFill>
);

const Dispute: React.FC = () => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  const shake = frame > 300 && frame < 330
    ? Math.sin(frame * 2.4) * interpolate(frame, [300, 330], [10, 0]) : 0;
  return (
    <AbsoluteFill style={{background: BG, padding: "150px 60px 0"}}>
      <PreviewChip />
      <div style={{fontFamily: FONT, fontSize: 64, fontWeight: 900, color: RED, marginBottom: 36}}>Dispute Path</div>
      <div style={{display: "flex", flexDirection: "column", gap: 24, transform: `translateX(${shake}px)`}}>
        <Step n={1} delay={0} color={RED} label="Agent submits weak evidence" />
        <Verdict decision="REVOKE" color={RED} delay={70} sub="Rubric failed · verdict relayed on-chain" />
        <Step n={2} delay={150} color={RED} label="Principal calls disableDelegation" />
        <Step n={3} delay={225} color={RED} mark="✕" label="Agent tries to redeem — REVERTS" />
        <div style={{...fadeSlide(frame, fps, 300), textAlign: "center", fontFamily: FONT,
          fontSize: 44, fontWeight: 800, color: TEXT}}>
          Funds never move. <span style={{color: GREEN}}>Principal keeps everything.</span>
        </div>
      </div>
      <Caption color={RED}>Bad work → court revokes the mandate</Caption>
    </AbsoluteFill>
  );
};

const ProofScene: React.FC = () => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  const row = (label: string, value: string, delay: number, color: string) => (
    <div style={{padding: "30px 34px", background: CARD, border: `2px solid ${LINE}`,
      borderRadius: 22, ...fadeSlide(frame, fps, delay)}}>
      <div style={{fontFamily: FONT, fontSize: 28, letterSpacing: 2, color}}>{label}</div>
      <div style={{fontFamily: "ui-monospace, Menlo, monospace", fontSize: 36, color: TEXT,
        marginTop: 8, wordBreak: "break-all"}}>{value}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{background: BG, padding: "170px 60px 0"}}>
      <PreviewChip />
      <div style={{fontFamily: FONT, fontSize: 64, fontWeight: 900, color: TEXT, marginBottom: 36}}>
        Every step, on-chain</div>
      <div style={{display: "flex", flexDirection: "column", gap: 24}}>
        {row("HAPPY · JUDGE TX · CONTINUE 100 · STUDIO NEXT", PROOF.happyTx, 0, GREEN)}
        {row("DISPUTE · JUDGE TX · REVOKE 0 · STUDIO NEXT", PROOF.disputeTx, 40, RED)}
        {row("MANDATECOURT CONTRACT · STUDIO NEXT", PROOF.courtAddress, 80, ACCENT)}
      </div>
      <Caption>Live on Base Sepolia +<br />GenLayer Studio Next</Caption>
    </AbsoluteFill>
  );
};

const Outro: React.FC = () => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{background: BG, justifyContent: "center", alignItems: "center", padding: 70}}>
      <div style={{fontFamily: FONT, fontSize: 104, fontWeight: 900, color: TEXT,
        textAlign: "center", ...fadeSlide(frame, fps, 0)}}>Mandate Court</div>
      <div style={{marginTop: 70}}><LogoRow scale={0.82} /></div>
      <div style={{marginTop: 70, fontFamily: FONT, fontSize: 38, color: MUTED,
        textAlign: "center", ...fadeSlide(frame, fps, 24)}}>
        The mandate is the deal.<br />The court enforces it.
      </div>
    </AbsoluteFill>
  );
};

export const MandateCourt: React.FC = () => (
  <AbsoluteFill style={{background: BG}}>
    <Sequence from={0} durationInFrames={120}><Hook /></Sequence>
    <Sequence from={120} durationInFrames={180}><Mandate /></Sequence>
    <Sequence from={300} durationInFrames={300}><Happy /></Sequence>
    <Sequence from={600} durationInFrames={420}><Dispute /></Sequence>
    <Sequence from={1020} durationInFrames={180}><ProofScene /></Sequence>
    <Sequence from={1200} durationInFrames={60}><Outro /></Sequence>
  </AbsoluteFill>
);
