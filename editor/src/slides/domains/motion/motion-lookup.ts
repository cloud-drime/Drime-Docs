import {EFFECTS, type EffectDef, type EffectGroup, GROUPS, PRISM_LOOKS, SHAPE_TYPES, TRANSITIONS, type TransitionDef} from './catalogue';
import type {MotionConstants, MotionEffect, MotionTransition} from './motion-state';

export function transitionFor(constants: MotionConstants, transition: MotionTransition | null): TransitionDef {
  const none = TRANSITIONS[0];
  if (!transition || transition.type === null) return none;
  const is = (name: string) => constants.transitions[name] !== undefined && constants.transitions[name] === transition.type;
  if (is('Prism')) {
    const look = PRISM_LOOKS.find(range => transition.option !== null && transition.option >= range.from && transition.option <= range.to);
    return TRANSITIONS.find(item => item.key === (look?.key ?? 'cube')) ?? none;
  }
  if (Object.values(SHAPE_TYPES).some(is)) return TRANSITIONS.find(item => item.key === 'shape') ?? none;
  return TRANSITIONS.find(item => is(item.type)) ?? none;
}

export function optionName(constants: MotionConstants, value: number | null): string | null {
  if (value === null) return null;
  return Object.keys(constants.options).find(key => constants.options[key] === value) ?? null;
}

export function groupOfClass(constants: MotionConstants, presetClass: number): EffectGroup | null {
  return GROUPS.find(group => constants.format[group.presetClass] === presetClass)?.key ?? null;
}

export function effectFor(constants: MotionConstants, effect: Pick<MotionEffect, 'presetClass' | 'preset'>): EffectDef | null {
  const group = groupOfClass(constants, effect.presetClass);
  if (!group) return null;
  return EFFECTS.find(item => item.group === group && constants.format[item.preset] === effect.preset) ?? null;
}
