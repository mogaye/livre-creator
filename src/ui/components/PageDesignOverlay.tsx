import React, { useEffect, useState } from 'react';
import type { PageDesignConfig } from '../../core/model/types';
import {
  buildPageDesignConfigFromPreset,
  type PageDesignPreset,
} from '../../core/editorial/pageDesigns';

interface PageDesignOverlayProps {
  design: PageDesignConfig;
  widthMm: number;
  heightMm: number;
  isEven: boolean;
  resolvedHeaderText: string;
  pageNumberText: string;
  pageBgColor?: string;
  hideHeader?: boolean;
  hideFooter?: boolean;
  interactive?: boolean;
  onChangeHeaderText?: (nextTemplate: string) => void;
}

function parseHexLuminance(hex?: string): number {
  const raw = (hex || '#000000').replace('#', '').trim();
  const norm =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(norm, 16);
  if (Number.isNaN(num)) return 0.2;
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function renderRuleLines(
  style: PageDesignConfig['topRuleStyle'],
  y: number,
  x1: number,
  x2: number,
  primary: string,
  secondary: string,
  accentStart: 'left' | 'right' = 'right',
  gapWidthMm?: number
) {
  if (style === 'none' || x2 <= x1 + 6) return null;
  const span = x2 - x1;
  const accentLen = Math.min(24, span * 0.2);

  if (style === 'solid') {
    return <line x1={x1} y1={y} x2={x2} y2={y} stroke={primary} strokeWidth={0.55} strokeLinecap="round" />;
  }

  if (style === 'dual-tone') {
    if (accentStart === 'left') {
      const splitX = x1 + accentLen;
      return (
        <g>
          <line x1={x1} y1={y} x2={splitX} y2={y} stroke={secondary} strokeWidth={0.75} strokeLinecap="round" />
          <line x1={splitX + 0.8} y1={y} x2={x2} y2={y} stroke={primary} strokeWidth={0.55} strokeLinecap="round" />
        </g>
      );
    }
    const splitX = x2 - accentLen;
    return (
      <g>
        <line x1={x1} y1={y} x2={splitX} y2={y} stroke={primary} strokeWidth={0.55} strokeLinecap="round" />
        <line x1={splitX + 0.8} y1={y} x2={x2} y2={y} stroke={secondary} strokeWidth={0.75} strokeLinecap="round" />
      </g>
    );
  }

  if (style === 'dot-ended') {
    return (
      <g>
        <line x1={x1 + 2} y1={y} x2={x2 - 2} y2={y} stroke={primary} strokeWidth={0.55} />
        <circle cx={x1 + 1.2} cy={y} r={1.05} fill={primary} />
        <circle cx={x2 - 1.2} cy={y} r={1.05} fill={secondary} />
      </g>
    );
  }

  if (style === 'double-hairline') {
    return (
      <g>
        <line x1={x1} y1={y - 0.75} x2={x2} y2={y - 0.75} stroke={primary} strokeWidth={0.45} />
        <line x1={x1 + 3} y1={y + 0.65} x2={x2 - 3} y2={y + 0.65} stroke={secondary} strokeWidth={0.35} />
      </g>
    );
  }

  if (style === 'dashed-accent') {
    return (
      <line
        x1={x1}
        y1={y}
        x2={x2}
        y2={y}
        stroke={primary}
        strokeWidth={0.55}
        strokeDasharray="2.2 1.8"
        strokeLinecap="round"
      />
    );
  }

  if (style === 'tapered') {
    const mid = (x1 + x2) / 2;
    return (
      <g>
        <polygon points={`${x1},${y} ${mid},${y - 0.5} ${x2},${y} ${mid},${y + 0.5}`} fill={primary} opacity={0.85} />
        <circle cx={mid} cy={y} r={0.95} fill={secondary} />
      </g>
    );
  }

  if (style === 'scallop-wave') {
    const step = 7;
    let d = `M ${x1} ${y}`;
    let cur = x1;
    let up = true;
    while (cur + step <= x2) {
      const mid = cur + step / 2;
      const next = cur + step;
      d += ` Q ${mid} ${y + (up ? -1.3 : 1.3)} ${next} ${y}`;
      cur = next;
      up = !up;
    }
    if (cur < x2) d += ` L ${x2} ${y}`;
    return <path d={d} fill="none" stroke={primary} strokeWidth={0.55} strokeLinecap="round" />;
  }

  if (style === 'zigzag-tooth') {
    const step = 4.2;
    let pts = `${x1},${y}`;
    let cur = x1;
    let sign = -1;
    while (cur + step <= x2) {
      cur += step / 2;
      pts += ` ${cur},${y + sign * 0.9}`;
      cur += step / 2;
      pts += ` ${cur},${y - sign * 0.9}`;
      sign *= -1;
    }
    return (
      <g>
        <polyline points={pts} fill="none" stroke={primary} strokeWidth={0.5} strokeLinejoin="round" />
        <line x1={x1} y1={y + 1.4} x2={x2} y2={y + 1.4} stroke={secondary} strokeWidth={0.35} opacity={0.85} />
      </g>
    );
  }

  if (style === 'morse-cadence') {
    return (
      <g>
        <line
          x1={x1 + 2}
          y1={y}
          x2={x2 - 2}
          y2={y}
          stroke={primary}
          strokeWidth={0.65}
          strokeDasharray="4.8 1.5 1.1 1.5 1.1 1.5"
          strokeLinecap="round"
        />
        <rect x={x1} y={y - 0.8} width={1.6} height={1.6} fill={secondary} />
        <rect x={x2 - 1.6} y={y - 0.8} width={1.6} height={1.6} fill={secondary} />
      </g>
    );
  }

  if (style === 'thick-thin-step') {
    const outerSpan = Math.min(34, span * 0.24);
    return (
      <g>
        <line x1={x1} y1={y} x2={x1 + outerSpan} y2={y} stroke={primary} strokeWidth={1.35} />
        <line x1={x1 + outerSpan + 1} y1={y} x2={x2 - outerSpan - 1} y2={y} stroke={secondary} strokeWidth={0.45} />
        <line x1={x2 - outerSpan} y1={y} x2={x2} y2={y} stroke={primary} strokeWidth={1.35} />
      </g>
    );
  }

  if (style === 'triple-bar') {
    return (
      <g>
        <line x1={x1} y1={y - 1.1} x2={x2} y2={y - 1.1} stroke={primary} strokeWidth={0.4} />
        <line x1={x1 + 2} y1={y} x2={x2 - 2} y2={y} stroke={secondary} strokeWidth={0.55} />
        <line x1={x1} y1={y + 1.1} x2={x2} y2={y + 1.1} stroke={primary} strokeWidth={0.4} />
      </g>
    );
  }

  // split-center
  const gap = Math.max(24, Math.min(span - 8, gapWidthMm ?? Math.min(44, span * 0.34)));
  const cx = (x1 + x2) / 2;
  return (
    <g>
      <line x1={x1} y1={y} x2={cx - gap / 2} y2={y} stroke={primary} strokeWidth={0.55} strokeLinecap="round" />
      <line x1={cx + gap / 2} y1={y} x2={x2} y2={y} stroke={primary} strokeWidth={0.55} strokeLinecap="round" />
    </g>
  );
}

function renderCornerDecor(
  style: PageDesignConfig['cornerStyle'],
  w: number,
  h: number,
  isEven: boolean,
  mirror: boolean,
  primary: string,
  secondary: string,
  accent: string
) {
  if (style === 'none') return null;
  const outerIsLeft = mirror ? isEven : true;
  const ox = outerIsLeft ? 0 : w;
  const dirX = outerIsLeft ? 1 : -1;
  // Autre côté (pour les motifs symétriques aux coins haut/bas)
  const ix = outerIsLeft ? w : 0;
  const dirInX = outerIsLeft ? -1 : 1;

  switch (style) {
    case 'quarter-circle': {
      const r = 9.5;
      const dTop = `M ${ox} 0 L ${ox + dirX * r} 0 A ${r} ${r} 0 0 ${outerIsLeft ? 1 : 0} ${ox} ${r} Z`;
      const cxBot = ox + dirX * 7.5;
      return (
        <g>
          <path d={dTop} fill={secondary} opacity={0.9} />
          <circle cx={cxBot} cy={h - 7.5} r={1.85} fill={primary} />
        </g>
      );
    }

    case 'concentric-arc': {
      const r1 = 9;
      const r2 = 12;
      const sweep = outerIsLeft ? 1 : 0;
      return (
        <g>
          <path
            d={`M ${ox} 0 L ${ox + dirX * r1} 0 A ${r1} ${r1} 0 0 ${sweep} ${ox} ${r1} Z`}
            fill={primary}
          />
          <path
            d={`M ${ox + dirX * r2} 0 A ${r2} ${r2} 0 0 ${sweep} ${ox} ${r2}`}
            fill="none"
            stroke={secondary}
            strokeWidth={0.7}
          />
          <circle cx={ox + dirX * 9.5} cy={10} r={1.55} fill={secondary} />
          <path
            d={`M ${ox} ${h} L ${ox + dirX * r1} ${h} A ${r1} ${r1} 0 0 ${outerIsLeft ? 0 : 1} ${ox} ${h - r1} Z`}
            fill={primary}
          />
          <path
            d={`M ${ox + dirX * r2} ${h} A ${r2} ${r2} 0 0 ${outerIsLeft ? 0 : 1} ${ox} ${h - r2}`}
            fill="none"
            stroke={secondary}
            strokeWidth={0.7}
          />
        </g>
      );
    }

    case 'diagonal-wedge': {
      return (
        <g>
          {/* Angle haut extérieur — strictement dans la bande supérieure */}
          <polygon points={`${ox},0 ${ox + dirX * 14},0 ${ox},11`} fill={primary} />
          <polygon points={`${ox + dirX * 14.5},0 ${ox + dirX * 17.5},0 ${ox},13.5 ${ox},11.3`} fill={secondary} />
          <polygon points={`${ox + dirX * 18},0 ${ox + dirX * 21},0 ${ox},16 ${ox},14`} fill={accent} opacity={0.65} />
          {/* Angle bas extérieur — strictement dans la bande inférieure */}
          <polygon points={`${ox},${h} ${ox + dirX * 14},${h} ${ox},${h - 11}`} fill={primary} />
          <polygon
            points={`${ox + dirX * 14.5},${h} ${ox + dirX * 17.5},${h} ${ox},${h - 13.5} ${ox},${h - 11.3}`}
            fill={secondary}
          />
          <polygon
            points={`${ox + dirX * 18},${h} ${ox + dirX * 21},${h} ${ox},${h - 16} ${ox},${h - 14}`}
            fill={accent}
            opacity={0.65}
          />
        </g>
      );
    }

    case 'double-slash': {
      const topY = 5.2;
      const botY = h - 9.8;
      const renderPair = (baseX: number, dX: number, yStart: number) => {
        const s = 3.6;
        const p1 = `${baseX + dX * 6},${yStart + 4.4} ${baseX + dX * 8.4},${yStart} ${baseX + dX * 10.6},${yStart} ${baseX + dX * 8.2},${yStart + 4.4}`;
        const p2 = `${baseX + dX * 9.8},${yStart + 4.4} ${baseX + dX * 12.2},${yStart} ${baseX + dX * 14.4},${yStart} ${baseX + dX * 12},${yStart + 4.4}`;
        return (
          <g>
            <polygon points={p1} fill={primary} />
            <polygon points={p2} fill={secondary} />
            <rect x={0} y={0} width={0} height={s} fill="none" />
          </g>
        );
      };
      return (
        <g>
          {renderPair(ox, dirX, topY)}
          {renderPair(ox, dirX, botY)}
          {renderPair(ix, dirInX, topY)}
          {renderPair(ix, dirInX, botY)}
        </g>
      );
    }

    case 'three-dots': {
      const renderTrio = (baseX: number, dX: number, y: number) => (
        <g>
          <circle cx={baseX + dX * 7.2} cy={y} r={1.15} fill={primary} />
          <circle cx={baseX + dX * 10.6} cy={y} r={1.15} fill={accent} />
          <circle cx={baseX + dX * 14} cy={y} r={1.15} fill={secondary} />
        </g>
      );
      return (
        <g>
          {renderTrio(ox, dirX, 7.5)}
          {renderTrio(ox, dirX, h - 7.5)}
        </g>
      );
    }

    case 'overlapping-squares': {
      const drawSq = (cx: number, cy: number) => (
        <g>
          <rect x={cx - 1.5} y={cy - 1.5} width={4.2} height={4.2} fill={accent} opacity={0.35} stroke={primary} strokeWidth={0.55} />
          <rect x={cx - 3} y={cy - 3} width={3.2} height={3.2} fill={primary} />
        </g>
      );
      return (
        <g>
          {drawSq(8.5, 7.5)}
          {drawSq(w - 8.5, 7.5)}
          {drawSq(8.5, h - 7.5)}
          {drawSq(w - 8.5, h - 7.5)}
        </g>
      );
    }

    case 'soft-wave': {
      // Ondes compactes confinées aux bandes haute (y<=11mm) et basse (y>=h-11mm), sans manger les flancs
      const waveTop = `M ${ox} 0 L ${ox + dirX * 26} 0 C ${ox + dirX * 20} 5, ${ox + dirX * 11} 4, ${ox + dirX * 4} 9.5 L ${ox} 11 Z`;
      const waveBot = `M ${ox} ${h} L ${ox + dirX * 26} ${h} C ${ox + dirX * 20} ${h - 5}, ${ox + dirX * 11} ${h - 4}, ${ox + dirX * 4} ${h - 9.5} L ${ox} ${h - 11} Z`;
      return (
        <g>
          <path d={waveTop} fill={primary} opacity={0.92} />
          <path
            d={`M ${ox + dirX * 26} 0 C ${ox + dirX * 20} 5.4, ${ox + dirX * 11} 4.5, ${ox + dirX * 4} 10`}
            fill="none"
            stroke={secondary}
            strokeWidth={0.75}
          />
          <circle cx={ox + dirX * 11.5} cy={9} r={1.35} fill={secondary} />
          <circle cx={ox + dirX * 14.5} cy={7} r={0.85} fill={primary} />
          <path d={waveBot} fill={primary} opacity={0.92} />
          <path
            d={`M ${ox + dirX * 26} ${h} C ${ox + dirX * 20} ${h - 5.4}, ${ox + dirX * 11} ${h - 4.5}, ${ox + dirX * 4} ${h - 10}`}
            fill="none"
            stroke={secondary}
            strokeWidth={0.75}
          />
        </g>
      );
    }

    case 'floral-branch': {
      // Rameaux floraux fins placés uniquement dans les coins haut/bas (y < 13mm ou > h - 13mm)
      const drawBlossom = (cx: number, cy: number, dX: number, dY: number) => (
        <g transform={`translate(${cx}, ${cy}) scale(${dX}, ${dY})`}>
          <path d="M 2 2 Q 9 2.5 14 5" fill="none" stroke={accent} strokeWidth={0.5} />
          <path d="M 3 5 Q 6 1.5 9 2" fill="none" stroke={accent} strokeWidth={0.45} />
          <ellipse cx={11} cy={3.5} rx={2.2} ry={0.95} transform="rotate(-15 11 3.5)" fill={accent} opacity={0.55} />
          <ellipse cx={7} cy={6.2} rx={2} ry={0.85} transform="rotate(25 7 6.2)" fill={accent} opacity={0.45} />
          <circle cx={4.2} cy={4.2} r={2.2} fill={secondary} opacity={0.85} />
          <circle cx={4.2} cy={4.2} r={0.9} fill={primary} />
          <circle cx={8.2} cy={2.4} r={1.3} fill={secondary} opacity={0.75} />
        </g>
      );
      return (
        <g>
          {drawBlossom(4, 3, 1, 1)}
          {drawBlossom(w - 4, 3, -1, 1)}
          {drawBlossom(4, h - 3, 1, -1)}
          {drawBlossom(w - 4, h - 3, -1, -1)}
        </g>
      );
    }

    case 'botanical-leaf': {
      const drawLeaves = (cx: number, cy: number, dX: number, dY: number) => (
        <g transform={`translate(${cx}, ${cy}) scale(${dX}, ${dY})`}>
          <path d="M 0 0 C 3.5 0.5, 5.5 2.5, 5.5 5.5 C 2.5 5.5, 0.5 3.5, 0 0 Z" fill={primary} opacity={0.9} />
          <path d="M 6.2 0.8 C 8.5 1.2, 9.8 2.8, 9.8 4.8 C 7.5 4.8, 6.2 3.2, 6.2 0.8 Z" fill={secondary} opacity={0.9} />
          <path d="M 1 6.5 C 3.2 6.8, 4.5 8.1, 4.5 10 C 2.3 10, 1 8.6, 1 6.5 Z" fill={primary} opacity={0.72} />
        </g>
      );
      return (
        <g>
          {drawLeaves(ox + dirX * 5.5, 4.2, dirX, 1)}
          {drawLeaves(ox + dirX * 5.5, h - 4.2, dirX, -1)}
        </g>
      );
    }

    case 'arabesque-arc': {
      // Doubles courbes élégantes d'angle strictement au bord (<= 5.5mm des flancs)
      const drawArc = (bx: number, dX: number, by: number, dY: number) => (
        <g>
          <polygon points={`${bx},${by} ${bx + dX * 9},${by} ${bx},${by + dY * 7}`} fill={primary} opacity={0.9} />
          <path
            d={`M ${bx + dX * 14} ${by + dY * 2.2} Q ${bx + dX * 4} ${by + dY * 3.2}, ${bx + dX * 3.8} ${by + dY * 14}`}
            fill="none"
            stroke={secondary}
            strokeWidth={0.75}
          />
          <path
            d={`M ${bx + dX * 17} ${by + dY * 3.5} Q ${bx + dX * 5.2} ${by + dY * 4.6}, ${bx + dX * 5.2} ${by + dY * 17}`}
            fill="none"
            stroke={primary}
            strokeWidth={0.45}
          />
        </g>
      );
      return (
        <g>
          {drawArc(0, 1, 0, 1)}
          {drawArc(w, -1, 0, 1)}
          {drawArc(0, 1, h, -1)}
          {drawArc(w, -1, h, -1)}
        </g>
      );
    }

    case 'bracket-frame': {
      const m = 5.2;
      const len = 8.5;
      return (
        <g stroke={primary} strokeWidth={0.65} fill="none">
          <polyline points={`${m},${m + len} ${m},${m} ${m + len},${m}`} />
          <polyline points={`${w - m - len},${m} ${w - m},${m} ${w - m},${m + len}`} />
          <polyline points={`${m},${h - m - len} ${m},${h - m} ${m + len},${h - m}`} />
          <polyline points={`${w - m - len},${h - m} ${w - m},${h - m} ${w - m},${h - m - len}`} />
        </g>
      );
    }

    case 'chamfer-fold': {
      const m = 4.8;
      const c = 7.5;
      return (
        <g>
          <polyline points={`${m},${m + c} ${m + c},${m} ${m + c + 6},${m}`} fill="none" stroke={primary} strokeWidth={0.65} />
          <polyline points={`${w - m - c - 6},${m} ${w - m - c},${m} ${w - m},${m + c}`} fill="none" stroke={primary} strokeWidth={0.65} />
          <polyline points={`${m},${h - m - c} ${m + c},${h - m} ${m + c + 6},${h - m}`} fill="none" stroke={secondary} strokeWidth={0.65} />
          <polyline points={`${w - m - c - 6},${h - m} ${w - m - c},${h - m} ${w - m},${h - m - c}`} fill="none" stroke={secondary} strokeWidth={0.65} />
        </g>
      );
    }

    case 'step-corner': {
      const m = 4.6;
      return (
        <g fill="none">
          <polyline points={`${m},${m + 8} ${m},${m + 3.5} ${m + 3.5},${m + 3.5} ${m + 3.5},${m} ${m + 8},${m}`} stroke={primary} strokeWidth={0.65} />
          <polyline points={`${w - m - 8},${m} ${w - m - 3.5},${m} ${w - m - 3.5},${m + 3.5} ${w - m},${m + 3.5} ${w - m},${m + 8}`} stroke={primary} strokeWidth={0.65} />
          <polyline points={`${m},${h - m - 8} ${m},${h - m - 3.5} ${m + 3.5},${h - m - 3.5} ${m + 3.5},${h - m} ${m + 8},${h - m}`} stroke={secondary} strokeWidth={0.65} />
          <polyline points={`${w - m - 8},${h - m} ${w - m - 3.5},${h - m} ${w - m - 3.5},${h - m - 3.5} ${w - m},${h - m - 3.5} ${w - m},${h - m - 8}`} stroke={secondary} strokeWidth={0.65} />
        </g>
      );
    }

    case 'ribbon-tab': {
      const rx = outerIsLeft ? 10 : w - 18;
      return (
        <g>
          <polygon points={`${rx},0 ${rx + 8},0 ${rx + 8},9.5 ${rx + 4},7.2 ${rx},9.5`} fill={primary} />
          <rect x={rx} y={0} width={8} height={1.4} fill={secondary} />
        </g>
      );
    }

    case 'sunburst-rays': {
      const drawFan = (cx: number, cy: number, dX: number, dY: number) => (
        <g stroke={secondary} strokeWidth={0.65} strokeLinecap="round">
          <circle cx={cx} cy={cy} r={2.2} fill={primary} stroke="none" />
          <line x1={cx} y1={cy} x2={cx + dX * 8.5} y2={cy + dY * 0.8} />
          <line x1={cx} y1={cy} x2={cx + dX * 7.6} y2={cy + dY * 3.4} />
          <line x1={cx} y1={cy} x2={cx + dX * 5.4} y2={cy + dY * 5.4} />
          <line x1={cx} y1={cy} x2={cx + dX * 2.8} y2={cy + dY * 6.8} />
          <line x1={cx} y1={cy} x2={cx + dX * 0.6} y2={cy + dY * 7.2} />
        </g>
      );
      return (
        <g>
          {drawFan(5, 4, 1, 1)}
          {drawFan(w - 5, 4, -1, 1)}
          {drawFan(5, h - 4, 1, -1)}
          {drawFan(w - 5, h - 4, -1, -1)}
        </g>
      );
    }

    case 'chevron-arrows': {
      const drawChev = (bx: number, dX: number, yMid: number) => (
        <g fill="none" strokeWidth={0.85} strokeLinecap="round" strokeLinejoin="round">
          <polyline points={`${bx + dX * 4},${yMid - 2.2} ${bx + dX * 6.5},${yMid} ${bx + dX * 4},${yMid + 2.2}`} stroke={primary} />
          <polyline points={`${bx + dX * 7.5},${yMid - 2.2} ${bx + dX * 10},${yMid} ${bx + dX * 7.5},${yMid + 2.2}`} stroke={secondary} />
          <polyline points={`${bx + dX * 11},${yMid - 2.2} ${bx + dX * 13.5},${yMid} ${bx + dX * 11},${yMid + 2.2}`} stroke={primary} opacity={0.65} />
        </g>
      );
      return (
        <g>
          {drawChev(0, 1, 7.5)}
          {drawChev(w, -1, 7.5)}
          {drawChev(0, 1, h - 7.5)}
          {drawChev(w, -1, h - 7.5)}
        </g>
      );
    }

    case 'hexagon-cluster': {
      const hex = (cx: number, cy: number, r: number, fill: string, stroke: string) => {
        const pts = Array.from({ length: 6 }, (_, i) => {
          const a = (Math.PI / 3) * i;
          return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
        }).join(' ');
        return <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={0.45} />;
      };
      const drawCluster = (bx: number, dX: number, y: number) => (
        <g>
          {hex(bx + dX * 7.5, y, 2.2, primary, secondary)}
          {hex(bx + dX * 11.4, y - 1.6, 1.7, accent, primary)}
          {hex(bx + dX * 11.4, y + 1.8, 1.5, secondary, primary)}
        </g>
      );
      return (
        <g>
          {drawCluster(0, 1, 7.2)}
          {drawCluster(w, -1, 7.2)}
          {drawCluster(0, 1, h - 7.2)}
          {drawCluster(w, -1, h - 7.2)}
        </g>
      );
    }

    case 'pixel-mosaic': {
      const drawPx = (bx: number, dX: number, by: number, dY: number) => (
        <g>
          <rect x={bx + (dX > 0 ? 4 : -6.2)} y={by + (dY > 0 ? 3.5 : -5.7)} width={2.2} height={2.2} fill={primary} />
          <rect x={bx + (dX > 0 ? 6.6 : -8.8)} y={by + (dY > 0 ? 3.5 : -5.7)} width={2.2} height={2.2} fill={secondary} />
          <rect x={bx + (dX > 0 ? 9.2 : -11.4)} y={by + (dY > 0 ? 3.5 : -5.7)} width={2.2} height={2.2} fill={accent} />
          <rect x={bx + (dX > 0 ? 4 : -6.2)} y={by + (dY > 0 ? 6.1 : -8.3)} width={2.2} height={2.2} fill={secondary} />
          <rect x={bx + (dX > 0 ? 6.6 : -8.8)} y={by + (dY > 0 ? 6.1 : -8.3)} width={2.2} height={2.2} fill={primary} opacity={0.5} />
        </g>
      );
      return (
        <g>
          {drawPx(0, 1, 0, 1)}
          {drawPx(w, -1, 0, 1)}
          {drawPx(0, 1, h, -1)}
          {drawPx(w, -1, h, -1)}
        </g>
      );
    }

    case 'ink-splatter': {
      const drawInk = (cx: number, cy: number, dX: number) => (
        <g>
          <path
            d={`M ${cx} ${cy} C ${cx + dX * 3.5} ${cy - 2}, ${cx + dX * 5.2} ${cy + 1.5}, ${cx + dX * 2.2} ${cy + 2.6} C ${cx + dX * 0.5} ${cy + 2.8}, ${cx - dX * 1.4} ${cy + 1.2}, ${cx} ${cy} Z`}
            fill={primary}
            opacity={0.88}
          />
          <circle cx={cx + dX * 5.6} cy={cy - 1.2} r={0.95} fill={secondary} />
          <circle cx={cx + dX * 7.4} cy={cy + 0.5} r={0.6} fill={primary} opacity={0.75} />
          <circle cx={cx + dX * 3.8} cy={cy + 3.4} r={0.65} fill={secondary} opacity={0.85} />
        </g>
      );
      return (
        <g>
          {drawInk(6.5, 6.8, 1)}
          {drawInk(w - 6.5, 6.8, -1)}
          {drawInk(6.5, h - 6.8, 1)}
          {drawInk(w - 6.5, h - 6.8, -1)}
        </g>
      );
    }

    case 'arch-dome': {
      const drawArch = (cx: number, by: number, dY: number) => (
        <g>
          <path
            d={`M ${cx - 4.2} ${by + dY * 5.5} L ${cx - 4.2} ${by + dY * 2.2} Q ${cx} ${by - dY * 1.8} ${cx + 4.2} ${by + dY * 2.2} L ${cx + 4.2} ${by + dY * 5.5}`}
            fill="none"
            stroke={primary}
            strokeWidth={0.65}
          />
          <circle cx={cx} cy={by + dY * 2.2} r={0.95} fill={secondary} />
        </g>
      );
      return (
        <g>
          {drawArch(9, 4.5, 1)}
          {drawArch(w - 9, 4.5, 1)}
          {drawArch(9, h - 4.5, -1)}
          {drawArch(w - 9, h - 4.5, -1)}
        </g>
      );
    }

    case 'stitch-border': {
      const m = 4.6;
      const len = 10;
      return (
        <g fill="none" stroke={secondary} strokeWidth={0.55} strokeDasharray="1.6 1.2" strokeLinecap="round">
          <polyline points={`${m},${m + len} ${m},${m} ${m + len},${m}`} />
          <polyline points={`${w - m - len},${m} ${w - m},${m} ${w - m},${m + len}`} />
          <polyline points={`${m},${h - m - len} ${m},${h - m} ${m + len},${h - m}`} />
          <polyline points={`${w - m - len},${h - m} ${w - m},${h - m} ${w - m},${h - m - len}`} />
        </g>
      );
    }

    case 'crescent-moon': {
      const drawMoon = (cx: number, cy: number, dX: number) => (
        <g>
          <path
            d={`M ${cx + dX * 1.6} ${cy - 2.6} A 2.8 2.8 0 1 0 ${cx + dX * 1.6} ${cy + 2.6} A 2.1 2.1 0 1 1 ${cx + dX * 1.6} ${cy - 2.6} Z`}
            fill={secondary}
          />
          <polygon
            points={`${cx + dX * 3.4},${cy - 1.2} ${cx + dX * 3.8},${cy - 0.3} ${cx + dX * 4.7},${cy} ${cx + dX * 3.8},${cy + 0.3} ${cx + dX * 3.4},${cy + 1.2} ${cx + dX * 3.0},${cy + 0.3} ${cx + dX * 2.1},${cy} ${cx + dX * 3.0},${cy - 0.3}`}
            fill={primary}
          />
        </g>
      );
      return (
        <g>
          {drawMoon(8, 7.2, 1)}
          {drawMoon(w - 8, 7.2, -1)}
          {drawMoon(8, h - 7.2, 1)}
          {drawMoon(w - 8, h - 7.2, -1)}
        </g>
      );
    }
  }
}

function renderSideAccent(
  sideAccent: PageDesignConfig['sideAccent'],
  w: number,
  h: number,
  isEven: boolean,
  mirror: boolean,
  primary: string,
  secondary: string
) {
  if (sideAccent === 'none') return null;
  // Toujours strictement sur le bord extrême (<= 4.5 mm du bord) — ne mange JAMAIS les flancs d'écriture
  const outerIsRight = mirror ? !isEven : true;
  const edgeX = outerIsRight ? w - 4.2 : 4.2;

  if (sideAccent === 'top-hook') {
    const startX = outerIsRight ? w : 0;
    const midX = outerIsRight ? w - 4.4 : 4.4;
    const endY = Math.min(h * 0.42, 95);
    return (
      <path
        d={`M ${startX} 12 Q ${midX} 12, ${midX} 21 L ${midX} ${endY}`}
        fill="none"
        stroke={secondary}
        strokeWidth={0.65}
        strokeLinecap="round"
      />
    );
  }

  const yTop = 26;
  const yBot = h - 26;
  const midY = h / 2;

  if (sideAccent === 'edge-hairline') {
    return (
      <line
        x1={edgeX}
        y1={yTop}
        x2={edgeX}
        y2={yBot}
        stroke={primary}
        strokeWidth={0.4}
        opacity={0.75}
      />
    );
  }

  if (sideAccent === 'edge-line-dots') {
    return (
      <g>
        <line x1={edgeX} y1={yTop} x2={edgeX} y2={midY - 7} stroke={primary} strokeWidth={0.4} />
        <circle cx={edgeX} cy={midY - 3} r={0.9} fill={primary} />
        <circle cx={edgeX} cy={midY} r={0.9} fill={secondary} />
        <circle cx={edgeX} cy={midY + 3} r={0.9} fill={primary} />
        <line x1={edgeX} y1={midY + 7} x2={edgeX} y2={yBot} stroke={primary} strokeWidth={0.4} />
      </g>
    );
  }

  if (sideAccent === 'edge-line-squares') {
    return (
      <g>
        <line x1={edgeX} y1={yTop} x2={edgeX} y2={midY - 7} stroke={primary} strokeWidth={0.4} />
        <rect x={edgeX - 0.9} y={midY - 4} width={1.8} height={1.8} fill={primary} />
        <rect x={edgeX - 0.9} y={midY - 0.9} width={1.8} height={1.8} fill={secondary} />
        <rect x={edgeX - 0.9} y={midY + 2.2} width={1.8} height={1.8} fill={primary} />
        <line x1={edgeX} y1={midY + 7} x2={edgeX} y2={yBot} stroke={primary} strokeWidth={0.4} />
      </g>
    );
  }

  if (sideAccent === 'edge-ruler-ticks') {
    const ticks: number[] = [];
    for (let y = yTop; y <= yBot; y += 8) {
      ticks.push(y);
    }
    const tickDir = outerIsRight ? -1 : 1;
    return (
      <g>
        <line x1={edgeX} y1={yTop} x2={edgeX} y2={yBot} stroke={primary} strokeWidth={0.35} opacity={0.75} />
        {ticks.map((y, idx) => (
          <line
            key={y}
            x1={edgeX}
            y1={y}
            x2={edgeX + tickDir * (idx % 2 === 0 ? 1.8 : 1.0)}
            y2={y}
            stroke={idx % 2 === 0 ? secondary : primary}
            strokeWidth={0.4}
          />
        ))}
      </g>
    );
  }

  if (sideAccent === 'edge-dashed-stitch') {
    return (
      <line
        x1={edgeX}
        y1={yTop}
        x2={edgeX}
        y2={yBot}
        stroke={secondary}
        strokeWidth={0.5}
        strokeDasharray="2.0 1.6"
        strokeLinecap="round"
      />
    );
  }

  // edge-line-diamonds
  const drawDiamond = (cy: number, fill: string) => (
    <polygon
      points={`${edgeX},${cy - 1.5} ${edgeX + 1.5},${cy} ${edgeX},${cy + 1.5} ${edgeX - 1.5},${cy}`}
      fill={fill}
    />
  );
  return (
    <g>
      <line x1={edgeX} y1={yTop} x2={edgeX} y2={midY - 7} stroke={primary} strokeWidth={0.45} />
      {drawDiamond(midY - 3, primary)}
      {drawDiamond(midY, secondary)}
      {drawDiamond(midY + 3, primary)}
      <line x1={edgeX} y1={midY + 7} x2={edgeX} y2={yBot} stroke={primary} strokeWidth={0.45} />
    </g>
  );
}

function renderMotif(
  motif: PageDesignConfig['motif'],
  w: number,
  h: number,
  isEven: boolean,
  mirror: boolean,
  primary: string,
  secondary: string
) {
  if (motif === 'none') return null;
  const outerIsLeft = mirror ? isEven : true;
  const mx = outerIsLeft ? 13.2 : w - 13.2;
  const topMx = outerIsLeft ? w - 13.2 : 13.2;

  switch (motif) {
    case 'feather':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`} fill={secondary}>
          <path d="M -2.2 1.4 C -0.8 -1.4, 1.4 -2.2, 2.6 -1.8 C 2.1 -0.3, 0.8 1.2, -1.8 1.6 Z" opacity={0.9} />
          <line x1={-2.6} y1={1.8} x2={2} y2={-1.5} stroke={primary} strokeWidth={0.35} />
        </g>
      );
    case 'leaf-pair':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`}>
          <ellipse cx={-1.1} cy={0} rx={1.6} ry={0.75} transform="rotate(-35 -1.1 0)" fill={primary} opacity={0.85} />
          <ellipse cx={1.1} cy={0.2} rx={1.4} ry={0.65} transform="rotate(25 1.1 0.2)" fill={secondary} opacity={0.9} />
        </g>
      );
    case 'open-book':
      return (
        <g transform={`translate(${topMx - 4.5}, 4.5)`} stroke={primary} strokeWidth={0.45} fill="none">
          <path d="M 0 1.2 Q 2.2 0.2 4.5 1.4 Q 6.8 0.2 9 1.2 L 9 5.5 Q 6.8 4.6 4.5 5.8 Q 2.2 4.6 0 5.5 Z" fill={secondary} fillOpacity={0.22} />
          <line x1={4.5} y1={1.4} x2={4.5} y2={5.8} />
        </g>
      );
    case 'grad-cap':
      return (
        <g transform={`translate(${topMx - 4.5}, 4.2)`}>
          <polygon points="4.5,0 9,2 4.5,4 0,2" fill={primary} />
          <path d="M 2 3 L 2 4.8 Q 4.5 5.8 7 4.8 L 7 3" fill="none" stroke={secondary} strokeWidth={0.55} />
        </g>
      );
    case 'star-spark':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`} fill={secondary}>
          <polygon points="0,-2.3 0.65,-0.65 2.3,0 0.65,0.65 0,2.3 -0.65,0.65 -2.3,0 -0.65,-0.65" />
        </g>
      );
    case 'floral-rose':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`}>
          <circle cx={0} cy={0} r={1.8} fill={secondary} opacity={0.85} />
          <circle cx={0} cy={0} r={0.75} fill={primary} />
        </g>
      );
    case 'diamond-trio':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`} fill={secondary}>
          <polygon points="-3.2,0 -2.2,-1 -1.2,0 -2.2,1" />
          <polygon points="0,-1.3 1.3,0 0,1.3 -1.3,0" fill={primary} />
          <polygon points="1.2,0 2.2,-1 3.2,0 2.2,1" />
        </g>
      );
    case 'compass':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`} stroke={primary} strokeWidth={0.45} fill="none">
          <circle cx={0} cy={0} r={2.2} />
          <polygon points="0,-2 0.55,0 0,2 -0.55,0" fill={secondary} stroke="none" />
        </g>
      );
    case 'crown':
      return (
        <g transform={`translate(${mx - 3}, ${h - 9.2})`} fill={secondary} stroke={primary} strokeWidth={0.35}>
          <polygon points="0,3.2 0.6,0.5 2.0,2.0 3.0,0 4.0,2.0 5.4,0.5 6.0,3.2" />
          <rect x={0.4} y={3.4} width={5.2} height={0.65} fill={primary} stroke="none" />
        </g>
      );
    case 'hourglass':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`} stroke={primary} strokeWidth={0.45} fill="none">
          <line x1={-1.8} y1={-2.2} x2={1.8} y2={-2.2} />
          <polygon points="-1.5,-2.2 1.5,-2.2 0,0" fill={secondary} fillOpacity={0.7} />
          <polygon points="-1.5,2.2 1.5,2.2 0,0" fill={primary} fillOpacity={0.35} />
          <line x1={-1.8} y1={2.2} x2={1.8} y2={2.2} />
        </g>
      );
    case 'atom-orbit':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`} fill="none" stroke={primary} strokeWidth={0.4}>
          <ellipse cx={0} cy={0} rx={2.5} ry={1.0} transform="rotate(35)" />
          <ellipse cx={0} cy={0} rx={2.5} ry={1.0} transform="rotate(-35)" stroke={secondary} />
          <circle cx={0} cy={0} r={0.65} fill={secondary} stroke="none" />
        </g>
      );
    case 'music-clef':
      return (
        <g transform={`translate(${mx - 2}, ${h - 9.2})`} fill={primary}>
          <ellipse cx={0.8} cy={3.3} rx={0.95} ry={0.7} />
          <ellipse cx={3.6} cy={2.8} rx={0.95} ry={0.7} fill={secondary} />
          <line x1={1.6} y1={3.3} x2={1.6} y2={0.4} stroke={primary} strokeWidth={0.45} />
          <line x1={4.4} y1={2.8} x2={4.4} y2={0} stroke={secondary} strokeWidth={0.45} />
          <polygon points="1.4,0.3 4.6,-0.1 4.6,0.5 1.4,0.9" fill={primary} />
        </g>
      );
    case 'anchor':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`} stroke={primary} strokeWidth={0.45} fill="none">
          <circle cx={0} cy={-1.9} r={0.55} />
          <line x1={0} y1={-1.3} x2={0} y2={2.1} />
          <line x1={-1.4} y1={-0.6} x2={1.4} y2={-0.6} stroke={secondary} />
          <path d="M -2.0 0.7 Q 0 2.8 2.0 0.7" />
        </g>
      );
    case 'sun-moon':
      return (
        <g transform={`translate(${mx}, ${h - 7.5})`}>
          <circle cx={-1.0} cy={0} r={1.3} fill={secondary} />
          <path d="M 1.8 -1.6 A 1.7 1.7 0 1 0 1.8 1.6 A 1.2 1.2 0 1 1 1.8 -1.6 Z" fill={primary} />
        </g>
      );
  }
}

export const PageDesignOverlay: React.FC<PageDesignOverlayProps> = ({
  design,
  widthMm,
  heightMm,
  isEven,
  resolvedHeaderText,
  pageNumberText,
  pageBgColor = '#FFFFFF',
  hideHeader = false,
  hideFooter = false,
  interactive = false,
  onChangeHeaderText,
}) => {
  const [editingHeader, setEditingHeader] = useState(false);
  const [draftHeader, setDraftHeader] = useState(design.headerText);

  useEffect(() => {
    setDraftHeader(design.headerText);
  }, [design.headerText]);

  if (!design.enabled) return null;

  const maskBg = pageBgColor || '#FFFFFF';
  const topY = 7.5;
  const botY = heightMm - 7.5;
  const marginH = 11.5;
  const ruleX1 = marginH;
  const ruleX2 = widthMm - marginH;
  const align = design.headerAlign ?? 'center';
  const fontSizePt = Math.max(6.5, Math.min(13, design.headerFontSizePt ?? 8.5));
  const fontSizeMm = fontSizePt * 0.3527;
  const fontFamily = design.headerFontFamily || 'Plus Jakarta Sans';
  const rawHeader = resolvedHeaderText.trim() || 'Sans titre';

  const commitHeaderEdit = () => {
    setEditingHeader(false);
    const cleaned = draftHeader.trim();
    if (onChangeHeaderText && cleaned !== design.headerText) {
      onChangeHeaderText(cleaned || '{chapterTitle}');
    }
  };

  // Calcul sûr de la largeur maximale et troncature élégante si le titre dépasse la zone utile
  const maxBadgeW = Math.max(46, widthMm - 38);
  const approxCharMm = fontSizeMm * 0.56 + 0.16;
  const maxHeaderChars = Math.max(12, Math.floor((maxBadgeW - 14) / approxCharMm));
  const displayHeader =
    rawHeader.length <= maxHeaderChars
      ? rawHeader
      : `${rawHeader.slice(0, Math.max(8, maxHeaderChars - 1)).trimEnd()}…`;
  const pillW = Math.min(maxBadgeW, Math.max(32, displayHeader.length * approxCharMm + 14));
  const pillH = 6.6;
  const headerAnchorX =
    align === 'left' ? 18 + pillW / 2 : align === 'right' ? widthMm - 18 - pillW / 2 : widthMm / 2;

  const showTopBadge = !hideHeader;
  const showBottomNumber = !hideFooter && design.showPageNumber !== false;

  const isFilledDarkBadge =
    design.headerBadgeStyle === 'pill-solid' ||
    design.headerBadgeStyle === 'banner-ribbon' ||
    design.headerBadgeStyle === 'tag-tab' ||
    design.headerBadgeStyle === 'hexagon-crest';
  const primaryLum = parseHexLuminance(design.primaryColor);
  const badgeTextLum = parseHexLuminance(design.textColor);
  const resolvedHeaderTextColor = isFilledDarkBadge
    ? Math.abs(primaryLum - badgeTextLum) >= 0.25
      ? design.textColor
      : primaryLum < 0.5
        ? '#FFFFFF'
        : '#0F172A'
    : design.primaryColor;

  // Position horizontale du numéro de page en bas
  const outerIsLeft = design.evenOddMirror ? isEven : false;
  const folioCornerX = outerIsLeft ? 19 : widthMm - 19;
  const folioCenterX = widthMm / 2;
  const isCornerFolio =
    design.footerNumberStyle === 'corner-folio' || design.footerNumberStyle === 'underline-accent';
  const folioX = isCornerFolio ? folioCornerX : folioCenterX;

  return (
    <div
      aria-label="Design de page"
      data-page-design-id={design.presetId}
      className="absolute inset-0 pointer-events-none select-none overflow-hidden"
      style={{ zIndex: 2 }}
    >
      <svg
        viewBox={`0 0 ${widthMm} ${heightMm}`}
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        {/* 1. Ornements d'angle — strictement confinés aux bandes haute/basse */}
        {renderCornerDecor(
          design.cornerStyle,
          widthMm,
          heightMm,
          isEven,
          design.evenOddMirror,
          design.primaryColor,
          design.secondaryColor,
          design.accentColor
        )}

        {/* 2. Liseré de bordure extrême (<= 4.5 mm du bord, jamais dans les flancs) */}
        {renderSideAccent(
          design.sideAccent,
          widthMm,
          heightMm,
          isEven,
          design.evenOddMirror,
          design.primaryColor,
          design.secondaryColor
        )}

        {/* 3. Filets haut & bas */}
        {!hideHeader &&
          renderRuleLines(
            design.topRuleStyle,
            topY,
            ruleX1,
            ruleX2,
            design.primaryColor,
            design.secondaryColor,
            isEven && design.evenOddMirror ? 'left' : 'right',
            pillW + 4
          )}
        {!hideFooter &&
          renderRuleLines(
            design.bottomRuleStyle,
            botY,
            ruleX1,
            ruleX2,
            design.primaryColor,
            design.secondaryColor,
            isEven && design.evenOddMirror ? 'left' : 'right',
            22
          )}

        {/* 4. Motif discret */}
        {renderMotif(
          design.motif,
          widthMm,
          heightMm,
          isEven,
          design.evenOddMirror,
          design.primaryColor,
          design.secondaryColor
        )}

        {/* 5. En-tête haut modifiable */}
        {showTopBadge && !editingHeader && (
          <g>
            {design.headerBadgeStyle === 'pill-solid' && (
              <g>
                <line
                  x1={headerAnchorX - pillW / 2 - 2.6}
                  y1={topY}
                  x2={headerAnchorX - pillW / 2 - 0.6}
                  y2={topY}
                  stroke={design.secondaryColor}
                  strokeWidth={0.75}
                />
                <line
                  x1={headerAnchorX + pillW / 2 + 0.6}
                  y1={topY}
                  x2={headerAnchorX + pillW / 2 + 2.6}
                  y2={topY}
                  stroke={design.secondaryColor}
                  strokeWidth={0.75}
                />
                <rect
                  x={headerAnchorX - pillW / 2}
                  y={topY - pillH / 2}
                  width={pillW}
                  height={pillH}
                  rx={pillH / 2}
                  fill={design.primaryColor}
                />
              </g>
            )}
            {design.headerBadgeStyle === 'pill-outline' && (
              <rect
                x={headerAnchorX - pillW / 2}
                y={topY - pillH / 2}
                width={pillW}
                height={pillH}
                rx={pillH / 2}
                fill={maskBg}
                stroke={design.primaryColor}
                strokeWidth={0.55}
              />
            )}
            {design.headerBadgeStyle === 'banner-ribbon' && (
              <g>
                <polygon
                  points={`${headerAnchorX - pillW / 2 - 2},${topY - pillH / 2} ${headerAnchorX + pillW / 2 + 2},${topY - pillH / 2} ${headerAnchorX + pillW / 2},${topY + pillH / 2} ${headerAnchorX - pillW / 2},${topY + pillH / 2}`}
                  fill={design.primaryColor}
                />
                <line
                  x1={headerAnchorX - pillW / 2}
                  y1={topY + pillH / 2 + 0.4}
                  x2={headerAnchorX + pillW / 2}
                  y2={topY + pillH / 2 + 0.4}
                  stroke={design.secondaryColor}
                  strokeWidth={0.55}
                />
              </g>
            )}
            {design.headerBadgeStyle === 'tag-tab' && (
              <path
                d={`M ${headerAnchorX - pillW / 2} 0 L ${headerAnchorX + pillW / 2} 0 L ${headerAnchorX + pillW / 2} ${topY + 1.8} Q ${headerAnchorX + pillW / 2} ${topY + 3.4} ${headerAnchorX + pillW / 2 - 2} ${topY + 3.4} L ${headerAnchorX - pillW / 2 + 2} ${topY + 3.4} Q ${headerAnchorX - pillW / 2} ${topY + 3.4} ${headerAnchorX - pillW / 2} ${topY + 1.8} Z`}
                fill={design.primaryColor}
              />
            )}
            {design.headerBadgeStyle === 'underline-title' && (
              <g>
                <rect
                  x={headerAnchorX - pillW / 2}
                  y={topY - 2.6}
                  width={pillW}
                  height={5.2}
                  fill={maskBg}
                  opacity={1}
                />
                <line
                  x1={headerAnchorX - pillW / 2 + 3}
                  y1={topY + 2.4}
                  x2={headerAnchorX + pillW / 2 - 3}
                  y2={topY + 2.4}
                  stroke={design.secondaryColor}
                  strokeWidth={0.65}
                />
              </g>
            )}
            {design.headerBadgeStyle === 'double-rule-title' && (
              <g>
                <rect
                  x={headerAnchorX - pillW / 2}
                  y={topY - 2.8}
                  width={pillW}
                  height={5.6}
                  fill={maskBg}
                  opacity={1}
                />
                <line
                  x1={headerAnchorX - pillW / 2 + 2}
                  y1={topY - 2.6}
                  x2={headerAnchorX + pillW / 2 - 2}
                  y2={topY - 2.6}
                  stroke={design.secondaryColor}
                  strokeWidth={0.45}
                />
                <line
                  x1={headerAnchorX - pillW / 2 + 2}
                  y1={topY + 2.6}
                  x2={headerAnchorX + pillW / 2 - 2}
                  y2={topY + 2.6}
                  stroke={design.secondaryColor}
                  strokeWidth={0.45}
                />
              </g>
            )}
            {design.headerBadgeStyle === 'bracketed' && (
              <rect
                x={headerAnchorX - pillW / 2}
                y={topY - 2.5}
                width={pillW}
                height={5}
                fill={maskBg}
                opacity={1}
              />
            )}
            {design.headerBadgeStyle === 'clean-caps' && (
              <rect
                x={headerAnchorX - pillW / 2}
                y={topY - 2.5}
                width={pillW}
                height={5}
                fill={maskBg}
                opacity={1}
              />
            )}
            {design.headerBadgeStyle === 'hexagon-crest' && (
              <g>
                <polygon
                  points={`${headerAnchorX - pillW / 2 - 3},${topY} ${headerAnchorX - pillW / 2 + 2},${topY - pillH / 2} ${headerAnchorX + pillW / 2 - 2},${topY - pillH / 2} ${headerAnchorX + pillW / 2 + 3},${topY} ${headerAnchorX + pillW / 2 - 2},${topY + pillH / 2} ${headerAnchorX - pillW / 2 + 2},${topY + pillH / 2}`}
                  fill={design.primaryColor}
                />
                <line
                  x1={headerAnchorX - pillW / 2 + 3}
                  y1={topY + pillH / 2 - 0.5}
                  x2={headerAnchorX + pillW / 2 - 3}
                  y2={topY + pillH / 2 - 0.5}
                  stroke={design.secondaryColor}
                  strokeWidth={0.55}
                />
              </g>
            )}
            {design.headerBadgeStyle === 'stamp-sealed' && (
              <g>
                <rect
                  x={headerAnchorX - pillW / 2}
                  y={topY - pillH / 2}
                  width={pillW}
                  height={pillH}
                  fill={maskBg}
                  stroke={design.primaryColor}
                  strokeWidth={0.65}
                />
                <rect
                  x={headerAnchorX - pillW / 2 + 1.1}
                  y={topY - pillH / 2 + 1.1}
                  width={pillW - 2.2}
                  height={pillH - 2.2}
                  fill="none"
                  stroke={design.secondaryColor}
                  strokeWidth={0.35}
                  strokeDasharray="1.4 1.0"
                />
              </g>
            )}
            {design.headerBadgeStyle === 'floating-shadow' && (
              <g>
                <rect
                  x={headerAnchorX - pillW / 2 + 1.2}
                  y={topY - pillH / 2 + 1.2}
                  width={pillW}
                  height={pillH}
                  rx={1.2}
                  fill={design.secondaryColor}
                />
                <rect
                  x={headerAnchorX - pillW / 2}
                  y={topY - pillH / 2}
                  width={pillW}
                  height={pillH}
                  rx={1.2}
                  fill={maskBg}
                  stroke={design.primaryColor}
                  strokeWidth={0.55}
                />
              </g>
            )}
            {design.headerBadgeStyle === 'split-highlight' && (
              <g>
                <rect
                  x={headerAnchorX - pillW / 2}
                  y={topY - pillH / 2}
                  width={pillW}
                  height={pillH}
                  fill={design.accentColor}
                  opacity={0.75}
                />
                <rect
                  x={headerAnchorX - pillW / 2}
                  y={topY - pillH / 2}
                  width={2.2}
                  height={pillH}
                  fill={design.primaryColor}
                />
                <line
                  x1={headerAnchorX - pillW / 2}
                  y1={topY + pillH / 2}
                  x2={headerAnchorX + pillW / 2}
                  y2={topY + pillH / 2}
                  stroke={design.secondaryColor}
                  strokeWidth={0.75}
                />
              </g>
            )}

            <text
              x={headerAnchorX}
              y={design.headerBadgeStyle === 'tag-tab' ? 5.8 : topY + 0.95}
              textAnchor="middle"
              fill={resolvedHeaderTextColor}
              fontSize={fontSizeMm}
              fontFamily={fontFamily}
              fontWeight={600}
              letterSpacing={0.25}
            >
              {design.headerBadgeStyle === 'bracketed' ? `[ ${displayHeader} ]` : displayHeader}
            </text>
          </g>
        )}

        {/* 6. Pied de page = Numéro de page automatique */}
        {showBottomNumber && (
          <g>
            {design.footerNumberStyle === 'circle-solid' && (
              <g>
                <circle cx={folioX} cy={botY} r={3.4} fill={design.primaryColor} />
                <text
                  x={folioX}
                  y={botY + 1.15}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={3.2}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'pill-solid' && (
              <g>
                <rect x={folioX - 6.5} y={botY - 2.8} width={13} height={5.6} rx={2.8} fill={design.primaryColor} />
                <text
                  x={folioX}
                  y={botY + 1.1}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={3.0}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'square-badge' && (
              <g>
                <rect
                  x={folioX - 3.2}
                  y={botY - 3.2}
                  width={6.4}
                  height={6.4}
                  rx={0.9}
                  fill={design.primaryColor}
                  stroke={design.secondaryColor}
                  strokeWidth={0.45}
                />
                <text
                  x={folioX}
                  y={botY + 1.1}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={3.0}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'diamond-badge' && (
              <g>
                <polygon
                  points={`${folioX},${botY - 4.2} ${folioX + 4.2},${botY} ${folioX},${botY + 4.2} ${folioX - 4.2},${botY}`}
                  fill={design.primaryColor}
                  stroke={design.secondaryColor}
                  strokeWidth={0.45}
                />
                <text
                  x={folioX}
                  y={botY + 1.05}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={2.85}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'underline-accent' && (
              <g>
                <rect x={folioX - 5} y={botY - 2.3} width={10} height={4.8} fill={maskBg} opacity={1} />
                <text
                  x={folioX}
                  y={botY + 0.3}
                  textAnchor="middle"
                  fill={design.primaryColor}
                  fontSize={3.3}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
                <line
                  x1={folioX - 3.2}
                  y1={botY + 2}
                  x2={folioX + 3.2}
                  y2={botY + 2}
                  stroke={design.secondaryColor}
                  strokeWidth={0.75}
                  strokeLinecap="round"
                />
              </g>
            )}

            {design.footerNumberStyle === 'corner-folio' && (
              <g>
                <rect x={folioX - 4.5} y={botY - 2.3} width={9} height={4.6} fill={maskBg} opacity={1} />
                <text
                  x={folioX}
                  y={botY + 1.05}
                  textAnchor="middle"
                  fill={design.primaryColor}
                  fontSize={3.1}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'bracket-folio' && (
              <g>
                <rect x={folioX - 7} y={botY - 2.2} width={14} height={4.4} fill={maskBg} opacity={1} />
                <text
                  x={folioX}
                  y={botY + 1.05}
                  textAnchor="middle"
                  fill={design.primaryColor}
                  fontSize={3.05}
                  fontFamily={fontFamily}
                  fontWeight={600}
                >
                  — {pageNumberText} —
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'dot-folio' && (
              <g>
                <rect x={folioX - 7.5} y={botY - 2.2} width={15} height={4.4} fill={maskBg} opacity={1} />
                <circle cx={folioX - 4.2} cy={botY} r={0.75} fill={design.secondaryColor} />
                <text
                  x={folioX}
                  y={botY + 1.05}
                  textAnchor="middle"
                  fill={design.primaryColor}
                  fontSize={3.1}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
                <circle cx={folioX + 4.2} cy={botY} r={0.75} fill={design.secondaryColor} />
              </g>
            )}

            {design.footerNumberStyle === 'minimal-rule' && (
              <g>
                <rect x={folioX - 5} y={botY - 2.2} width={10} height={4.4} fill={maskBg} opacity={1} />
                <text
                  x={folioX}
                  y={botY + 1.05}
                  textAnchor="middle"
                  fill={design.primaryColor}
                  fontSize={3.05}
                  fontFamily={fontFamily}
                  fontWeight={600}
                >
                  {pageNumberText}
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'hexagon-folio' && (
              <g>
                <polygon
                  points={`${folioX},${botY - 4.0} ${folioX + 3.5},${botY - 2.0} ${folioX + 3.5},${botY + 2.0} ${folioX},${botY + 4.0} ${folioX - 3.5},${botY + 2.0} ${folioX - 3.5},${botY - 2.0}`}
                  fill={design.primaryColor}
                  stroke={design.secondaryColor}
                  strokeWidth={0.5}
                />
                <text
                  x={folioX}
                  y={botY + 1.1}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={2.95}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'ribbon-folio' && (
              <g>
                <polygon
                  points={`${folioX - 4.2},${botY - 3.2} ${folioX + 4.2},${botY - 3.2} ${folioX + 4.2},${botY + 3.8} ${folioX},${botY + 2.1} ${folioX - 4.2},${botY + 3.8}`}
                  fill={design.primaryColor}
                />
                <line
                  x1={folioX - 4.2}
                  y1={botY - 2.3}
                  x2={folioX + 4.2}
                  y2={botY - 2.3}
                  stroke={design.secondaryColor}
                  strokeWidth={0.65}
                />
                <text
                  x={folioX}
                  y={botY + 0.9}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={2.95}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'ring-double' && (
              <g>
                <circle cx={folioX} cy={botY} r={3.9} fill={maskBg} stroke={design.secondaryColor} strokeWidth={0.5} />
                <circle cx={folioX} cy={botY} r={3.0} fill="none" stroke={design.primaryColor} strokeWidth={0.45} />
                <text
                  x={folioX}
                  y={botY + 1.05}
                  textAnchor="middle"
                  fill={design.primaryColor}
                  fontSize={2.95}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  {pageNumberText}
                </text>
              </g>
            )}

            {design.footerNumberStyle === 'bracket-box' && (
              <g>
                <rect
                  x={folioX - 5.2}
                  y={botY - 2.7}
                  width={10.4}
                  height={5.4}
                  fill={maskBg}
                  stroke={design.primaryColor}
                  strokeWidth={0.55}
                />
                <line
                  x1={folioX - 3.4}
                  y1={botY + 2.7}
                  x2={folioX + 3.4}
                  y2={botY + 2.7}
                  stroke={design.secondaryColor}
                  strokeWidth={0.85}
                />
                <text
                  x={folioX}
                  y={botY + 1.0}
                  textAnchor="middle"
                  fill={design.primaryColor}
                  fontSize={2.95}
                  fontFamily={fontFamily}
                  fontWeight={700}
                >
                  [ {pageNumberText} ]
                </text>
              </g>
            )}
          </g>
        )}
      </svg>

      {/* Zone interactive directe pour modifier le haut sur la feuille */}
      {interactive && showTopBadge && onChangeHeaderText && (
        <div
          className="no-print pointer-events-auto absolute flex items-center justify-center"
          style={{
            left: `${((headerAnchorX - pillW / 2 - 4) / widthMm) * 100}%`,
            width: `${((pillW + 8) / widthMm) * 100}%`,
            top: `${((topY - 4.4) / heightMm) * 100}%`,
            height: `${(8.8 / heightMm) * 100}%`,
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {editingHeader ? (
            <input
              autoFocus
              aria-label="Modifier le texte d'en-tête du modèle design"
              value={draftHeader}
              onChange={(e) => setDraftHeader(e.target.value)}
              onBlur={commitHeaderEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitHeaderEdit();
                } else if (e.key === 'Escape') {
                  setDraftHeader(design.headerText);
                  setEditingHeader(false);
                }
              }}
              placeholder="Texte du haut (ou {chapterTitle})"
              className="w-full h-full min-w-[110px] px-2 text-center text-[11px] font-semibold rounded-full border border-blue-500 bg-white text-slate-900 shadow-md outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditingHeader(true);
              }}
              title="Cliquer pour modifier le texte du haut ({chapterTitle}, {bookTitle} ou texte libre)"
              aria-label="Modifier le haut du design de page"
              className="w-full h-full rounded-full hover:ring-2 hover:ring-blue-500/60 hover:bg-blue-500/5 transition cursor-text"
            />
          )}
        </div>
      )}
    </div>
  );
};

export const PageDesignThumbnail: React.FC<{
  preset: PageDesignPreset | PageDesignConfig;
  isEven?: boolean;
  headerPreview?: string;
  pageNumber?: string;
  className?: string;
}> = ({ preset, isEven = false, headerPreview = 'CHAPITRE 1', pageNumber = '1', className = '' }) => {
  const cfg: PageDesignConfig =
    'enabled' in preset ? preset : buildPageDesignConfigFromPreset(preset);

  return (
    <div
      className={`relative bg-white rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs ${className}`}
      style={{ aspectRatio: '210 / 297' }}
    >
      <PageDesignOverlay
        design={cfg}
        widthMm={210}
        heightMm={297}
        isEven={isEven}
        resolvedHeaderText={headerPreview}
        pageNumberText={pageNumber}
        interactive={false}
      />
      {/* Lignes fantômes montrant que les flancs latéraux restent 100% intacts */}
      <div className="absolute inset-x-[14%] top-[16%] bottom-[16%] flex flex-col gap-1.5 opacity-25 pointer-events-none">
        <div className="h-1.5 w-3/5 rounded-full bg-slate-400" />
        <div className="h-1 w-full rounded-full bg-slate-300" />
        <div className="h-1 w-11/12 rounded-full bg-slate-300" />
        <div className="h-1 w-full rounded-full bg-slate-300" />
        <div className="h-1 w-4/5 rounded-full bg-slate-300" />
      </div>
    </div>
  );
};
