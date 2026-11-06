import React, { useRef, useEffect, useState, useCallback } from 'react';
import { sound } from '../utils/sound.ts';

export interface Threat {
  id: string;
  type: string;
  name: string;
  x: number;
  y: number;
  speed: number;
  maxHp: number;
  hp: number;
  radius: number;
  color: string;
  active: boolean;
  isBoss?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
  life: number;
  color: string;
}

interface LaserBeam {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  life: number;
  width: number;
}

interface ArenaCanvasProps {
  currentWave: number;
  difficulty: 'easy' | 'normal' | 'nightmare';
  isPaused: boolean;
  onTriggerIntervention: () => void;
  gameStatusText: string;
  score: number;
  combo: number;
  laserTriggerSignal: number; // incremented whenever code compiles successfully
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  currentWave,
  difficulty,
  isPaused,
  onTriggerIntervention,
  gameStatusText,
  score,
  combo,
  laserTriggerSignal
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Automaton state
  const robotRef = useRef({
    x: 70,
    y: 220,
    targetY: 220,
    width: 48,
    height: 48,
    health: 100,
    shield: 100,
    firing: false
  });

  const threatsRef = useRef<Threat[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const laserBeamsRef = useRef<LaserBeam[]>([]);
  const shockwavesRef = useRef<Array<{ x: number; y: number; r: number; maxR: number; opacity: number }>>([]);
  const hasTriggeredCurrentWaveRef = useRef<boolean>(false);
  const animFrameIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(performance.now());
  const gridOffsetRef = useRef<number>(0);

  // Initialize threats based on wave
  const spawnWaveThreats = useCallback((wave: number) => {
    hasTriggeredCurrentWaveRef.current = false;
    const threats: Threat[] = [];

    if (wave === 1) {
      threats.push({
        id: 'w1_stalker',
        type: 'buffer_stalker',
        name: 'Buffer Overflow Stalker',
        x: 580,
        y: 220,
        speed: 0.7,
        maxHp: 100,
        hp: 100,
        radius: 20,
        color: '#f97316',
        active: true
      });
    } else if (wave === 2) {
      threats.push({
        id: 'w2_missile',
        type: 'mach_interceptor',
        name: 'Mach Interceptor Missile',
        x: 620,
        y: 180,
        speed: 1.2,
        maxHp: 120,
        hp: 120,
        radius: 16,
        color: '#ef4444',
        active: true
      });
    } else if (wave === 3) {
      threats.push(
        {
          id: 'w3_flux_1',
          type: 'flux_marauder',
          name: 'Flux Marauder Alpha',
          x: 560,
          y: 150,
          speed: 0.8,
          maxHp: 80,
          hp: 80,
          radius: 18,
          color: '#a855f7',
          active: true
        },
        {
          id: 'w3_flux_2',
          type: 'flux_marauder',
          name: 'Flux Marauder Beta',
          x: 630,
          y: 290,
          speed: 0.9,
          maxHp: 80,
          hp: 80,
          radius: 18,
          color: '#a855f7',
          active: true
        }
      );
    } else if (wave === 4) {
      threats.push(
        {
          id: 'w4_res_1',
          type: 'resonance_core',
          name: 'Resonance Node A',
          x: 580,
          y: 160,
          speed: 0.75,
          maxHp: 100,
          hp: 100,
          radius: 20,
          color: '#38bdf8',
          active: true
        },
        {
          id: 'w4_res_2',
          type: 'resonance_core',
          name: 'Resonance Node B',
          x: 640,
          y: 270,
          speed: 0.75,
          maxHp: 100,
          hp: 100,
          radius: 20,
          color: '#38bdf8',
          active: true
        }
      );
    } else {
      // Wave 5+: Corrupted Gladiator Boss
      threats.push({
        id: `w5_boss_${wave}`,
        type: 'gladiator_boss',
        name: `Gladiator Titan Prime (Mk.${wave})`,
        x: 600,
        y: 220,
        speed: 0.6,
        maxHp: 300,
        hp: 300,
        radius: 36,
        color: '#dc2626',
        active: true,
        isBoss: true
      });
    }

    threatsRef.current = threats;
  }, []);

  // When wave changes, spawn new threats
  useEffect(() => {
    spawnWaveThreats(currentWave);
  }, [currentWave, spawnWaveThreats]);

  // Handle laser fire signal from successful compilation
  useEffect(() => {
    if (laserTriggerSignal === 0) return;

    sound.playLaser();
    sound.playEmpExplosion();

    // Robot fires devastating pulse at active threats
    const activeThreats = threatsRef.current.filter((t) => t.active);
    if (activeThreats.length > 0) {
      activeThreats.forEach((t) => {
        // Laser beam
        laserBeamsRef.current.push({
          startX: robotRef.current.x + 30,
          startY: robotRef.current.y,
          targetX: t.x,
          targetY: t.y,
          life: 25,
          width: 8
        });

        // Shockwave
        shockwavesRef.current.push({
          x: t.x,
          y: t.y,
          r: 5,
          maxR: 90,
          opacity: 1
        });

        // Particle explosion
        for (let i = 0; i < 45; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 2 + Math.random() * 6;
          particlesRef.current.push({
            x: t.x,
            y: t.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 35 + Math.random() * 20,
            maxLife: 55,
            color: Math.random() > 0.5 ? '#10b981' : '#38bdf8',
            size: 2 + Math.random() * 4
          });
        }

        // Floating combat text
        floatingTextsRef.current.push({
          id: Date.now() + Math.random(),
          text: 'PATCH DEPLOYED! VAPORIZED',
          x: t.x - 40,
          y: t.y - 30,
          life: 60,
          color: '#34d399'
        });

        t.active = false;
        t.hp = 0;
      });
    } else {
      // Free firing particle display
      laserBeamsRef.current.push({
        startX: robotRef.current.x + 30,
        startY: robotRef.current.y,
        targetX: 600,
        targetY: robotRef.current.y,
        life: 20,
        width: 6
      });
    }
  }, [laserTriggerSignal]);

  // Handle keyboard movement for robot
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'KeyW'].includes(e.code)) {
        robotRef.current.targetY = Math.max(80, robotRef.current.targetY - 45);
      } else if (['ArrowDown', 'KeyS'].includes(e.code)) {
        robotRef.current.targetY = Math.min(360, robotRef.current.targetY + 45);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Main 60 FPS Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isRunning = true;

    const render = (time: number) => {
      if (!isRunning) return;

      const delta = Math.min((time - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = time;

      const width = canvas.width;
      const height = canvas.height;

      // Smooth robot movement
      robotRef.current.y += (robotRef.current.targetY - robotRef.current.y) * 0.12;

      // Clear with subtle arena gradient
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#040711');
      bgGrad.addColorStop(0.5, '#090e1a');
      bgGrad.addColorStop(1, '#050a14');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Draw Perspective Grid Floor
      gridOffsetRef.current = (gridOffsetRef.current + (isPaused ? 0.1 : 0.6)) % 40;
      ctx.save();
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.4)';
      ctx.lineWidth = 1;

      // Vertical grid lines
      for (let x = -gridOffsetRef.current; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      // Horizontal grid lines
      for (let y = 0; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Subtle cyan/emerald neon lane guides
      const laneY = [120, 220, 320];
      laneY.forEach((ly) => {
        ctx.strokeStyle = 'rgba(6, 78, 59, 0.25)';
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(width, ly);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      // Pipeline Bottleneck Threshold Line (Proximity danger zone scaled by difficulty)
      const thresholdX = difficulty === 'nightmare' ? 260 : difficulty === 'easy' ? 170 : 220;
      const speedMultiplier = difficulty === 'nightmare' ? 1.85 : difficulty === 'easy' ? 0.65 : 1.0;
      const triggerThreshold = difficulty === 'nightmare' ? 210 : difficulty === 'easy' ? 130 : 170;

      ctx.strokeStyle = isPaused
        ? 'rgba(239, 68, 68, 0.7)'
        : difficulty === 'nightmare'
        ? 'rgba(239, 68, 68, 0.5)'
        : 'rgba(245, 158, 11, 0.3)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(thresholdX, 0);
      ctx.lineTo(thresholdX, height);
      ctx.stroke();
      ctx.setLineDash([]);

      // Threshold label
      ctx.fillStyle = isPaused
        ? '#ef4444'
        : difficulty === 'nightmare'
        ? '#f87171'
        : '#f59e0b';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(
        isPaused
          ? 'BOTTLENECK INTERCEPT ZONE'
          : `ALERT: ${triggerThreshold}m [${difficulty.toUpperCase()} ${speedMultiplier}x]`,
        thresholdX + 8,
        24
      );

      ctx.restore();

      // Update and Draw Threats
      let triggerNeeded = false;

      threatsRef.current.forEach((enemy) => {
        if (!enemy.active) return;

        // Move enemy if game is not paused (scaled dynamically by difficulty)
        if (!isPaused) {
          enemy.x -= enemy.speed * speedMultiplier;

          // In Nightmare mode, spawn red hyper-speed trail particles
          if (difficulty === 'nightmare' && Math.random() > 0.45) {
            particlesRef.current.push({
              x: enemy.x + enemy.radius * 0.8,
              y: enemy.y + (Math.random() - 0.5) * enemy.radius * 0.8,
              vx: 2 + Math.random() * 2,
              vy: (Math.random() - 0.5) * 1.5,
              life: 14,
              maxLife: 14,
              color: '#ef4444',
              size: 2.5
            });
          }
        }

        // Draw Threat Entity
        ctx.save();
        ctx.translate(enemy.x, enemy.y);

        // Danger pulsing aura
        const pulse = Math.sin(time * 0.006) * 4;
        const auraGrad = ctx.createRadialGradient(0, 0, enemy.radius * 0.4, 0, 0, enemy.radius + 8 + pulse);
        auraGrad.addColorStop(0, enemy.color);
        auraGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 8 + pulse, 0, Math.PI * 2);
        ctx.fill();

        // Enemy geometry body
        ctx.fillStyle = enemy.color;
        if (enemy.isBoss) {
          // Boss gladiator hex diamond
          ctx.beginPath();
          for (let a = 0; a < 6; a++) {
            const rad = (a * Math.PI) / 3;
            const px = Math.cos(rad) * enemy.radius;
            const py = Math.sin(rad) * enemy.radius;
            if (a === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Spikes
          ctx.strokeStyle = '#f87171';
          ctx.beginPath();
          ctx.moveTo(-enemy.radius - 10, 0);
          ctx.lineTo(enemy.radius + 10, 0);
          ctx.moveTo(0, -enemy.radius - 10);
          ctx.lineTo(0, enemy.radius + 10);
          ctx.stroke();
        } else {
          // Standard Threat vector
          ctx.beginPath();
          ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Threat core pupil
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(0, 0, enemy.radius * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }

        // Health meter over enemy
        const barW = enemy.radius * 2;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(-barW / 2, -enemy.radius - 14, barW, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-barW / 2, -enemy.radius - 14, barW * (enemy.hp / enemy.maxHp), 4);

        // Enemy label
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(enemy.name.split(' ')[0], 0, -enemy.radius - 18);

        ctx.restore();

        // Check if threat entered bottleneck zone (scaled by difficulty trigger threshold)
        if (enemy.active && enemy.x - robotRef.current.x < triggerThreshold && !isPaused && !hasTriggeredCurrentWaveRef.current) {
          triggerNeeded = true;
        }
      });

      if (triggerNeeded) {
        hasTriggeredCurrentWaveRef.current = true;
        sound.playAlarmPulse();
        onTriggerIntervention();
      }

      // Draw Laser Beams
      for (let i = laserBeamsRef.current.length - 1; i >= 0; i--) {
        const beam = laserBeamsRef.current[i];
        beam.life--;

        ctx.save();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = beam.width * (beam.life / 25);
        ctx.shadowColor = '#10b981';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.moveTo(beam.startX, beam.startY);
        ctx.lineTo(beam.targetX, beam.targetY);
        ctx.stroke();

        // Secondary white core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (beam.width * 0.4) * (beam.life / 25);
        ctx.beginPath();
        ctx.moveTo(beam.startX, beam.startY);
        ctx.lineTo(beam.targetX, beam.targetY);
        ctx.stroke();
        ctx.restore();

        if (beam.life <= 0) {
          laserBeamsRef.current.splice(i, 1);
        }
      }

      // Draw Shockwaves
      for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
        const sw = shockwavesRef.current[i];
        sw.r += 3.5;
        sw.opacity = Math.max(0, 1 - sw.r / sw.maxR);

        ctx.save();
        ctx.strokeStyle = `rgba(52, 211, 153, ${sw.opacity})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (sw.r >= sw.maxR) {
          shockwavesRef.current.splice(i, 1);
        }
      }

      // Draw Particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;

        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }

        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
        }
      }

      // Draw Floating Combat Texts
      for (let i = floatingTextsRef.current.length - 1; i >= 0; i--) {
        const ft = floatingTextsRef.current[i];
        ft.y -= 0.6;
        ft.life--;

        const alpha = Math.max(0, ft.life / 60);
        ctx.save();
        ctx.fillStyle = ft.color;
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 12px "JetBrains Mono", monospace';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();

        if (ft.life <= 0) {
          floatingTextsRef.current.splice(i, 1);
        }
      }

      // Draw Player Automaton Mech
      const robot = robotRef.current;
      ctx.save();
      ctx.translate(robot.x, robot.y);

      // Thruster exhaust particles while moving
      if (!isPaused && Math.random() > 0.4) {
        particlesRef.current.push({
          x: robot.x - 18,
          y: robot.y + (Math.random() - 0.5) * 12,
          vx: -2 - Math.random() * 2,
          vy: (Math.random() - 0.5) * 1.5,
          life: 15,
          maxLife: 15,
          color: '#38bdf8',
          size: 2
        });
      }

      // Shield sphere effect
      ctx.strokeStyle = isPaused ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.3)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.stroke();

      // Automaton Chassis (Sleek sci-fi armored body)
      ctx.fillStyle = isPaused ? '#ef4444' : '#10b981';
      ctx.beginPath();
      ctx.roundRect(-16, -16, 32, 32, 6);
      ctx.fill();

      // Outer metal armor plates
      ctx.strokeStyle = '#042f2e';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sensor visor
      ctx.fillStyle = isPaused ? '#fecaca' : '#a7f3d0';
      ctx.fillRect(-8, -6, 18, 5);

      // Weapon turret nozzle
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(14, -4, 10, 8);
      ctx.fillStyle = isPaused ? '#ef4444' : '#34d399';
      ctx.fillRect(20, -2, 4, 4);

      // Health / Status indicator above robot
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(-22, -32, 44, 4);
      ctx.fillStyle = isPaused ? '#ef4444' : '#10b981';
      ctx.fillRect(-22, -32, 44, 4);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(isPaused ? 'HALTED' : 'READY', 0, -36);

      ctx.restore();

      // Top HUD Overlay
      ctx.save();
      ctx.fillStyle = 'rgba(10, 15, 30, 0.75)';
      ctx.fillRect(0, 0, width, 32);
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.5)';
      ctx.strokeRect(0, 0, width, 32);

      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';

      // Status text
      ctx.fillStyle = isPaused ? '#ef4444' : '#10b981';
      ctx.fillText(`STATUS: ${gameStatusText} · [${difficulty.toUpperCase()} MODE: ${speedMultiplier}x SPEED]`, 14, 20);

      // Wave & score
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`WAVE ${currentWave} · SCORE ${score.toLocaleString()} · ${combo}x`, width - 14, 20);

      ctx.restore();

      animFrameIdRef.current = requestAnimationFrame(render);
    };

    animFrameIdRef.current = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [isPaused, onTriggerIntervention, gameStatusText, currentWave, score, combo, difficulty]);

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl flex flex-col">
      <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-[460px] bg-slate-950 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={640}
          height={400}
          className="w-full h-full object-contain cursor-crosshair"
          onClick={() => {
            // Interactive manual pulse test
            sound.playLaser();
            laserBeamsRef.current.push({
              startX: robotRef.current.x + 20,
              startY: robotRef.current.y,
              targetX: 580,
              targetY: robotRef.current.y,
              life: 15,
              width: 4
            });
          }}
        />

        {/* Floating bottleneck intervention banner when paused */}
        {isPaused && (
          <div className="absolute inset-x-4 bottom-4 p-3 rounded-lg bg-red-950/90 border border-red-500/50 backdrop-blur-md flex items-center justify-between text-xs text-red-200 animate-pulse">
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold tracking-wider text-red-400">CRITICAL BOTTLENECK</span>
              <span>· Threat vector closing in. Optimize algorithm in editor to restore grid!</span>
            </div>
            <span className="font-mono text-red-400 font-medium">PRESS COMPILE & DEPLOY</span>
          </div>
        )}
      </div>

      {/* Under-canvas telemetry strip */}
      <div className="px-4 py-2 bg-slate-900/80 border-t border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
        <div className="flex items-center gap-3">
          <span>CONTROLS: <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">W/S</kbd> or <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">↑/↓</kbd> Lign Steer</span>
          <span>·</span>
          <span>CLICK ARENA: Fire EMP Pulse</span>
        </div>
        <div className="flex items-center gap-2">
          <span>GRID REFRESH: 60 FPS</span>
          <span>·</span>
          <span className="text-emerald-400">SANDBOX ARMED</span>
        </div>
      </div>
    </div>
  );
};
