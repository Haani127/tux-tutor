import React from 'react';
import styles from './TuxMood.module.css';

/**
 * TuxMood — hand-drawn 2D Tux mascot with a unique pose, expression and
 * ambient micro-animations for each status / utility page mood.
 *
 * The 3D GLB mascot (`TuxModel`) is a static mesh, so poses like crossed
 * arms, head scratching or sitting down are drawn here as SVG instead.
 *
 * @param {object} props
 * @param {"confused"|"panicked"|"stern"|"sad"|"bored"|"happy"} [props.mood="happy"]
 * @param {number} [props.size=170] — square render size in px
 * @param {string} [props.className]
 * @param {object} [props.style]
 */

const C = {
  body: '#22242a',
  flip: '#2f333c',
  flipLight: '#3d4350',
  belly: '#ffffff',
  beak: '#f5a31c',
  beakDark: '#d9880f',
  inner: '#5b2a0e',
  pupil: '#22242a',
  sweat: '#5fb8ff',
  fire: '#ff9f0a',
  fireHi: '#ffd60a',
  blush: '#ff9db1',
  pole: '#8a8f98',
  clockRim: '#c9ccd4',
};

const LABELS = {
  confused: 'Tux the penguin looking confused and lost, scratching his head under a floating question mark',
  panicked: 'Tux the penguin panicking, flippers in the air, sweating with small flames around his feet',
  stern: 'Tux the penguin with crossed flippers and narrowed eyes next to a stop sign',
  sad: 'Tux the penguin looking sad and apologetic, with a teardrop and a frown',
  bored: 'Tux the penguin sitting bored, chin resting on his flipper next to a clock',
  happy: 'Tux the penguin smiling and waving hello',
};

function ConfusedPose() {
  return (
    <>
      <g className={styles.confusedTux}>
        {/* right flipper hanging */}
        <path
          d="M182 136 C204 152 208 186 192 210 C186 218 176 213 180 205 C188 186 186 160 172 144 Z"
          fill={C.flip}
          stroke={C.body}
          strokeWidth="2"
        />
        {/* body + belly */}
        <ellipse cx="120" cy="150" rx="78" ry="95" fill={C.body} />
        <ellipse cx="120" cy="182" rx="54" ry="56" fill={C.belly} />
        {/* feet */}
        <ellipse cx="94" cy="247" rx="21" ry="9" fill={C.beak} transform="rotate(-6 94 247)" />
        <ellipse cx="146" cy="247" rx="21" ry="9" fill={C.beak} transform="rotate(6 146 247)" />
        {/* wide eyes looking up at the question mark */}
        <circle cx="92" cy="98" r="19" fill={C.belly} />
        <circle cx="148" cy="98" r="19" fill={C.belly} />
        <circle cx="95" cy="94" r="7.5" fill={C.pupil} />
        <circle cx="151" cy="94" r="7.5" fill={C.pupil} />
        {/* beak */}
        <path d="M106 116 L134 116 L120 134 Z" fill={C.beak} />
        <path d="M106 116 L120 134 L120 116 Z" fill={C.beakDark} opacity="0.55" />
        {/* raised flipper scratching above his head */}
        <path
          d="M50 160 C26 140 30 100 44 78 C60 48 80 36 100 34 C110 33 112 42 104 46 C88 48 72 60 60 82 C56 104 60 134 74 152 Z"
          fill={C.flipLight}
          stroke={C.body}
          strokeWidth="2"
        />
      </g>
      {/* floating question marks above the head */}
      <text
        className={styles.qmark1}
        x="158"
        y="40"
        fontSize="36"
        fontWeight="700"
        fill={C.beak}
        fontFamily="var(--font-display, system-ui, sans-serif)"
        transform="rotate(10 158 40)"
      >
        ?
      </text>
      <text
        className={styles.qmark2}
        x="192"
        y="66"
        fontSize="22"
        fontWeight="600"
        fill={C.beak}
        opacity="0.85"
        fontFamily="var(--font-display, system-ui, sans-serif)"
      >
        ?
      </text>
    </>
  );
}

function PanickedPose() {
  return (
    <>
      <g className={styles.panickedTux}>
        {/* flippers straight up in the air */}
        <path
          d="M56 150 C30 124 30 86 52 62 C58 55 68 60 64 68 C48 92 50 124 68 146 Z"
          fill={C.flip}
          stroke={C.body}
          strokeWidth="2"
        />
        <path
          d="M184 150 C210 124 210 86 188 62 C182 55 172 60 176 68 C192 92 190 124 172 146 Z"
          fill={C.flip}
          stroke={C.body}
          strokeWidth="2"
        />
        {/* flames peeking from behind, around his feet */}
        <g className={styles.flameL}>
          <path d="M52 246 C42 234 46 220 58 208 C56 222 66 226 63 238 C61 244 56 246 52 246 Z" fill={C.fire} />
          <path d="M54 244 C49 236 51 228 58 220 C58 230 63 233 61 240 C60 243 56 244 54 244 Z" fill={C.fireHi} />
        </g>
        <g className={styles.flameR}>
          <path d="M188 246 C198 234 194 220 182 208 C184 222 174 226 177 238 C179 244 184 246 188 246 Z" fill={C.fire} />
          <path d="M186 244 C191 236 189 228 182 220 C182 230 177 233 179 240 C180 243 184 244 186 244 Z" fill={C.fireHi} />
        </g>
        {/* body + belly */}
        <ellipse cx="120" cy="150" rx="78" ry="95" fill={C.body} />
        <ellipse cx="120" cy="182" rx="54" ry="56" fill={C.belly} />
        {/* feet */}
        <ellipse cx="94" cy="247" rx="21" ry="9" fill={C.beak} transform="rotate(-6 94 247)" />
        <ellipse cx="146" cy="247" rx="21" ry="9" fill={C.beak} transform="rotate(6 146 247)" />
        {/* huge eyes, tiny pupils */}
        <circle cx="90" cy="96" r="21" fill={C.belly} />
        <circle cx="150" cy="96" r="21" fill={C.belly} />
        <circle cx="90" cy="99" r="5" fill={C.pupil} />
        <circle cx="150" cy="99" r="5" fill={C.pupil} />
        {/* open beak in a small gasp */}
        <path
          d="M120 106 C134 106 142 114 140 124 C138 134 128 140 120 140 C112 140 102 134 100 124 C98 114 106 106 120 106 Z"
          fill={C.beak}
        />
        <ellipse cx="120" cy="124" rx="11" ry="7" fill={C.inner} />
        {/* flying sweat drops */}
        <path className={styles.sweat1} d="M172 44 c6 9 6 16 0 20 c-6 -4 -6 -11 0 -20 Z" fill={C.sweat} />
        <path className={styles.sweat2} d="M60 62 c5 8 5 14 0 17 c-5 -3 -5 -9 0 -17 Z" fill={C.sweat} />
      </g>
      {/* sparks in the air */}
      <path className={styles.spark} d="M96 28 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" fill={C.fireHi} />
      <path className={`${styles.spark} ${styles.sparkB}`} d="M150 18 l2.5 5.5 5.5 2.5 -5.5 2.5 -2.5 5.5 -2.5 -5.5 -5.5 -2.5 5.5 -2.5 Z" fill={C.fireHi} />
      <path className={`${styles.spark} ${styles.sparkC}`} d="M206 44 l2 4.5 4.5 2 -4.5 2 -2 4.5 -2 -4.5 -4.5 -2 4.5 -2 Z" fill={C.fireHi} />
    </>
  );
}

function SternPose() {
  return (
    <>
      {/* body + belly */}
      <ellipse cx="120" cy="150" rx="78" ry="95" fill={C.body} />
      <ellipse cx="120" cy="182" rx="54" ry="56" fill={C.belly} />
      {/* feet planted */}
      <ellipse cx="94" cy="247" rx="21" ry="9" fill={C.beak} transform="rotate(-6 94 247)" />
      <ellipse cx="146" cy="247" rx="21" ry="9" fill={C.beak} transform="rotate(6 146 247)" />
      {/* narrowed, glaring eyes tilted inward */}
      <g transform="rotate(-5 92 96)">
        <ellipse cx="92" cy="96" rx="16" ry="8.5" fill={C.belly} />
        <circle cx="96" cy="97" r="5" fill={C.pupil} />
      </g>
      <g transform="rotate(5 148 96)">
        <ellipse cx="148" cy="96" rx="16" ry="8.5" fill={C.belly} />
        <circle cx="144" cy="97" r="5" fill={C.pupil} />
      </g>
      {/* small, flat beak */}
      <path d="M108 118 L132 118 L120 133 Z" fill={C.beak} />
      {/* flippers crossed over the belly */}
      <path
        d="M52 138 C80 158 122 170 160 162 C170 160 172 172 162 176 C118 184 76 170 46 150 Z"
        fill={C.flip}
        stroke={C.body}
        strokeWidth="2.5"
      />
      <path
        d="M188 138 C160 160 118 174 80 168 C70 166 68 178 78 182 C122 190 164 174 194 152 Z"
        fill={C.flip}
        stroke={C.body}
        strokeWidth="2.5"
      />
      {/* planted STOP sign */}
      <g className={styles.stopSign}>
        <rect x="203.5" y="144" width="5" height="108" rx="2" fill={C.pole} />
        <polygon
          points="224.5,135.7 213.7,146.5 198.3,146.5 187.5,135.7 187.5,120.3 198.3,109.5 213.7,109.5 224.5,120.3"
          fill="#ff3b30"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
        <text
          x="206"
          y="132"
          fontSize="9.5"
          fontWeight="800"
          fill="#ffffff"
          textAnchor="middle"
          fontFamily="var(--font-display, system-ui, sans-serif)"
          letterSpacing="0.5"
        >
          STOP
        </text>
      </g>
    </>
  );
}

function SadPose() {
  return (
    <g className={styles.sadTux}>
      {/* limp flipper hanging */}
      <path
        d="M186 140 C200 160 198 192 184 212 C178 220 168 214 172 206 C182 188 180 162 172 146 Z"
        fill={C.flip}
        stroke={C.body}
        strokeWidth="2"
      />
      {/* body + belly, slightly slumped */}
      <ellipse cx="120" cy="152" rx="78" ry="93" fill={C.body} />
      <ellipse cx="120" cy="184" rx="54" ry="54" fill={C.belly} />
      {/* feet turned inward */}
      <ellipse cx="100" cy="248" rx="21" ry="9" fill={C.beak} transform="rotate(12 100 248)" />
      <ellipse cx="140" cy="248" rx="21" ry="9" fill={C.beak} transform="rotate(-12 140 248)" />
      {/* droopy eyes looking down */}
      <circle cx="92" cy="98" r="17" fill={C.belly} />
      <circle cx="148" cy="98" r="17" fill={C.belly} />
      <ellipse cx="92" cy="89" rx="19" ry="12" fill={C.body} />
      <ellipse cx="148" cy="89" rx="19" ry="12" fill={C.body} />
      <circle cx="92" cy="107" r="5.5" fill={C.pupil} />
      <circle cx="148" cy="107" r="5.5" fill={C.pupil} />
      {/* small beak + downturned mouth */}
      <path d="M110 118 L130 118 L120 131 Z" fill={C.beak} />
      <path d="M103 142 Q120 132 137 142" stroke={C.body} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      {/* flipper on his chest like an apology */}
      <path
        d="M52 142 C58 168 84 186 112 188 C122 189 122 176 112 174 C90 170 72 156 64 138 Z"
        fill={C.flip}
        stroke={C.body}
        strokeWidth="2"
      />
      {/* falling teardrop */}
      <path className={styles.tear} d="M150 116 c5 8 5 14 0 18 c-5 -4 -5 -10 0 -18 Z" fill={C.sweat} />
    </g>
  );
}

function BoredPose() {
  return (
    <g className={styles.boredTux}>
      {/* flipper resting on the ground */}
      <path
        d="M58 200 C48 214 54 230 72 236 C80 238 82 228 74 224 C62 220 58 210 64 200 Z"
        fill={C.flip}
        stroke={C.body}
        strokeWidth="2"
      />
      {/* squashed sitting body + belly */}
      <ellipse cx="120" cy="188" rx="86" ry="64" fill={C.body} />
      <ellipse cx="120" cy="204" rx="58" ry="38" fill={C.belly} />
      {/* flat feet in front — left one tapping */}
      <ellipse className={styles.tapFoot} cx="88" cy="250" rx="23" ry="8.5" fill={C.beak} />
      <ellipse cx="152" cy="250" rx="23" ry="8.5" fill={C.beak} />
      {/* half-closed eyes under heavy lids */}
      <ellipse cx="92" cy="150" rx="16" ry="11" fill={C.belly} />
      <ellipse cx="148" cy="150" rx="16" ry="11" fill={C.belly} />
      <rect x="74" y="137" width="36" height="13" rx="6" fill={C.body} />
      <rect x="130" y="137" width="36" height="13" rx="6" fill={C.body} />
      <circle cx="92" cy="153" r="5" fill={C.pupil} />
      <circle cx="148" cy="153" r="5" fill={C.pupil} />
      {/* small beak + yawning o-mouth */}
      <path d="M108 164 L132 164 L120 178 Z" fill={C.beak} />
      <ellipse cx="120" cy="184" rx="6" ry="7.5" fill={C.inner} />
      {/* flipper propping up his chin */}
      <path
        d="M188 206 C178 184 156 170 134 168 C124 167 124 179 134 181 C152 185 168 196 174 212 Z"
        fill={C.flip}
        stroke={C.body}
        strokeWidth="2"
      />
      {/* little clock ticking beside him */}
      <g>
        <circle cx="215" cy="243" r="15" fill={C.belly} stroke={C.clockRim} strokeWidth="3" />
        <line className={styles.clockHand} x1="215" y1="243" x2="215" y2="232" stroke={C.body} strokeWidth="2.5" strokeLinecap="round" />
        <line x1="215" y1="243" x2="223" y2="243" stroke={C.body} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="215" cy="243" r="2" fill={C.body} />
      </g>
    </g>
  );
}

function HappyPose() {
  return (
    <>
      <g className={styles.happyTux}>
        {/* relaxed flipper */}
        <path
          d="M56 138 C38 156 40 188 56 206 C62 213 71 208 67 200 C56 184 56 160 68 146 Z"
          fill={C.flip}
          stroke={C.body}
          strokeWidth="2"
        />
        {/* body + belly, standing tall */}
        <ellipse cx="120" cy="150" rx="78" ry="95" fill={C.body} />
        <ellipse cx="120" cy="182" rx="54" ry="56" fill={C.belly} />
        {/* feet */}
        <ellipse cx="94" cy="247" rx="21" ry="9" fill={C.beak} transform="rotate(-6 94 247)" />
        <ellipse cx="146" cy="247" rx="21" ry="9" fill={C.beak} transform="rotate(6 146 247)" />
        {/* bright eyes with highlights */}
        <circle cx="92" cy="98" r="18" fill={C.belly} />
        <circle cx="148" cy="98" r="18" fill={C.belly} />
        <circle cx="96" cy="100" r="7" fill={C.pupil} />
        <circle cx="152" cy="100" r="7" fill={C.pupil} />
        <circle cx="93.5" cy="97.5" r="2.2" fill={C.belly} />
        <circle cx="149.5" cy="97.5" r="2.2" fill={C.belly} />
        {/* blush */}
        <ellipse cx="80" cy="134" rx="8" ry="4.5" fill={C.blush} opacity="0.55" />
        <ellipse cx="160" cy="134" rx="8" ry="4.5" fill={C.blush} opacity="0.55" />
        {/* wide open smiling beak */}
        <path d="M100 112 Q120 104 140 112 Q136 134 120 134 Q104 134 100 112 Z" fill={C.beak} />
        <ellipse cx="120" cy="120" rx="12" ry="6" fill={C.inner} />
        {/* flipper waving hello */}
        <g className={styles.waveArm}>
          <path
            d="M182 138 C206 124 218 96 214 66 C213 57 203 58 204 67 C206 92 196 116 176 132 Z"
            fill={C.flip}
            stroke={C.body}
            strokeWidth="2"
          />
        </g>
      </g>
      {/* welcome sparkles */}
      <path className={styles.sparkA} d="M60 40 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 Z" fill={C.beak} />
      <path className={`${styles.sparkA} ${styles.sparkD}`} d="M170 26 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" fill={C.beak} />
    </>
  );
}

const POSES = {
  confused: ConfusedPose,
  panicked: PanickedPose,
  stern: SternPose,
  sad: SadPose,
  bored: BoredPose,
  happy: HappyPose,
};

export default function TuxMood({
  mood = 'happy',
  size = 170,
  className = '',
  style,
}) {
  const Pose = POSES[mood] || POSES.happy;

  return (
    <svg
      viewBox="0 0 240 260"
      width={size}
      height={size}
      className={`${styles.moodSvg} ${className}`.trim()}
      style={style}
      role="img"
      aria-label={LABELS[mood] || LABELS.happy}
    >
      <Pose />
    </svg>
  );
}
