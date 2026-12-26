import type { PlacedUnit, TraitStatus } from '../engine/types';

export function getCostBorderClass(cost: number): string {
  switch (cost) {
    case 1:
      return 'border-slate-500/90';
    case 2:
      return 'border-emerald-500/90';
    case 3:
      return 'border-sky-500/90';
    case 4:
      return 'border-purple-500/90';
    case 5:
      return 'border-amber-400/95';
    case 7:
      return 'border-pink-400';
    default:
      return 'border-slate-500';
  }
}

export function getCostTextColor(cost: number): string {
  switch (cost) {
    case 1:
      return 'text-slate-300';
    case 2:
      return 'text-emerald-400';
    case 3:
      return 'text-sky-400';
    case 4:
      return 'text-purple-400';
    case 5:
      return 'text-amber-300';
    case 7:
      return 'text-pink-300';
    default:
      return 'text-slate-300';
  }
}

export function getCostBgClass(cost: number): string {
  switch (cost) {
    case 1:
      return 'bg-slate-600/80 text-slate-100';
    case 2:
      return 'bg-emerald-600/85 text-white';
    case 3:
      return 'bg-sky-600/85 text-white';
    case 4:
      return 'bg-purple-600/85 text-white';
    case 5:
      return 'bg-amber-500/90 text-slate-950';
    case 7:
      return 'bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400 text-white';
    default:
      return 'bg-slate-700 text-white';
  }
}

export function getCostHexStroke(cost: number): string {
  switch (cost) {
    case 1:
      return '#64748b';
    case 2:
      return '#10b981';
    case 3:
      return '#0ea5e9';
    case 4:
      return '#a855f7';
    case 5:
      return '#f59e0b';
    case 7:
      return '#f472b6';
    default:
      return '#475569';
  }
}

export function getTraitTierBadgeClass(tier: TraitStatus['tier']): string {
  switch (tier) {
    case 'prismatic':
      return 'prismatic-border text-white shadow-[0_0_12px_rgba(192,132,252,0.5)]';
    case 'gold':
      return 'bg-gradient-to-br from-amber-300 via-amber-500 to-yellow-700 text-slate-950';
    case 'silver':
      return 'bg-gradient-to-br from-slate-200 via-slate-300 to-slate-500 text-slate-950';
    case 'bronze':
      return 'bg-gradient-to-br from-orange-400 via-amber-700 to-amber-900 text-amber-50';
    case 'unique':
      return 'bg-gradient-to-br from-violet-400 via-fuchsia-600 to-indigo-800 text-white';
    default:
      return 'bg-slate-800 text-slate-400';
  }
}

export function getRoleBadge(role?: PlacedUnit['itemHolderRole']): {
  label: string;
  className: string;
} | null {
  if (role === 'main_carry') {
    return {
      label: '主C装',
      className: 'bg-fuchsia-500/90 text-white border-fuchsia-200/80',
    };
  }
  if (role === 'sub_carry') {
    return {
      label: '副C装',
      className: 'bg-sky-500/90 text-slate-950 border-sky-200/80',
    };
  }
  if (role === 'sona') {
    return {
      label: '琴女装',
      className: 'bg-cyan-500/90 text-slate-950 border-cyan-200/80',
    };
  }
  if (role === 'smeech') {
    return {
      label: '史密奇装',
      className: 'bg-rose-500/90 text-white border-rose-200/80',
    };
  }
  if (role === 'tank' || role === 'main_tank') {
    return {
      label: '主坦装',
      className: 'bg-amber-400/95 text-slate-950 border-amber-100/80',
    };
  }
  if (role === 'sub_tank') {
    return {
      label: '副坦装',
      className: 'bg-orange-500/90 text-white border-orange-200/80',
    };
  }
  return null;
}
