// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/components/ArenaCanvas.tsx
// =============================================================================
import React, { useRef, useEffect, useCallback, useState } from 'react';
import { sound } from '../utils/sound.ts';
import type { GazeDirection } from '../utils/eyeControl.ts';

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
  fakeShotHits?: number;
  fakeShotBaseRadius?: number;
  hitFlashUntil?: number;
  hitImpactX?: number;
  hitImpactY?: number;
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
  gravity?: number;
  drag?: number;
  rotation?: number;
  spin?: number;
  isDebris?: boolean;
  isSpark?: boolean;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  opacity: number;
  color: string;
  lineWidth: number;
  growthSpeed: number;
}

interface ImpactFlash {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface WaveTransition {
  fromWave: number;
  toWave: number;
  startedAt: number;
  duration: number;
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

interface EmpProjectile {
  x: number;
  y: number;
  speed: number;
  radius: number;
  life: number;
}

const ARENA_CELL_SIZE = 40;
const ARENA_COLUMNS = 16;
const ARENA_ROWS = 10;
const ARENA_LANES = [120, 220, 320];
const FAKE_SHOT_AMMO_PER_WAVE = 200;

function getRedLineX(difficulty: 'easy' | 'normal' | 'nightmare'): number {
  return difficulty === 'nightmare' ? 260 : difficulty === 'easy' ? 170 : 220;
}

function getWaveAccent(wave: number): string {
  return ['#fbbf24', '#93c5fd', '#a3e635', '#e879f9', '#22d3ee', '#facc15'][Math.max(0, Math.min(5, wave - 1))];
}

function drawWaveBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  wave: number,
  time: number
): void {
  const phase = time * 0.001;
  const palettes = [
    ['#2b160e', '#9a4f20'],
    ['#030617', '#17123d'],
    ['#100b2e', '#34205e'],
    ['#061a2b', '#12395a'],
    ['#35120e', '#9c3422'],
    ['#02030a', '#111027']
  ];
  const [topColor, bottomColor] = palettes[Math.max(0, Math.min(5, wave - 1))];
  const background = ctx.createLinearGradient(0, 0, width * 0.25, height);
  background.addColorStop(0, topColor);
  background.addColorStop(1, bottomColor);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  if (wave === 1 || wave === 5) {
    const isMars = wave === 5;
    const sunX = width * (isMars ? 0.8 : 0.76);
    const sunY = height * (isMars ? 0.23 : 0.2);
    const sunRadius = isMars ? 58 : 38;
    const sun = ctx.createRadialGradient(sunX - 10, sunY - 12, 3, sunX, sunY, sunRadius);
    sun.addColorStop(0, isMars ? '#fed7aa' : '#fef3c7');
    sun.addColorStop(0.55, isMars ? '#f97316' : '#fbbf24');
    sun.addColorStop(1, isMars ? 'rgba(249, 115, 22, 0)' : 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    ctx.fill();

    if (isMars) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius * 0.72, 0, Math.PI * 2);
      ctx.clip();
      for (let crater = 0; crater < 7; crater++) {
        const x = sunX - 42 + (crater * 31) % 82;
        const y = sunY - 34 + (crater * 23) % 68;
        ctx.fillStyle = 'rgba(88, 28, 16, 0.24)';
        ctx.beginPath();
        ctx.ellipse(x, y, 4 + crater % 4, 2 + crater % 3, crater * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let layer = 0; layer < 3; layer++) {
      const baseY = height * (0.57 + layer * 0.12);
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 20) {
        const ridge = Math.sin(x * (isMars ? 0.011 : 0.008) + layer * 1.8 + phase * (isMars ? 0.08 : 0.025)) * (12 + layer * 5);
        ctx.lineTo(x, baseY + ridge);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = isMars
        ? `rgba(${layer === 0 ? '197, 77, 47' : '92, 35, 29'}, ${0.12 + layer * 0.07})`
        : `rgba(${layer === 0 ? '217, 119, 54' : '120, 61, 35'}, ${0.1 + layer * 0.06})`;
      ctx.fill();
    }

  } else if (wave === 2) {
    const nebula = ctx.createRadialGradient(width * 0.72, height * 0.45, 0, width * 0.72, height * 0.45, width * 0.48);
    nebula.addColorStop(0, 'rgba(109, 40, 217, 0.23)');
    nebula.addColorStop(0.6, 'rgba(30, 64, 175, 0.1)');
    nebula.addColorStop(1, 'rgba(3, 6, 23, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, width, height);

    const planetX = width * 0.78;
    const planetY = height * 0.34;
    const planet = ctx.createRadialGradient(planetX - 18, planetY - 20, 2, planetX, planetY, 62);
    planet.addColorStop(0, '#dbeafe');
    planet.addColorStop(0.2, '#60a5fa');
    planet.addColorStop(0.75, '#1e3a8a');
    planet.addColorStop(1, '#0f172a');
    ctx.fillStyle = planet;
    ctx.beginPath();
    ctx.arc(planetX, planetY, 54, 0, Math.PI * 2);
    ctx.fill();
    for (let star = 0; star < 76; star++) {
      const speed = 0.006 + star % 4 * 0.003;
      const x = (star * 97 + time * speed) % width;
      const y = (star * 53 + Math.sin(phase * 0.3 + star) * 4) % height;
      ctx.fillStyle = `rgba(219, 234, 254, ${0.2 + (Math.sin(phase * 2 + star) + 1) * 0.2})`;
      ctx.fillRect(x, y, star % 13 === 0 ? 2 : 1, star % 13 === 0 ? 2 : 1);
    }
  } else if (wave === 3) {
    const dimensionGlow = ctx.createRadialGradient(width * 0.75, height * 0.5, 0, width * 0.75, height * 0.5, width * 0.48);
    dimensionGlow.addColorStop(0, 'rgba(139, 92, 246, 0.2)');
    dimensionGlow.addColorStop(1, 'rgba(76, 29, 149, 0)');
    ctx.fillStyle = dimensionGlow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width * 0.75, height * 0.49);
    ctx.rotate(phase * 0.12);
    const cubeSize = 55 + Math.sin(phase * 1.3) * 5;
    for (let layer = 0; layer < 2; layer++) {
      const offset = layer === 0 ? -cubeSize * 0.55 : cubeSize * 0.55;
      ctx.fillStyle = layer === 0 ? 'rgba(196, 181, 253, 0.1)' : 'rgba(129, 140, 248, 0.14)';
      ctx.fillRect(offset - cubeSize / 2, offset - cubeSize / 2, cubeSize, cubeSize);
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(221, 214, 254, 0.58)';
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.fillText('O(n log n)', width * 0.63, height * 0.23);
    ctx.fillText('Σ  Δ  ∞', width * 0.82, height * 0.72);
  } else if (wave === 4) {
    const fieldGlow = ctx.createRadialGradient(width * 0.75, height * 0.48, 0, width * 0.75, height * 0.48, width * 0.46);
    fieldGlow.addColorStop(0, 'rgba(8, 145, 178, 0.2)');
    fieldGlow.addColorStop(1, 'rgba(8, 47, 73, 0)');
    ctx.fillStyle = fieldGlow;
    ctx.fillRect(0, 0, width, height);

    const atomX = width * 0.76;
    const atomY = height * 0.48;
    const nucleus = ctx.createRadialGradient(atomX, atomY, 1, atomX, atomY, 24);
    nucleus.addColorStop(0, 'rgba(207, 250, 254, 0.88)');
    nucleus.addColorStop(0.35, 'rgba(34, 211, 238, 0.45)');
    nucleus.addColorStop(1, 'rgba(8, 145, 178, 0)');
    ctx.fillStyle = nucleus;
    ctx.beginPath();
    ctx.arc(atomX, atomY, 24, 0, Math.PI * 2);
    ctx.fill();
    for (let orbit = 0; orbit < 3; orbit++) {
      const angle = phase * (orbit % 2 === 0 ? 0.22 : -0.22) + orbit * Math.PI / 3;
      const electronAngle = phase * 1.8 + orbit * Math.PI * 2 / 3;
      const electronX = atomX + Math.cos(electronAngle) * 76 * Math.cos(angle) - Math.sin(electronAngle) * 27 * Math.sin(angle);
      const electronY = atomY + Math.cos(electronAngle) * 76 * Math.sin(angle) + Math.sin(electronAngle) * 27 * Math.cos(angle);
      ctx.fillStyle = '#cffafe';
      ctx.beginPath();
      ctx.arc(electronX, electronY, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const holeX = width * 0.76;
    const holeY = height * 0.48;
    const lensGlow = ctx.createRadialGradient(holeX, holeY, 28, holeX, holeY, 112);
    lensGlow.addColorStop(0, 'rgba(2, 3, 10, 0.98)');
    lensGlow.addColorStop(0.35, 'rgba(2, 3, 10, 0.92)');
    lensGlow.addColorStop(0.55, 'rgba(167, 139, 250, 0.24)');
    lensGlow.addColorStop(0.68, 'rgba(249, 115, 22, 0.34)');
    lensGlow.addColorStop(1, 'rgba(76, 29, 149, 0)');
    ctx.fillStyle = lensGlow;
    ctx.fillRect(holeX - 120, holeY - 120, 240, 240);

    ctx.save();
    ctx.translate(holeX, holeY);
    ctx.rotate(phase * 0.1);
    ctx.scale(1, 0.32);
    const accretionDisk = ctx.createRadialGradient(0, 0, 32, 0, 0, 100);
    accretionDisk.addColorStop(0, 'rgba(2, 3, 10, 0.98)');
    accretionDisk.addColorStop(0.43, 'rgba(249, 115, 22, 0.34)');
    accretionDisk.addColorStop(0.65, 'rgba(167, 139, 250, 0.3)');
    accretionDisk.addColorStop(1, 'rgba(76, 29, 149, 0)');
    ctx.fillStyle = accretionDisk;
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(holeX, holeY);
    const eventHorizon = ctx.createRadialGradient(-8, -8, 2, 0, 0, 38);
    eventHorizon.addColorStop(0, '#000000');
    eventHorizon.addColorStop(0.8, '#03030a');
    eventHorizon.addColorStop(1, '#312e81');
    ctx.fillStyle = eventHorizon;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (let star = 0; star < 52; star++) {
      const x = (star * 113 + time * (0.003 + star % 3 * 0.002)) % width;
      const y = (star * 67) % height;
      ctx.fillStyle = `rgba(221, 214, 254, ${0.18 + (Math.sin(phase * 2 + star) + 1) * 0.18})`;
      ctx.fillRect(x, y, star % 11 === 0 ? 2 : 1, star % 11 === 0 ? 2 : 1);
    }
  }

}

function drawThreatPolygon(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sides: number,
  rotation = -Math.PI / 2
): void {
  ctx.beginPath();
  for (let side = 0; side < sides; side++) {
    const angle = rotation + side * Math.PI * 2 / sides;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (side === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawThreatSprite(
  ctx: CanvasRenderingContext2D,
  enemy: Threat,
  wave: number,
  time: number
): void {
  const radius = enemy.radius;
  const phase = time * 0.001;
  const bossAccent = wave === 6 ? '#fde68a' : '#a5f3fc';

  ctx.save();
  ctx.shadowColor = enemy.color;
  ctx.shadowBlur = 12;

  if (enemy.type === 'buffer_stalker') {
    ctx.rotate(Math.sin(phase * 1.4) * 0.08);
    const shell = ctx.createLinearGradient(-radius, -radius, radius, radius);
    shell.addColorStop(0, '#ecfeff');
    shell.addColorStop(0.28, '#22d3ee');
    shell.addColorStop(1, '#0e7490');
    drawThreatPolygon(ctx, radius, 6, phase * 0.15);
    ctx.fillStyle = shell;
    ctx.fill();
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = Math.max(1, radius * 0.07);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#083344';
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.08, radius * 0.58, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.18, 0, radius * 0.1, radius * 0.14, 0, 0, Math.PI * 2);
    ctx.ellipse(radius * 0.18, 0, radius * 0.1, radius * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0fdfa';
    ctx.beginPath();
    ctx.arc(0, radius * 0.48, radius * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.type === 'mach_interceptor') {
    const missile = ctx.createLinearGradient(0, -radius, 0, radius);
    missile.addColorStop(0, '#fef9c3');
    missile.addColorStop(0.24, '#facc15');
    missile.addColorStop(0.7, '#b45309');
    missile.addColorStop(1, '#422006');
    ctx.beginPath();
    ctx.moveTo(-radius * 1.3, 0);
    ctx.lineTo(-radius * 0.62, -radius * 0.52);
    ctx.lineTo(radius * 0.62, -radius * 0.4);
    ctx.lineTo(radius, -radius * 0.18);
    ctx.lineTo(radius, radius * 0.18);
    ctx.lineTo(radius * 0.62, radius * 0.4);
    ctx.lineTo(-radius * 0.62, radius * 0.52);
    ctx.closePath();
    ctx.fillStyle = missile;
    ctx.fill();
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = Math.max(1, radius * 0.07);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#713f12';
    ctx.beginPath();
    ctx.moveTo(radius * 0.35, -radius * 0.32);
    ctx.lineTo(radius * 0.92, -radius * 0.82);
    ctx.lineTo(radius * 0.76, -radius * 0.12);
    ctx.closePath();
    ctx.moveTo(radius * 0.35, radius * 0.32);
    ctx.lineTo(radius * 0.92, radius * 0.82);
    ctx.lineTo(radius * 0.76, radius * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.25, 0, radius * 0.15, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    const exhaustPulse = 0.8 + (Math.sin(phase * 12) + 1) * 0.15;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(radius * 0.88, -radius * 0.16);
    ctx.lineTo(radius * (1.2 + exhaustPulse * 0.2), 0);
    ctx.lineTo(radius * 0.88, radius * 0.16);
    ctx.closePath();
    ctx.fill();
  } else if (enemy.type === 'flux_marauder') {
    ctx.save();
    ctx.rotate(-phase * 0.8);
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.8)';
    ctx.lineWidth = Math.max(1, radius * 0.06);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.2, radius * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const shell = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.08, 0, 0, radius);
    shell.addColorStop(0, '#f7fee7');
    shell.addColorStop(0.4, '#a3e635');
    shell.addColorStop(1, '#365314');
    drawThreatPolygon(ctx, radius * 0.84, 3, phase * 0.35 - Math.PI / 2);
    ctx.fillStyle = shell;
    ctx.fill();
    ctx.strokeStyle = '#ecfccb';
    ctx.lineWidth = Math.max(1, radius * 0.07);
    ctx.stroke();

    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    for (let node = 0; node < 2; node++) {
      const angle = phase * 2 + node * Math.PI;
      ctx.fillStyle = '#d9f99d';
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * radius * 1.05, Math.sin(angle) * radius * 0.42, radius * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (enemy.type === 'resonance_core') {
    ctx.save();
    ctx.rotate(phase * 0.35);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
    ctx.lineWidth = Math.max(1, radius * 0.07);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.22, radius * 0.58, Math.PI / 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const crystal = ctx.createLinearGradient(-radius, -radius, radius, radius);
    crystal.addColorStop(0, '#fdf4ff');
    crystal.addColorStop(0.35, '#e879f9');
    crystal.addColorStop(1, '#701a75');
    drawThreatPolygon(ctx, radius * 0.86, 4, Math.PI / 4 + Math.sin(phase) * 0.05);
    ctx.fillStyle = crystal;
    ctx.fill();
    ctx.strokeStyle = '#fae8ff';
    ctx.lineWidth = Math.max(1, radius * 0.08);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(250, 232, 255, 0.85)';
    ctx.lineWidth = Math.max(1, radius * 0.045);
    ctx.beginPath();
    ctx.moveTo(-radius * 0.42, radius * 0.42);
    ctx.lineTo(0, -radius * 0.48);
    ctx.lineTo(radius * 0.42, radius * 0.42);
    ctx.stroke();
    ctx.fillStyle = '#ecfeff';
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.18 + (Math.sin(phase * 5) + 1) * 0.035), 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.isBoss) {
    ctx.save();
    ctx.rotate(phase * (wave === 6 ? -0.12 : 0.08));
    const armor = ctx.createLinearGradient(-radius, -radius, radius, radius);
    armor.addColorStop(0, wave === 6 ? '#fef9c3' : '#ecfeff');
    armor.addColorStop(0.24, wave === 6 ? '#f59e0b' : '#22d3ee');
    armor.addColorStop(0.72, wave === 6 ? '#a16207' : '#0e7490');
    armor.addColorStop(1, wave === 6 ? '#422006' : '#083344');
    drawThreatPolygon(ctx, radius, wave === 6 ? 8 : 6, wave === 6 ? Math.PI / 8 : Math.PI / 6);
    ctx.fillStyle = armor;
    ctx.fill();
    ctx.strokeStyle = bossAccent;
    ctx.lineWidth = Math.max(1.5, radius * 0.075);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = wave === 6 ? '#fef3c7' : '#cffafe';
    ctx.lineWidth = Math.max(1, radius * 0.055);
    ctx.beginPath();
    ctx.moveTo(-radius * 0.74, -radius * 0.28);
    ctx.lineTo(-radius * 1.18, -radius * 0.7);
    ctx.lineTo(-radius * 0.55, -radius * 0.62);
    ctx.moveTo(-radius * 0.74, radius * 0.28);
    ctx.lineTo(-radius * 1.18, radius * 0.7);
    ctx.lineTo(-radius * 0.55, radius * 0.62);
    ctx.moveTo(radius * 0.66, -radius * 0.42);
    ctx.lineTo(radius * 1.08, -radius * 0.72);
    ctx.moveTo(radius * 0.66, radius * 0.42);
    ctx.lineTo(radius * 1.08, radius * 0.72);
    ctx.stroke();

    const core = ctx.createRadialGradient(-radius * 0.12, -radius * 0.16, radius * 0.04, 0, 0, radius * 0.56);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.32, bossAccent);
    core.addColorStop(1, wave === 6 ? '#854d0e' : '#164e63');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = Math.max(1, radius * 0.045);
    ctx.stroke();

    ctx.fillStyle = wave === 6 ? '#fef3c7' : '#cffafe';
    for (let node = 0; node < 3; node++) {
      const angle = phase * 1.5 + node * Math.PI * 2 / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * radius * 0.72, Math.sin(angle) * radius * 0.72, radius * 0.075, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    const shell = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.08, 0, 0, radius);
    shell.addColorStop(0, '#f8fafc');
    shell.addColorStop(0.35, enemy.color);
    shell.addColorStop(1, '#0f172a');
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(1, radius * 0.07);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-radius * 0.12, -radius * 0.08, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.rotate(-phase * 0.32);
  ctx.globalAlpha = 0.58;
  ctx.strokeStyle = enemy.color;
  ctx.lineWidth = Math.max(0.8, radius * 0.035);
  ctx.setLineDash([radius * 0.2, radius * 0.12]);
  ctx.lineDashOffset = -phase * radius * 0.55;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.14, radius * 0.78, Math.PI * 0.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowColor = enemy.color;
  ctx.shadowBlur = 7;
  ctx.fillStyle = '#f8fafc';
  for (let node = 0; node < 2; node++) {
    const angle = phase * 1.4 + node * Math.PI;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * radius * 1.14, Math.sin(angle) * radius * 0.78, Math.max(1.2, radius * 0.065), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const hitFlash = enemy.hitFlashUntil ? Math.max(0, (enemy.hitFlashUntil - time) / 180) : 0;
  if (hitFlash > 0) {
    const impactX = enemy.hitImpactX ?? -radius * 0.6;
    const impactY = enemy.hitImpactY ?? 0;
    const impactRadius = radius * (0.45 + (1 - hitFlash) * 0.25);
    const impactGlow = ctx.createRadialGradient(impactX, impactY, 0, impactX, impactY, impactRadius);
    impactGlow.addColorStop(0, `rgba(255, 255, 255, ${hitFlash})`);
    impactGlow.addColorStop(0.35, enemy.color);
    impactGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.save();
    ctx.globalAlpha = hitFlash;
    ctx.fillStyle = impactGlow;
    ctx.beginPath();
    ctx.arc(impactX, impactY, impactRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, radius * 0.055);
    for (let spark = 0; spark < 4; spark++) {
      const angle = spark * Math.PI / 2 + time * 0.012;
      ctx.beginPath();
      ctx.moveTo(impactX + Math.cos(angle) * radius * 0.22, impactY + Math.sin(angle) * radius * 0.22);
      ctx.lineTo(impactX + Math.cos(angle) * radius * 0.62, impactY + Math.sin(angle) * radius * 0.62);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function getArenaCell(x: number, y: number): number {
  const column = Math.max(0, Math.min(ARENA_COLUMNS - 1, Math.floor(x / ARENA_CELL_SIZE)));
  const row = Math.max(0, Math.min(ARENA_ROWS - 1, Math.floor(y / ARENA_CELL_SIZE)));
  return row * ARENA_COLUMNS + column;
}

interface ArenaCanvasProps {
  currentWave: number;
  transitionFromWave?: number | null;
  difficulty: 'easy' | 'normal' | 'nightmare';
  autoPilotEnabled: boolean;
  isPaused: boolean;
  gameOver: boolean;
  onThreatsDuplicated: (count: number) => void;
  onGameOver: () => void;
  gameStatusText: string;
  score: number;
  combo: number;
  laserTriggerSignal: number; // incremented whenever code compiles successfully
  eyeMovement: { direction: GazeDirection; sequence: number };
  eyeFireSignal: number;
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  currentWave,
  transitionFromWave = null,
  difficulty,
  autoPilotEnabled,
  isPaused,
  gameOver,
  onThreatsDuplicated,
  onGameOver,
  gameStatusText,
  score,
  combo,
  laserTriggerSignal,
  eyeMovement,
  eyeFireSignal
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fakeShotAmmo, setFakeShotAmmo] = useState(FAKE_SHOT_AMMO_PER_WAVE);
  const [pathfindingError, setPathfindingError] = useState<string | null>(null);
  const fakeShotAmmoRef = useRef(FAKE_SHOT_AMMO_PER_WAVE);
  const autoPilotPathPendingRef = useRef(false);
  const autoPilotEnabledRef = useRef(autoPilotEnabled);
  autoPilotEnabledRef.current = autoPilotEnabled;

  const requestAutoPilotMove = useCallback(async (
    startCell: number,
    goalCell: number,
    maxColumn: number,
    threatCells: number[]
  ) => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3_000);
    try {
      const response = await fetch('/api/arena/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startCell, goalCell, maxColumn, threatCells }),
        signal: controller.signal
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = typeof body === 'object' && body !== null &&
          typeof (body as { error?: unknown }).error === 'string'
          ? (body as { error: string }).error
          : `Python Minimax request failed with status ${response.status}.`;
        throw new Error(message);
      }

      const nextCell = typeof body === 'object' && body !== null
        ? (body as { nextCell?: unknown }).nextCell
        : undefined;
      if (
        typeof nextCell !== 'number' ||
        !Number.isInteger(nextCell) ||
        nextCell < 0 ||
        nextCell >= ARENA_COLUMNS * ARENA_ROWS ||
        nextCell % ARENA_COLUMNS > maxColumn ||
        Math.abs(Math.floor(nextCell / ARENA_COLUMNS) - Math.floor(startCell / ARENA_COLUMNS)) +
          Math.abs(nextCell % ARENA_COLUMNS - startCell % ARENA_COLUMNS) > 1
      ) {
        throw new Error('Python Minimax returned an invalid Auto-Pilot move.');
      }

      setPathfindingError(null);
      if (!autoPilotEnabledRef.current) return;
      robotRef.current.targetX =
        (nextCell % ARENA_COLUMNS) * ARENA_CELL_SIZE + ARENA_CELL_SIZE / 2;
      robotRef.current.targetY =
        Math.floor(nextCell / ARENA_COLUMNS) * ARENA_CELL_SIZE + ARENA_CELL_SIZE / 2;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Python Minimax request failed.';
      console.error('Python Auto-Pilot minimax request failed:', error);
      setPathfindingError(message);
    } finally {
      autoPilotPathPendingRef.current = false;
      window.clearTimeout(timeoutId);
    }
  }, []);

  // Automaton state
  const robotRef = useRef({
    x: 70,
    y: 220,
    targetX: 70,
    targetY: 220,
    width: 48,
    height: 48,
    health: 100,
    shield: 100,
    firing: false
  });

  const threatsRef = useRef<Threat[]>([]);
  const nextAutoPilotDecisionAtRef = useRef<number>(0);
  const redLineTriggeredIdsRef = useRef<Set<string>>(new Set());
  const enemyApproachTriggeredIdsRef = useRef<Set<string>>(new Set());
  const cloneSequenceRef = useRef<number>(0);
  const gameEndedRef = useRef<boolean>(false);
  const processedLaserTriggerSignalRef = useRef(laserTriggerSignal);
  const processedEyeMovementSequenceRef = useRef(eyeMovement.sequence);
  const processedEyeFireSignalRef = useRef(eyeFireSignal);
  const waveElapsedMsRef = useRef(0);
  const previousWaveRef = useRef(transitionFromWave ?? currentWave);
  const waveTransitionRef = useRef<WaveTransition | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const laserBeamsRef = useRef<LaserBeam[]>([]);
  const empProjectilesRef = useRef<EmpProjectile[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const impactFlashesRef = useRef<ImpactFlash[]>([]);
  const animFrameIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(performance.now());

  const triggerEnemyDestruction = useCallback((threat: Threat, text: string) => {
    const radius = threat.radius;
    shockwavesRef.current.push(
      {
        x: threat.x,
        y: threat.y,
        r: radius * 0.2,
        maxR: Math.max(64, radius * 3.8),
        opacity: 1,
        color: '#f8fafc',
        lineWidth: 3,
        growthSpeed: 5.2
      },
      {
        x: threat.x,
        y: threat.y,
        r: radius * 0.55,
        maxR: Math.max(92, radius * 5.2),
        opacity: 0.8,
        color: threat.color,
        lineWidth: 2,
        growthSpeed: 3.2
      }
    );
    impactFlashesRef.current.push({
      x: threat.x,
      y: threat.y,
      radius: Math.max(22, radius * 2.2),
      life: 9,
      maxLife: 9,
      color: threat.color
    });

    const particleCount = Math.max(28, Math.min(42, Math.round(radius * 1.1)));
    const debrisCount = Math.floor(particleCount * 0.3);
    for (let index = 0; index < particleCount; index++) {
      const angle = Math.random() * Math.PI * 2;
      const isDebris = index < debrisCount;
      const speed = isDebris ? 1.2 + Math.random() * 4 : 2 + Math.random() * 6;
      const colorRoll = Math.random();
      particlesRef.current.push({
        x: threat.x + Math.cos(angle) * radius * 0.18,
        y: threat.y + Math.sin(angle) * radius * 0.18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: isDebris ? 30 + Math.random() * 22 : 18 + Math.random() * 20,
        maxLife: isDebris ? 52 : 38,
        color: colorRoll > 0.62 ? '#f8fafc' : colorRoll > 0.3 ? threat.color : '#fbbf24',
        size: isDebris ? 3 + Math.random() * 4 : 1.5 + Math.random() * 3,
        gravity: isDebris ? 0.08 + Math.random() * 0.08 : 0.015,
        drag: isDebris ? 0.985 : 0.97,
        rotation: angle,
        spin: (Math.random() - 0.5) * 0.24,
        isDebris
      });
    }

    floatingTextsRef.current.push({
      id: Date.now() + Math.random(),
      text,
      x: threat.x - 45,
      y: threat.y - radius - 24,
      life: 60,
      color: text === 'PATCH DEPLOYED! VAPORIZED' ? '#34d399' : threat.color
    });
  }, []);

  const applyEmpImpact = useCallback((target: Threat, impactY: number) => {
    sound.playEmpExplosion();
    const hitCount = (target.fakeShotHits ?? 0) + 1;
    const hitRadius = target.radius;
    const verticalOffset = impactY - target.y;
    target.fakeShotHits = hitCount;
    target.fakeShotBaseRadius ??= target.radius;
    target.radius = target.fakeShotBaseRadius * Math.pow(0.82, hitCount);
    target.hp = Math.max(0, target.maxHp * (1 - hitCount / 5));
    const impactX = -Math.sqrt(Math.max(0, hitRadius ** 2 - verticalOffset ** 2));
    target.hitFlashUntil = performance.now() + 180;
    target.hitImpactX = impactX;
    target.hitImpactY = verticalOffset;
    shockwavesRef.current.push({
      x: target.x + impactX,
      y: target.y + verticalOffset,
      r: 1,
      maxR: Math.max(14, target.radius * 0.9),
      opacity: 1,
      color: '#f8fafc',
      lineWidth: 1.5,
      growthSpeed: 2.4
    });
    for (let spark = 0; spark < 9; spark++) {
      const angle = Math.PI + (Math.random() - 0.5) * Math.PI * 1.5;
      const speed = 1.5 + Math.random() * 3.5;
      particlesRef.current.push({
        x: target.x + impactX,
        y: target.y + verticalOffset,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 8 + Math.random() * 8,
        maxLife: 16,
        color: spark % 3 === 0 ? target.color : '#f8fafc',
        size: 1.2 + Math.random() * 1.8,
        gravity: 0.025,
        drag: 0.92,
        isSpark: true
      });
    }

    if (hitCount >= 5) {
      triggerEnemyDestruction(target, 'TARGET DESTROYED');
      target.active = false;
      target.hp = 0;
      const replacementId = `${target.id}_replacement_${++cloneSequenceRef.current}`;
      const replacementRadius = target.fakeShotBaseRadius ?? target.radius;
      threatsRef.current.push({
        ...target,
        id: replacementId,
        name: `${target.name} Reinforcement`,
        x: 640 + replacementRadius,
        y: ARENA_LANES[Math.floor(Math.random() * ARENA_LANES.length)],
        radius: replacementRadius,
        active: true,
        hp: target.maxHp,
        fakeShotHits: 0,
        fakeShotBaseRadius: undefined,
        hitFlashUntil: undefined,
        hitImpactX: undefined,
        hitImpactY: undefined
      });
    } else {
      floatingTextsRef.current.push({
        id: Date.now() + Math.random(),
        text: `EMP HIT ${hitCount}/5`,
        x: target.x - 40,
        y: target.y - target.radius - 24,
        life: 50,
        color: target.color
      });
    }
  }, [triggerEnemyDestruction]);

  // Initialize threats based on wave
  const spawnWaveThreats = useCallback((wave: number) => {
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
        color: '#22d3ee',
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
        color: '#facc15',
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
          color: '#a3e635',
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
          color: '#a3e635',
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
          color: '#e879f9',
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
          color: '#e879f9',
          active: true
        }
      );
    } else {
      // Waves 5–6: Corrupted Gladiator Boss
      threats.push({
        id: `w5_boss_${wave}`,
        type: 'gladiator_boss',
        name: `Gladiator Titan Prime (Mk.${wave})`,
        x: 600,
        y: 220,
        speed: 0.6,
        maxHp: 300,
        hp: 300,
        radius: wave === 5 ? 30 : 34,
        color: wave === 6 ? '#facc15' : '#22d3ee',
        active: true,
        isBoss: true
      });
    }

    const enemyCount = wave === 5 ? 2 : Math.min(wave, 3);
    const initialThreats = [...threats];
    for (let index = threats.length; index < enemyCount; index++) {
      const source = initialThreats[index % initialThreats.length];
      threats.push({
        ...source,
        id: `${source.id}_reinforcement_${index + 1}`,
        name: source.isBoss ? `Gladiator Titan ${index + 1}` : `${source.name} ${index + 1}`,
        x: wave >= 5 ? 720 + (index - 1) * 80 : 560 + (index % 3) * 40,
        y: wave >= 5
          ? ARENA_LANES[(index + 1) % ARENA_LANES.length]
          : ARENA_LANES[index % ARENA_LANES.length],
        speed: source.speed * (1 + index * 0.08)
      });
    }

    threatsRef.current = threats;
    redLineTriggeredIdsRef.current.clear();
    enemyApproachTriggeredIdsRef.current.clear();
    cloneSequenceRef.current = 0;
  }, []);

  // When wave changes, spawn new threats
  useEffect(() => {
    gameEndedRef.current = gameOver;
    if (gameOver) return;
    if (previousWaveRef.current !== currentWave) {
      waveTransitionRef.current = {
        fromWave: previousWaveRef.current,
        toWave: currentWave,
        startedAt: performance.now(),
        duration: 1700
      };
      previousWaveRef.current = currentWave;
    }
    robotRef.current.x = 70;
    robotRef.current.y = 220;
    robotRef.current.targetX = 70;
    robotRef.current.targetY = 220;
    waveElapsedMsRef.current = 0;
    particlesRef.current = [];
    floatingTextsRef.current = [];
    laserBeamsRef.current = [];
    empProjectilesRef.current = [];
    shockwavesRef.current = [];
    impactFlashesRef.current = [];
    spawnWaveThreats(currentWave);
  }, [gameOver, currentWave, spawnWaveThreats]);

  // Handle laser fire signal from successful compilation
  useEffect(() => {
    if (laserTriggerSignal === processedLaserTriggerSignalRef.current) return;
    processedLaserTriggerSignalRef.current = laserTriggerSignal;
    if (laserTriggerSignal === 0) return;

    fakeShotAmmoRef.current = FAKE_SHOT_AMMO_PER_WAVE;
    setFakeShotAmmo(FAKE_SHOT_AMMO_PER_WAVE);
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

        triggerEnemyDestruction(t, 'PATCH DEPLOYED! VAPORIZED');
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
  }, [laserTriggerSignal, triggerEnemyDestruction]);

  // Handle keyboard movement for robot
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameOver) return;
      const target = e.target;
      if (target instanceof HTMLElement &&
        (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]'))) return;
      const directionByKey: Record<string, [number, number]> = {
        ArrowUp: [0, -1],
        KeyW: [0, -1],
        ArrowDown: [0, 1],
        KeyS: [0, 1],
        ArrowLeft: [-1, 0],
        KeyA: [-1, 0],
        ArrowRight: [1, 0],
        KeyD: [1, 0]
      };
      const direction = directionByKey[e.code];
      if (!direction) return;
      if (e.code.startsWith('Arrow')) e.preventDefault();
      if (autoPilotEnabled) return;
      const maxRobotX = getRedLineX(difficulty) - 35;
      robotRef.current.targetX = Math.max(30, Math.min(maxRobotX, robotRef.current.targetX + direction[0] * 45));
      robotRef.current.targetY = Math.max(30, Math.min(370, robotRef.current.targetY + direction[1] * 45));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [autoPilotEnabled, difficulty, gameOver]);

  useEffect(() => {
    if (eyeMovement.sequence === processedEyeMovementSequenceRef.current) return;
    processedEyeMovementSequenceRef.current = eyeMovement.sequence;
    if (gameOver || isPaused || autoPilotEnabled) return;

    const directionByGaze: Record<GazeDirection, [number, number]> = {
      UP: [0, -1],
      DOWN: [0, 1],
      LEFT: [-1, 0],
      RIGHT: [1, 0],
      CENTER: [0, 0]
    };
    const [deltaX, deltaY] = directionByGaze[eyeMovement.direction];
    if (deltaX === 0 && deltaY === 0) return;
    robotRef.current.targetX = Math.max(
      30,
      Math.min(getRedLineX(difficulty) - 35, robotRef.current.targetX + deltaX * 45)
    );
    robotRef.current.targetY = Math.max(
      30,
      Math.min(370, robotRef.current.targetY + deltaY * 45)
    );
  }, [autoPilotEnabled, difficulty, eyeMovement, gameOver, isPaused]);

  // Main 60 FPS Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isRunning = true;

    const render = (time: number) => {
      if (!isRunning) return;

      const activeWaveTransition = waveTransitionRef.current;
      const waveTransitionProgress = activeWaveTransition
        ? Math.min(1, Math.max(0, (time - activeWaveTransition.startedAt) / activeWaveTransition.duration))
        : 1;
      const isWaveTransitioning = Boolean(activeWaveTransition && waveTransitionProgress < 1);
      if (activeWaveTransition && !isWaveTransitioning) {
        waveTransitionRef.current = null;
      }

      const frameDelta = Math.max(0, time - lastTimeRef.current);
      lastTimeRef.current = time;
      if (!isPaused && !gameOver && !isWaveTransitioning) {
        waveElapsedMsRef.current += frameDelta;
      }

      const width = canvas.width;
      const height = canvas.height;

      // Smooth robot movement
      robotRef.current.x += (robotRef.current.targetX - robotRef.current.x) * 0.12;
      robotRef.current.y += (robotRef.current.targetY - robotRef.current.y) * 0.12;

      drawWaveBackdrop(ctx, width, height, currentWave, time);
      ctx.save();

      if (isWaveTransitioning && activeWaveTransition) {
        const centerX = width / 2;
        const centerY = height / 2;
        const accent = getWaveAccent(activeWaveTransition.toWave);
        const pulse = Math.sin(waveTransitionProgress * Math.PI);
        const flareRadius = Math.max(width, height) * (0.12 + waveTransitionProgress * 0.62);
        const flare = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, flareRadius);
        flare.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
        flare.addColorStop(0.18, accent);
        flare.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.save();
        ctx.globalAlpha = pulse * 0.42;
        ctx.fillStyle = flare;
        ctx.fillRect(0, 0, width, height);

        for (let mote = 0; mote < 34; mote++) {
          const angle = mote * Math.PI * 2 / 34 + waveTransitionProgress * 2.8;
          const distance = 18 + waveTransitionProgress * Math.max(width, height) * (0.34 + (mote % 5) * 0.045);
          const x = centerX + Math.cos(angle) * distance;
          const y = centerY + Math.sin(angle) * distance * 0.58;
          ctx.globalAlpha = pulse * (0.3 + (mote % 4) * 0.1);
          ctx.fillStyle = mote % 3 === 0 ? '#ffffff' : accent;
          ctx.shadowColor = accent;
          ctx.shadowBlur = 9;
          ctx.beginPath();
          ctx.arc(x, y, mote % 6 === 0 ? 2 : 1.2, 0, Math.PI * 2);
          ctx.fill();
        }

        const panelAlpha = Math.max(0, Math.min(1, waveTransitionProgress * 6, (1 - waveTransitionProgress) * 5));
        if (panelAlpha > 0) {
          ctx.globalAlpha = panelAlpha * 0.92;
          ctx.shadowColor = accent;
          ctx.shadowBlur = 20;
          ctx.fillStyle = 'rgba(3, 7, 18, 0.88)';
          ctx.beginPath();
          ctx.roundRect(centerX - 142, centerY - 43, 284, 86, 12);
          ctx.fill();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillText(
            `SECTOR SHIFT ${String(activeWaveTransition.fromWave).padStart(2, '0')} > ${String(activeWaveTransition.toWave).padStart(2, '0')}`,
            centerX,
            centerY - 15
          );
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 24px "JetBrains Mono", monospace';
          ctx.fillText(`WAVE ${String(activeWaveTransition.toWave).padStart(2, '0')}`, centerX, centerY + 10);
          ctx.fillStyle = accent;
          ctx.font = '9px "JetBrains Mono", monospace';
          ctx.fillText('ENVIRONMENT SYNC · THREATS INBOUND', centerX, centerY + 29);
        }
        ctx.restore();
      }

      // Pipeline Bottleneck Threshold Line (Proximity danger zone scaled by difficulty)
      const thresholdX = getRedLineX(difficulty);
      robotRef.current.targetX = Math.min(robotRef.current.targetX, thresholdX - 35);
      robotRef.current.x = Math.min(robotRef.current.x, thresholdX - 35);
      const difficultySpeedMultiplier = difficulty === 'nightmare' ? 1.55 : difficulty === 'easy' ? 0.65 : 1.2;
      const elapsedMinutes = Math.floor(waveElapsedMsRef.current / 60_000);
      const waveSpeedMultiplier = currentWave >= 5 ? 0.75 : 1;
      const speedMultiplier = (difficultySpeedMultiplier + elapsedMinutes * 0.15) * waveSpeedMultiplier;

      ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(thresholdX, 0);
      ctx.lineTo(thresholdX, height);
      ctx.stroke();
      ctx.setLineDash([]);

      // Threshold label
      ctx.fillStyle = '#f87171';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(
        `RED LINE: STRAIGHT APPROACH [${difficulty.toUpperCase()} ${speedMultiplier.toFixed(2)}x]`,
        thresholdX + 8,
        24
      );

      ctx.restore();

      // Update and Draw Threats
      let duplicatedThreatCount = 0;
      const pendingClones: Threat[] = [];

      threatsRef.current.forEach((enemy) => {
        if (!enemy.active || gameEndedRef.current) return;

        if (!isPaused && !isWaveTransitioning) {
          if (
            autoPilotEnabled &&
            !autoPilotPathPendingRef.current &&
            time >= nextAutoPilotDecisionAtRef.current
          ) {
            nextAutoPilotDecisionAtRef.current = time + 180;
            const startCell = getArenaCell(robotRef.current.x, robotRef.current.y);
            const maxColumn = Math.floor((thresholdX - 35 - ARENA_CELL_SIZE / 2) / ARENA_CELL_SIZE);
            let safestTarget: { cell: number; score: number } | null = null;

            for (let row = 0; row < ARENA_ROWS; row++) {
              for (let column = 0; column <= maxColumn; column++) {
                const goalCell = row * ARENA_COLUMNS + column;
                const targetX = Math.max(30, column * ARENA_CELL_SIZE + ARENA_CELL_SIZE / 2);
                const targetY = Math.max(30, Math.min(370, row * ARENA_CELL_SIZE + ARENA_CELL_SIZE / 2));
                const pathCost =
                  Math.abs(column - (startCell % ARENA_COLUMNS)) +
                  Math.abs(row - Math.floor(startCell / ARENA_COLUMNS));
                const arrivalFrames = Math.min(pathCost * 15, 60);
                const risk = threatsRef.current.reduce((total, threat) => {
                  if (!threat.active) return total;
                  const closestDistance = [0, 20, 40].reduce((closest, framesAhead) => {
                    const travel = threat.speed * speedMultiplier * (arrivalFrames + framesAhead);
                    const predictedX = threat.x - travel;
                    const predictedY = threat.y;
                    return Math.min(closest, Math.hypot(predictedX - targetX, predictedY - targetY));
                  }, Infinity);
                  const clearance = threat.radius + 36;
                  const danger = Math.max(0, clearance - closestDistance);
                  return total + danger * danger;
                }, 0);
                const score = pathCost * 8 + risk;
                if (!safestTarget || score < safestTarget.score) {
                  safestTarget = { cell: goalCell, score };
                }
              }
            }

            if (safestTarget) {
              autoPilotPathPendingRef.current = true;
              const nearbyThreatCells = threatsRef.current
                .filter((threat) => threat.active)
                .map((threat) => getArenaCell(threat.x, threat.y))
                .sort((first, second) =>
                  Math.abs(Math.floor(first / ARENA_COLUMNS) - Math.floor(startCell / ARENA_COLUMNS)) +
                  Math.abs(first % ARENA_COLUMNS - startCell % ARENA_COLUMNS) -
                  Math.abs(Math.floor(second / ARENA_COLUMNS) - Math.floor(startCell / ARENA_COLUMNS)) -
                  Math.abs(second % ARENA_COLUMNS - startCell % ARENA_COLUMNS)
                )
                .slice(0, 8);
              void requestAutoPilotMove(startCell, safestTarget.cell, maxColumn, nearbyThreatCells);
            }
          }

          enemy.x -= enemy.speed * speedMultiplier;

          if (enemy.x < -enemy.radius) {
            enemy.active = false;
            return;
          }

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

        if (
          !isPaused &&
          !isWaveTransitioning &&
          enemy.x <= thresholdX + 140 &&
          !enemyApproachTriggeredIdsRef.current.has(enemy.id)
        ) {
          enemyApproachTriggeredIdsRef.current.add(enemy.id);
          sound.playEnemyApproach(currentWave);
        }

        // Draw Threat Entity
        ctx.save();
        ctx.translate(enemy.x, enemy.y);

        const trailLength = 12 + Math.min(12, enemy.speed * 5);
        const trailGradient = ctx.createLinearGradient(enemy.radius * 0.45, 0, enemy.radius + trailLength, 0);
        trailGradient.addColorStop(0, enemy.color);
        trailGradient.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = trailGradient;
        ctx.lineWidth = Math.max(1.2, enemy.radius * 0.075);
        ctx.lineCap = 'round';
        for (let stream = -1; stream <= 1; stream++) {
          const offset = stream * enemy.radius * 0.28;
          const wave = Math.sin(time * 0.009 + stream) * enemy.radius * 0.08;
          ctx.beginPath();
          ctx.moveTo(enemy.radius * 0.55, offset);
          ctx.quadraticCurveTo(
            enemy.radius * 0.95,
            offset + wave,
            enemy.radius + trailLength,
            offset + wave * 1.5
          );
          ctx.stroke();
        }
        ctx.restore();

        // Danger pulsing aura
        const pulse = Math.sin(time * 0.006) * 4;
        const auraGrad = ctx.createRadialGradient(0, 0, enemy.radius * 0.4, 0, 0, enemy.radius + 8 + pulse);
        auraGrad.addColorStop(0, enemy.color);
        auraGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 8 + pulse, 0, Math.PI * 2);
        ctx.fill();

        drawThreatSprite(ctx, enemy, currentWave, time);

        // Health meter over enemy
        const healthRatio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
        const barW = enemy.radius * 2;
        const barY = -enemy.radius - 14;
        const healthColor = healthRatio > 0.55 ? '#34d399' : healthRatio > 0.25 ? '#fbbf24' : '#fb7185';
        ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
        ctx.fillRect(-barW / 2, barY, barW, 5);
        ctx.strokeStyle = enemy.color;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-barW / 2, barY, barW, 5);
        ctx.fillStyle = healthColor;
        ctx.shadowColor = healthColor;
        ctx.shadowBlur = 5;
        ctx.fillRect(-barW / 2 + 1, barY + 1, (barW - 2) * healthRatio, 3);
        ctx.shadowBlur = 0;
        for (let segment = 1; segment < 6; segment++) {
          const x = -barW / 2 + barW * segment / 6;
          ctx.strokeStyle = 'rgba(2, 6, 23, 0.75)';
          ctx.beginPath();
          ctx.moveTo(x, barY);
          ctx.lineTo(x, barY + 5);
          ctx.stroke();
        }

        const label = enemy.name.split(' ')[0].toUpperCase();
        ctx.font = 'bold 7px "JetBrains Mono", monospace';
        const labelWidth = Math.max(40, ctx.measureText(label).width + 12);
        const labelY = -enemy.radius - 29;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.fillRect(-labelWidth / 2, labelY, labelWidth, 11);
        ctx.strokeStyle = enemy.color;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-labelWidth / 2, labelY, labelWidth, 11);
        ctx.fillStyle = enemy.isBoss ? '#fde68a' : '#e2e8f0';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, labelY + 8);
        if (enemy.isBoss) {
          const actionLabel = redLineTriggeredIdsRef.current.has(enemy.id)
            ? 'STRAIGHT · PASSING'
            : 'STRAIGHT · APPROACH';
          ctx.fillStyle = '#fcd34d';
          ctx.font = '8px "JetBrains Mono", monospace';
          ctx.fillText(actionLabel, 0, enemy.radius + 14);
        }

        ctx.restore();

        if (!isPaused && !isWaveTransitioning && enemy.x <= thresholdX && !redLineTriggeredIdsRef.current.has(enemy.id)) {
          redLineTriggeredIdsRef.current.add(enemy.id);
          // Waves 1–4 duplicate until their wave-specific maximum.
          // Waves 5–6 keep spawning reinforcements after every red-line crossing.
          if (currentWave >= 1 && currentWave <= 4) {
            const maxThreats = difficulty === 'nightmare' ? 16 : difficulty === 'normal' ? 12 : 8;
            const activeCount = threatsRef.current.filter((threat) => threat.active).length + pendingClones.length;
            if (activeCount < maxThreats) {
              const minX = Math.max(thresholdX + enemy.radius + 55, robotRef.current.x + 100);
              const maxX = Math.max(minX, width - enemy.radius - 25);
              const lane = 80 + Math.floor(Math.random() * 8) * 40;
              pendingClones.push({
                ...enemy,
                id: `${enemy.id}_clone_${++cloneSequenceRef.current}`,
                name: `Unknown Duplicate ${cloneSequenceRef.current}`,
                x: minX + Math.random() * (maxX - minX),
                y: lane,
                speed: enemy.speed * 0.72,
                radius: enemy.fakeShotBaseRadius ?? enemy.radius,
                active: true,
                hp: enemy.maxHp,
                fakeShotHits: 0,
                fakeShotBaseRadius: undefined,
                hitFlashUntil: undefined,
                hitImpactX: undefined,
                hitImpactY: undefined
              });
              duplicatedThreatCount++;
            }
          } else if (currentWave >= 5) {
            const minX = Math.max(thresholdX + enemy.radius + 55, robotRef.current.x + 100);
            const maxX = Math.max(minX, width - enemy.radius - 25);
            const lane = 80 + Math.floor(Math.random() * 8) * 40;
            pendingClones.push({
              ...enemy,
              id: `${enemy.id}_reinforcement_${++cloneSequenceRef.current}`,
              name: `Gladiator Reinforcement ${cloneSequenceRef.current}`,
              x: minX + Math.random() * (maxX - minX),
              y: lane,
              speed: enemy.speed,
              radius: enemy.fakeShotBaseRadius ?? enemy.radius,
              active: true,
              hp: enemy.maxHp,
              fakeShotHits: 0,
              fakeShotBaseRadius: undefined,
              hitFlashUntil: undefined,
              hitImpactX: undefined,
              hitImpactY: undefined
            });
            duplicatedThreatCount++;
          }
        }

        if (!isPaused && !isWaveTransitioning && !gameEndedRef.current &&
          Math.hypot(enemy.x - robotRef.current.x, enemy.y - robotRef.current.y) <= enemy.radius + 22) {
          gameEndedRef.current = true;
          onGameOver();
        }
      });

      if (pendingClones.length > 0) {
        threatsRef.current.push(...pendingClones);
        onThreatsDuplicated(duplicatedThreatCount);
      }

      const projectileDelta = Math.min(3, frameDelta / (1000 / 60));
      for (let i = empProjectilesRef.current.length - 1; i >= 0; i--) {
        const projectile = empProjectilesRef.current[i];
        if (!isPaused && !gameOver && !isWaveTransitioning) {
          projectile.x += projectile.speed * projectileDelta;
          projectile.life -= projectileDelta;
          const target = threatsRef.current.find((threat) =>
            threat.active &&
            Math.hypot(projectile.x - threat.x, projectile.y - threat.y) <=
              projectile.radius + threat.radius
          );
          if (target) {
            empProjectilesRef.current.splice(i, 1);
            applyEmpImpact(target, projectile.y);
            continue;
          }
        }

        if (projectile.life <= 0 || projectile.x > width + projectile.radius) {
          empProjectilesRef.current.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
        ctx.lineWidth = projectile.radius * 1.15;
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(projectile.x - 22, projectile.y);
        ctx.lineTo(projectile.x, projectile.y);
        ctx.stroke();
        const projectileGlow = ctx.createRadialGradient(
          projectile.x,
          projectile.y,
          0,
          projectile.x,
          projectile.y,
          projectile.radius * 2
        );
        projectileGlow.addColorStop(0, '#ffffff');
        projectileGlow.addColorStop(0.35, '#67e8f9');
        projectileGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = projectileGlow;
        ctx.beginPath();
        ctx.arc(projectile.x, projectile.y, projectile.radius * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(projectile.x, projectile.y, projectile.radius * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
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
        sw.r += sw.growthSpeed;
        sw.opacity = Math.max(0, 1 - sw.r / sw.maxR);

        ctx.save();
        ctx.globalAlpha = sw.opacity;
        ctx.strokeStyle = sw.color;
        ctx.shadowColor = sw.color;
        ctx.shadowBlur = 10 * sw.opacity;
        ctx.lineWidth = Math.max(0.7, sw.lineWidth * (1 - sw.r / sw.maxR * 0.65));
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (sw.r >= sw.maxR) {
          shockwavesRef.current.splice(i, 1);
        }
      }

      // Draw the short-lived core flash before the drifting debris.
      for (let i = impactFlashesRef.current.length - 1; i >= 0; i--) {
        const flash = impactFlashesRef.current[i];
        flash.life--;
        const progress = 1 - flash.life / flash.maxLife;
        const radius = flash.radius * (0.45 + progress * 0.55);
        const glow = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius);
        glow.addColorStop(0, `rgba(255, 255, 255, ${Math.max(0, 1 - progress)})`);
        glow.addColorStop(0.28, flash.color);
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(flash.x, flash.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (flash.life <= 0) {
          impactFlashesRef.current.splice(i, 1);
        }
      }

      // Draw Particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.vx *= p.drag ?? 1;
        p.vy = p.vy * (p.drag ?? 1) + (p.gravity ?? 0);
        p.x += p.vx;
        p.y += p.vy;
        p.rotation = (p.rotation ?? 0) + (p.spin ?? 0);
        p.life--;

        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }

        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        if (p.isSpark) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(0.7, p.size * alpha);
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 5 * alpha;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
          ctx.stroke();
        } else if (p.isDebris) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.beginPath();
          ctx.moveTo(-p.size * 0.55, -p.size * 0.25);
          ctx.lineTo(p.size * 0.35, -p.size * 0.5);
          ctx.lineTo(p.size * 0.6, p.size * 0.2);
          ctx.lineTo(-p.size * 0.2, p.size * 0.45);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 6 * alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
          ctx.fill();
        }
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

      const robotAccent = isPaused ? '#f87171' : '#2dd4bf';
      const enginePulse = 0.75 + (Math.sin(time * 0.018) + 1) * 0.18;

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

      const shieldPulse = 26 + Math.sin(time * 0.004) * 1.5;
      ctx.strokeStyle = isPaused ? 'rgba(248, 113, 113, 0.3)' : 'rgba(45, 212, 191, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, shieldPulse, shieldPulse * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();

      const exhaust = ctx.createLinearGradient(-40, 0, -18, 0);
      exhaust.addColorStop(0, 'rgba(56, 189, 248, 0)');
      exhaust.addColorStop(0.65, isPaused ? 'rgba(248, 113, 113, 0.7)' : 'rgba(45, 212, 191, 0.72)');
      exhaust.addColorStop(1, 'rgba(226, 232, 240, 0.8)');
      ctx.fillStyle = exhaust;
      for (const engineY of [-8, 8]) {
        ctx.beginPath();
        ctx.moveTo(-20, engineY - 3);
        ctx.lineTo(-20 - 20 * enginePulse, engineY);
        ctx.lineTo(-20, engineY + 3);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-22, -13, 9, 10, 3);
      ctx.roundRect(-22, 3, 9, 10, 3);
      ctx.fill();

      ctx.shadowColor = isPaused ? '#ef4444' : '#14b8a6';
      ctx.shadowBlur = 16;
      const chassis = ctx.createLinearGradient(-18, -17, 18, 17);
      chassis.addColorStop(0, isPaused ? '#fecaca' : '#ccfbf1');
      chassis.addColorStop(0.18, isPaused ? '#ef4444' : '#2dd4bf');
      chassis.addColorStop(0.58, isPaused ? '#991b1b' : '#0f766e');
      chassis.addColorStop(1, '#082f49');
      ctx.fillStyle = chassis;
      ctx.beginPath();
      ctx.moveTo(-18, -9);
      ctx.lineTo(-12, -16);
      ctx.lineTo(7, -16);
      ctx.lineTo(17, -9);
      ctx.lineTo(19, 0);
      ctx.lineTo(14, 11);
      ctx.lineTo(7, 16);
      ctx.lineTo(-12, 15);
      ctx.lineTo(-19, 8);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ccfbf1';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = '#134e4a';
      ctx.beginPath();
      ctx.moveTo(-16, -10);
      ctx.lineTo(-10, -14);
      ctx.lineTo(-7, -8);
      ctx.lineTo(-12, -4);
      ctx.closePath();
      ctx.moveTo(-16, 10);
      ctx.lineTo(-11, 5);
      ctx.lineTo(-7, 10);
      ctx.lineTo(-11, 13);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(204, 251, 241, 0.76)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-5, -12);
      ctx.lineTo(7, -12);
      ctx.moveTo(-5, 12);
      ctx.lineTo(4, 12);
      ctx.stroke();

      const visor = ctx.createLinearGradient(-7, -8, 10, 0);
      visor.addColorStop(0, '#082f49');
      visor.addColorStop(0.3, isPaused ? '#fecaca' : '#ecfeff');
      visor.addColorStop(0.62, isPaused ? '#f87171' : '#67e8f9');
      visor.addColorStop(1, '#164e63');
      ctx.shadowColor = robotAccent;
      ctx.shadowBlur = 8;
      ctx.fillStyle = visor;
      ctx.beginPath();
      ctx.roundRect(-7, -7, 17, 7, 3);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.lineTo(2, -6);
      ctx.lineTo(-1, -4);
      ctx.lineTo(-5, -4);
      ctx.closePath();
      ctx.fill();

      const reactor = ctx.createRadialGradient(0, 5, 1, 0, 5, 6);
      reactor.addColorStop(0, '#ffffff');
      reactor.addColorStop(0.35, robotAccent);
      reactor.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = reactor;
      ctx.beginPath();
      ctx.arc(0, 5, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(12, -5, 12, 10, 3);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(15, -3, 10, 6);
      ctx.fillStyle = isPaused ? '#fca5a5' : '#a5f3fc';
      ctx.shadowColor = robotAccent;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(25, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-4, -20, 10, 4, 2);
      ctx.fill();
      ctx.fillStyle = robotAccent;
      ctx.beginPath();
      ctx.arc(1, -21, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fillRect(-22, -32, 44, 4);
      ctx.fillStyle = robotAccent;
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
  }, [isPaused, gameOver, autoPilotEnabled, requestAutoPilotMove, onThreatsDuplicated, onGameOver, gameStatusText, currentWave, score, combo, difficulty, applyEmpImpact]);

  const fireEmpProjectile = useCallback(() => {
    if (fakeShotAmmoRef.current === 0 || gameOver) return;
    fakeShotAmmoRef.current -= 1;
    setFakeShotAmmo(fakeShotAmmoRef.current);
    sound.playLaser();
    empProjectilesRef.current.push({
      x: robotRef.current.x + 24,
      y: robotRef.current.y,
      speed: 13,
      radius: 5,
      life: 80
    });
  }, [gameOver]);

  useEffect(() => {
    if (eyeFireSignal === processedEyeFireSignalRef.current) return;
    processedEyeFireSignalRef.current = eyeFireSignal;
    if (eyeFireSignal > 0) fireEmpProjectile();
  }, [eyeFireSignal, fireEmpProjectile]);

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl flex flex-col">
      <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-[460px] bg-slate-950 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={640}
          height={400}
          className="w-full h-full object-contain cursor-crosshair"
          onClick={fireEmpProjectile}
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
        {pathfindingError && (
          <div
            className="absolute left-3 top-3 max-w-[80%] rounded border border-red-500/70 bg-red-950/90 px-2 py-1 text-[10px] font-mono text-red-200"
            role="alert"
          >
            PYTHON ROUTING ERROR: {pathfindingError}
          </div>
        )}
      </div>

      {/* Under-canvas telemetry strip */}
      <div className="px-4 py-2 bg-slate-900/80 border-t border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <span>{autoPilotEnabled ? 'MINIMAX AUTO-PILOT:' : 'MOVE ROBOT:'}</span>
          <button
            type="button"
            aria-label="Move robot left"
            disabled={gameOver || autoPilotEnabled}
            onClick={() => {
              robotRef.current.targetX = Math.max(30, robotRef.current.targetX - 45);
            }}
            className="rounded bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
          >
            LEFT
          </button>
          <button
            type="button"
            aria-label="Move robot up"
            disabled={gameOver || autoPilotEnabled}
            onClick={() => { robotRef.current.targetY = Math.max(30, robotRef.current.targetY - 45); }}
            className="rounded bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
          >
            UP
          </button>
          <button
            type="button"
            aria-label="Move robot down"
            disabled={gameOver || autoPilotEnabled}
            onClick={() => { robotRef.current.targetY = Math.min(370, robotRef.current.targetY + 45); }}
            className="rounded bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
          >
            DOWN
          </button>
          <button
            type="button"
            aria-label="Move robot right"
            disabled={gameOver || autoPilotEnabled}
            onClick={() => {
              robotRef.current.targetX = Math.min(getRedLineX(difficulty) - 35, robotRef.current.targetX + 45);
            }}
            className="rounded bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
          >
            RIGHT
          </button>
          <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">W/A/S/D</kbd> or <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">Arrow keys</kbd></span>
          <span>·</span>
          <span>CLICK ARENA: FIRE · <span className={fakeShotAmmo === 0 ? 'text-red-400' : 'text-amber-300'}>BULLETS {fakeShotAmmo}/{FAKE_SHOT_AMMO_PER_WAVE}</span></span>
          {fakeShotAmmo === 0 && <span className="text-red-400">· AMMO EMPTY: DEPLOY A SUCCESSFUL PATCH TO RELOAD</span>}
        </div>
        <div className="flex items-center gap-2">
          <span>STRAIGHT-LINE ENEMIES · MINIMAX AUTO-PILOT</span>
          <span>·</span>
          <span className="text-emerald-400">SANDBOX ARMED</span>
        </div>
      </div>
    </div>
  );
};
