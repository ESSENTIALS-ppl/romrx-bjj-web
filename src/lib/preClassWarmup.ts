// 5-Minute Pre-Class Mat-Side Warm-Up Mode targeting the athlete's stiffest, most uneven joints.
// Strictly fitness, joint range of motion, and BJJ movement prep. Strictly fitness and joint range of motion.

export interface WarmupJointDef {
  key: string;
  label: string;
  leftKey?: string;
  rightKey?: string;
  singleKey?: string;
  normalMin: number;
  riskBelow: number;
  unit: string;
  drillName: string;
  matCue: string;
  bjjCarryover: string;
}

export interface WarmupStep {
  id: string;
  jointKey: string;
  jointLabel: string;
  drillName: string;
  matCue: string;
  bjjCarryover: string;
  durationSec: number;
  summaryValue: string;
  isAsymmetric: boolean;
}

export const TOTAL_WARMUP_SECONDS = 300; // 5 minutes flat

const WARMUP_JOINTS: WarmupJointDef[] = [
  {
    key: 'hip_ir',
    label: 'Hip Internal Rotation',
    leftKey: 'hip_ir_l',
    rightKey: 'hip_ir_r',
    normalMin: 35,
    riskBelow: 25,
    unit: 'deg',
    drillName: '90/90 Shin Box Switches',
    matCue: 'Sit tall in 90/90 and smoothly rotate knees side to side, pausing 2 seconds on your tighter hip.',
    bjjCarryover: 'Opens hip rotation for knee cuts, guard retention, and top half passing.',
  },
  {
    key: 'hip_er',
    label: 'Hip External Rotation',
    leftKey: 'hip_er_l',
    rightKey: 'hip_er_r',
    normalMin: 40,
    riskBelow: 30,
    unit: 'deg',
    drillName: 'Active Seated Butterfly Presses',
    matCue: 'Soles together, sit tall, press knees gently toward the mat for 5 seconds, then relax and repeat.',
    bjjCarryover: 'Preps open guard framing, butterfly hooks, and triangle hip angles.',
  },
  {
    key: 'hip_abd',
    label: 'Hip Abduction',
    leftKey: 'hip_abd_l',
    rightKey: 'hip_abd_r',
    normalMin: 40,
    riskBelow: 30,
    unit: 'deg',
    drillName: 'Frog Rock-Backs',
    matCue: 'On forearms with knees wide, slowly rock hips back toward your heels, exhale, then glide forward.',
    bjjCarryover: 'Supports wide base in top pressure, guard breaks, and deep half entries.',
  },
  {
    key: 'shoulder_er',
    label: 'Shoulder External Rotation',
    leftKey: 'shoulder_er_l',
    rightKey: 'shoulder_er_r',
    normalMin: 80,
    riskBelow: 60,
    unit: 'deg',
    drillName: 'Standing Goalpost Rotations',
    matCue: 'Elbows bent at shoulder height, rotate forearms smoothly back and down with ribs quiet.',
    bjjCarryover: 'Warms up framing space under side control and grip fighting.',
  },
  {
    key: 'shoulder_flex',
    label: 'Shoulder Flexion',
    leftKey: 'shoulder_flex_l',
    rightKey: 'shoulder_flex_r',
    normalMin: 160,
    riskBelow: 135,
    unit: 'deg',
    drillName: 'Quadruped Overhead Reach-Backs',
    matCue: 'Hands planted ahead of shoulders, sink chest toward the mat and reach smoothly overhead on the exhale.',
    bjjCarryover: 'Opens overhead reach for high underhooks, collar grips, and back-take transitions.',
  },
  {
    key: 'ankle_df',
    label: 'Ankle Dorsiflexion',
    leftKey: 'ankle_df_l',
    rightKey: 'ankle_df_r',
    normalMin: 35,
    riskBelow: 25,
    unit: 'deg',
    drillName: 'Half-Kneeling Knee-Over-Toe Rocks',
    matCue: 'Keep the front heel flat on the mat and glide the knee smoothly forward past the toes for slow reps.',
    bjjCarryover: 'Preps active toes in combat base, wrestling shots, and knee-slice balance.',
  },
  {
    key: 'thoracic_rot',
    label: 'Thoracic Rotation',
    leftKey: 'thoracic_rot_l',
    rightKey: 'thoracic_rot_r',
    singleKey: 'thoracic_rot',
    normalMin: 45,
    riskBelow: 30,
    unit: 'deg',
    drillName: 'Quadruped Thread-the-Needle',
    matCue: 'Slide one arm under your chest, then open the ribcage toward the ceiling with smooth breaths.',
    bjjCarryover: "Unlocks upper-back turn for hip escapes, granby movement, and D'Arce angles.",
  },
  {
    key: 'cervical_rot',
    label: 'Neck Rotation',
    leftKey: 'cervical_rot_l',
    rightKey: 'cervical_rot_r',
    normalMin: 60,
    riskBelow: 45,
    unit: 'deg',
    drillName: 'Slow Chin-Tuck Head Turns',
    matCue: 'Light chin tuck, slowly look over each shoulder with relaxed traps and steady nasal breathing.',
    bjjCarryover: 'Warms up head positioning for takedown entries and side-control framing.',
  },
];

const FALLBACK_KEYS = ['hip_ir', 'thoracic_rot', 'shoulder_er'];

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export function buildPreClassWarmup(
  assessment: Record<string, unknown> | null | undefined,
  totalSeconds: number = TOTAL_WARMUP_SECONDS,
): WarmupStep[] {
  const scored: Array<{ def: WarmupJointDef; asymmetry: number; severity: number; summaryValue: string; isAsymmetric: boolean }> = [];

  if (assessment) {
    for (const def of WARMUP_JOINTS) {
      const left = def.leftKey ? num(assessment[def.leftKey]) : null;
      const right = def.rightKey ? num(assessment[def.rightKey]) : null;
      const single = def.singleKey ? num(assessment[def.singleKey]) : null;

      if (left !== null && right !== null) {
        const diff = Math.abs(left - right);
        const asym = diff >= 10 ? 1 : 0;
        const worst = Math.min(left, right);
        const severity = Math.max(0, (def.normalMin - worst) / def.normalMin) * 100 + (asym ? diff : 0);
        scored.push({
          def,
          asymmetry: asym,
          severity,
          summaryValue: `L ${left} / R ${right} ${def.unit}`,
          isAsymmetric: asym === 1,
        });
      } else if (left !== null || right !== null) {
        const val = left ?? right ?? 0;
        const side = left !== null ? 'L' : 'R';
        const severity = Math.max(0, (def.normalMin - val) / def.normalMin) * 100;
        scored.push({
          def,
          asymmetry: 0,
          severity,
          summaryValue: `${side} ${val} ${def.unit}`,
          isAsymmetric: false,
        });
      } else if (single !== null) {
        const severity = Math.max(0, (def.normalMin - single) / def.normalMin) * 100;
        scored.push({
          def,
          asymmetry: 0,
          severity,
          summaryValue: `${single} ${def.unit}`,
          isAsymmetric: false,
        });
      }
    }
  }

  const top3 = scored
    .sort((a, b) => (b.asymmetry !== a.asymmetry ? b.asymmetry - a.asymmetry : b.severity - a.severity))
    .slice(0, 3);

  const chosen = top3.length > 0
    ? top3
    : FALLBACK_KEYS.map((k) => {
        const def = WARMUP_JOINTS.find((j) => j.key === k)!;
        return { def, asymmetry: 0, severity: 0, summaryValue: 'General prep', isAsymmetric: false };
      });

  const baseDuration = Math.floor(totalSeconds / chosen.length);
  const remainder = totalSeconds - baseDuration * chosen.length;

  return chosen.map((item, idx) => ({
    id: `warmup-${item.def.key}`,
    jointKey: item.def.key,
    jointLabel: item.def.label,
    drillName: item.def.drillName,
    matCue: item.def.matCue,
    bjjCarryover: item.def.bjjCarryover,
    durationSec: baseDuration + (idx === 0 ? remainder : 0),
    summaryValue: item.summaryValue,
    isAsymmetric: item.isAsymmetric,
  }));
}

export function formatTimerMMSS(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function nextWarmupStepIndex(current: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(total - 1, current + 1);
}

export function prevWarmupStepIndex(current: number): number {
  return Math.max(0, current - 1);
}
