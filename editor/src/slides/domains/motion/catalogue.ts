import {message, type MessageDescriptor} from '../../../i18n';

export type EffectGroup = 'entrance' | 'emphasis' | 'exit' | 'path';
export type Level = 'basic' | 'subtle' | 'moderate' | 'exciting' | 'lines' | 'special';

export interface TransitionDef {
  key: string;
  type: string;
  label: MessageDescriptor;
  group: 'subtle' | 'exciting' | 'dynamic';
  look: string;
  options: string[];
}

interface OptionDef {
  label: MessageDescriptor;
  direction?: number;
  glyph?: 'in' | 'out' | 'center' | 'smooth' | 'black' | 'horizontal' | 'vertical' | 'clockwise' | 'counter' | 'wedge' | 'shape';
}

export interface EffectDef {
  group: EffectGroup;
  level: Level;
  preset: string;
  label: MessageDescriptor;
  look: string;
  featured?: boolean;
  family?: string;
  color?: boolean;
  path?: string;
  options?: {value: string; label: MessageDescriptor; default?: boolean}[];
}

const DIRECTIONS = ['Param_Left', 'Param_Top', 'Param_Right', 'Param_Bottom'];
const CORNERS = [...DIRECTIONS, 'Param_TopLeft', 'Param_TopRight', 'Param_BottomLeft', 'Param_BottomRight'];

export const TRANSITIONS: TransitionDef[] = [
  {key: 'none', type: 'None', label: message('None'), group: 'subtle', look: 'none', options: []},
  {key: 'morph', type: 'Morph', label: message('Morph'), group: 'subtle', look: 'morph', options: ['Morph_Objects', 'Morph_Words', 'Morph_Letters']},
  {key: 'fade', type: 'Fade', label: message('Crossfade'), group: 'subtle', look: 'fade', options: ['Fade_Smoothly', 'Fade_Through_Black']},
  {key: 'push', type: 'Push', label: message('Push in'), group: 'subtle', look: 'push', options: DIRECTIONS},
  {key: 'wipe', type: 'Wipe', label: message('Wipe'), group: 'subtle', look: 'wipe', options: CORNERS},
  {key: 'split', type: 'Split', label: message('Split open'), group: 'subtle', look: 'split', options: ['Split_VerticalIn', 'Split_VerticalOut', 'Split_HorizontalIn', 'Split_HorizontalOut']},
  {key: 'cut', type: 'Cut', label: message('Hard cut'), group: 'subtle', look: 'cut', options: ['Cut_Default', 'Cut_ThroughBlack']},
  {key: 'bars', type: 'RandomBar', label: message('Random bars'), group: 'subtle', look: 'bars', options: ['RandomBar_Horizontal', 'RandomBar_Vertical']},
  {key: 'shape', type: 'Circle', label: message('Shape'), group: 'subtle', look: 'shape', options: ['Circle_Default', 'Diamond_Default', 'Plus_Default', 'BoxZoom_In', 'BoxZoom_Out']},
  {key: 'uncover', type: 'UnCover', label: message('Uncover'), group: 'subtle', look: 'uncover', options: CORNERS},
  {key: 'cover', type: 'Cover', label: message('Cover over'), group: 'subtle', look: 'cover', options: CORNERS},
  {key: 'dissolve', type: 'Dissolve', label: message('Pixel dissolve'), group: 'exciting', look: 'dissolve', options: []},
  {key: 'checker', type: 'Checker', label: message('Checkerboard'), group: 'exciting', look: 'checker', options: ['Checker_Horizontal', 'Checker_Vertical']},
  {key: 'blinds', type: 'Blinds', label: message('Blinds'), group: 'exciting', look: 'blinds', options: ['Blinds_Horizontal', 'Blinds_Vertical']},
  {key: 'clock', type: 'Clock', label: message('Clock'), group: 'exciting', look: 'clock', options: ['Clock_Clockwise', 'Clock_Counterclockwise', 'Clock_Wedge']},
  {key: 'ripple', type: 'Ripple', label: message('Ripple'), group: 'exciting', look: 'ripple', options: ['Ripple_Center', 'Ripple_LeftUp', 'Ripple_RightUp', 'Ripple_LeftDown', 'Ripple_RightDown']},
  {key: 'honeycomb', type: 'Honeycomb', label: message('Honeycomb'), group: 'exciting', look: 'honeycomb', options: []},
  {key: 'vortex', type: 'Vortex', label: message('Vortex'), group: 'exciting', look: 'vortex', options: ['Vortex_Left', 'Vortex_Up', 'Vortex_Right', 'Vortex_Down']},
  {key: 'switch', type: 'Switch', label: message('Switch places'), group: 'exciting', look: 'switch', options: ['Switch_Left', 'Switch_Right']},
  {key: 'flip', type: 'Flip', label: message('Flip'), group: 'exciting', look: 'flip', options: ['Flip_Left', 'Flip_Right']},
  {key: 'gallery', type: 'Gallery', label: message('Gallery'), group: 'exciting', look: 'gallery', options: ['Gallery_Left', 'Gallery_Right']},
  {key: 'cube', type: 'Prism', label: message('Cube'), group: 'exciting', look: 'cube', options: ['Prism_Left', 'Prism_Up', 'Prism_Right', 'Prism_Down']},
  {key: 'doors', type: 'Doors', label: message('Doors'), group: 'exciting', look: 'doors', options: ['Doors_Vertical', 'Doors_Horizontal']},
  {key: 'box', type: 'Prism', label: message('Box'), group: 'exciting', look: 'box', options: ['Prism_Left_Inverted', 'Prism_Up_Inverted', 'Prism_Right_Inverted', 'Prism_Down_Inverted']},
  {key: 'comb', type: 'Comb', label: message('Comb'), group: 'exciting', look: 'comb', options: ['Comb_Horizontal', 'Comb_Vertical']},
  {key: 'zoom', type: 'Zoom', label: message('Zoom'), group: 'exciting', look: 'zoom', options: ['Zoom_In', 'Zoom_Out', 'Zoom_AndRotate']},
  {key: 'random', type: 'Random', label: message('Random'), group: 'exciting', look: 'random', options: []},
  {key: 'ferris', type: 'Ferris', label: message('Ferris wheel'), group: 'dynamic', look: 'ferris', options: ['Ferris_Left', 'Ferris_Right']},
  {key: 'rotate', type: 'Prism', label: message('Rotate around'), group: 'dynamic', look: 'rotate', options: ['Prism_Left_Content', 'Prism_Up_Content', 'Prism_Right_Content', 'Prism_Down_Content']},
  {key: 'window', type: 'Window', label: message('Window'), group: 'dynamic', look: 'window', options: ['Window_Vertical', 'Window_Horizontal']},
  {key: 'orbit', type: 'Prism', label: message('Orbit'), group: 'dynamic', look: 'orbit', options: ['Prism_Left_ContentInv', 'Prism_Up_ContentInv', 'Prism_Right_ContentInv', 'Prism_Down_ContentInv']},
];

export const TRANSITION_GROUPS: {key: TransitionDef['group']; label: MessageDescriptor}[] = [
  {key: 'subtle', label: message('Subtle')},
  {key: 'exciting', label: message('Exciting')},
  {key: 'dynamic', label: message('Dynamic content')},
];

const LEFT = message('From left');
const TOP = message('From top');
const RIGHT = message('From right');
const BOTTOM = message('From bottom');

export const TRANSITION_OPTIONS: Record<string, OptionDef> = {
  Fade_Smoothly: {label: message('Smoothly'), glyph: 'smooth'},
  Fade_Through_Black: {label: message('Through black'), glyph: 'black'},
  Param_Left: {label: LEFT, direction: 0},
  Param_Top: {label: TOP, direction: 90},
  Param_Right: {label: RIGHT, direction: 180},
  Param_Bottom: {label: BOTTOM, direction: 270},
  Param_TopLeft: {label: message('From top left'), direction: 45},
  Param_TopRight: {label: message('From top right'), direction: 135},
  Param_BottomLeft: {label: message('From bottom left'), direction: 315},
  Param_BottomRight: {label: message('From bottom right'), direction: 225},
  Split_VerticalIn: {label: message('Vertical in'), glyph: 'vertical', direction: 0},
  Split_VerticalOut: {label: message('Vertical out'), glyph: 'vertical', direction: 180},
  Split_HorizontalIn: {label: message('Horizontal in'), glyph: 'horizontal', direction: 90},
  Split_HorizontalOut: {label: message('Horizontal out'), glyph: 'horizontal', direction: 270},
  Clock_Clockwise: {label: message('Clockwise'), glyph: 'clockwise'},
  Clock_Counterclockwise: {label: message('Counterclockwise'), glyph: 'counter'},
  Clock_Wedge: {label: message('Wedge'), glyph: 'wedge'},
  Zoom_In: {label: message('Zoom in'), glyph: 'in'},
  Zoom_Out: {label: message('Zoom out'), glyph: 'out'},
  Zoom_AndRotate: {label: message('Zoom and rotate'), glyph: 'clockwise'},
  Morph_Objects: {label: message('Objects'), glyph: 'shape'},
  Morph_Words: {label: message('Words'), glyph: 'horizontal'},
  Morph_Letters: {label: message('Letters'), glyph: 'vertical'},
  Cut_Default: {label: message('None'), glyph: 'smooth'},
  Cut_ThroughBlack: {label: message('Through black'), glyph: 'black'},
  Blinds_Horizontal: {label: message('Horizontal'), glyph: 'horizontal'},
  Blinds_Vertical: {label: message('Vertical'), glyph: 'vertical'},
  Checker_Horizontal: {label: message('Horizontal'), glyph: 'horizontal'},
  Checker_Vertical: {label: message('Vertical'), glyph: 'vertical'},
  Comb_Horizontal: {label: message('Horizontal'), glyph: 'horizontal'},
  Comb_Vertical: {label: message('Vertical'), glyph: 'vertical'},
  Circle_Default: {label: message('Circle'), glyph: 'shape'},
  Diamond_Default: {label: message('Diamond'), glyph: 'shape'},
  Plus_Default: {label: message('Plus'), glyph: 'shape'},
  BoxZoom_In: {label: message('Inward'), glyph: 'in'},
  BoxZoom_Out: {label: message('Outward'), glyph: 'out'},
  RandomBar_Horizontal: {label: message('Horizontal'), glyph: 'horizontal'},
  RandomBar_Vertical: {label: message('Vertical'), glyph: 'vertical'},
  Vortex_Left: {label: LEFT, direction: 0},
  Vortex_Up: {label: TOP, direction: 90},
  Vortex_Right: {label: RIGHT, direction: 180},
  Vortex_Down: {label: BOTTOM, direction: 270},
  Switch_Left: {label: message('To the left'), direction: 180},
  Switch_Right: {label: message('To the right'), direction: 0},
  Flip_Left: {label: message('To the left'), direction: 180},
  Flip_Right: {label: message('To the right'), direction: 0},
  Ripple_Center: {label: message('From the center'), glyph: 'center'},
  Ripple_LeftUp: {label: message('From top left'), direction: 45},
  Ripple_RightUp: {label: message('From top right'), direction: 135},
  Ripple_LeftDown: {label: message('From bottom left'), direction: 315},
  Ripple_RightDown: {label: message('From bottom right'), direction: 225},
  Prism_Left: {label: LEFT, direction: 0},
  Prism_Up: {label: TOP, direction: 90},
  Prism_Right: {label: RIGHT, direction: 180},
  Prism_Down: {label: BOTTOM, direction: 270},
  Prism_Left_Inverted: {label: LEFT, direction: 0},
  Prism_Up_Inverted: {label: TOP, direction: 90},
  Prism_Right_Inverted: {label: RIGHT, direction: 180},
  Prism_Down_Inverted: {label: BOTTOM, direction: 270},
  Prism_Left_Content: {label: LEFT, direction: 0},
  Prism_Up_Content: {label: TOP, direction: 90},
  Prism_Right_Content: {label: RIGHT, direction: 180},
  Prism_Down_Content: {label: BOTTOM, direction: 270},
  Prism_Left_ContentInv: {label: LEFT, direction: 0},
  Prism_Up_ContentInv: {label: TOP, direction: 90},
  Prism_Right_ContentInv: {label: RIGHT, direction: 180},
  Prism_Down_ContentInv: {label: BOTTOM, direction: 270},
  Doors_Horizontal: {label: message('Horizontal'), glyph: 'horizontal'},
  Doors_Vertical: {label: message('Vertical'), glyph: 'vertical'},
  Window_Horizontal: {label: message('Horizontal'), glyph: 'horizontal'},
  Window_Vertical: {label: message('Vertical'), glyph: 'vertical'},
  Ferris_Left: {label: message('To the left'), direction: 180},
  Ferris_Right: {label: message('To the right'), direction: 0},
  Gallery_Left: {label: message('To the left'), direction: 180},
  Gallery_Right: {label: message('To the right'), direction: 0},
};

export const SHAPE_TYPES: Record<string, string> = {Circle_Default: 'Circle', Diamond_Default: 'Diamond', Plus_Default: 'Plus', BoxZoom_In: 'BoxZoom', BoxZoom_Out: 'BoxZoom'};

export const PRISM_LOOKS: {key: string; from: number; to: number}[] = [
  {key: 'cube', from: 53, to: 56},
  {key: 'box', from: 57, to: 60},
  {key: 'rotate', from: 61, to: 64},
  {key: 'orbit', from: 65, to: 68},
];

const o = (value: string, label: MessageDescriptor, isDefault?: boolean) => ({value, label, default: isDefault});
const IN_OUT = (prefix: string, out = false) => [o(`${prefix}_IN`, message('Inward'), !out), o(`${prefix}_OUT`, message('Outward'), out)];
const HV = (prefix: string) => [o(`${prefix}_HORIZONTAL`, message('Horizontal'), true), o(`${prefix}_VERTICAL`, message('Vertical'))];
const SPLIT = (prefix: string) => [
  o(`${prefix}_HORIZONTAL_IN`, message('Horizontal in')),
  o(`${prefix}_HORIZONTAL_OUT`, message('Horizontal out')),
  o(`${prefix}_VERTICAL_IN`, message('Vertical in'), true),
  o(`${prefix}_VERTICAL_OUT`, message('Vertical out')),
];
const STRIPS = (prefix: string) => [o(`${prefix}_LEFT_DOWN`, message('Left down'), true), o(`${prefix}_LEFT_UP`, message('Left up')), o(`${prefix}_RIGHT_DOWN`, message('Right down')), o(`${prefix}_RIGHT_UP`, message('Right up'))];
const WHEEL = (prefix: string) => [
  o(`${prefix}_1_SPOKE`, message('1 spoke'), true),
  o(`${prefix}_2_SPOKES`, message('2 spokes')),
  o(`${prefix}_3_SPOKES`, message('3 spokes')),
  o(`${prefix}_4_SPOKES`, message('4 spokes')),
  o(`${prefix}_8_SPOKES`, message('8 spokes')),
];
const FROM4 = (prefix: string, word: 'FROM' | 'TO') => {
  const labels = word === 'FROM' ? [BOTTOM, LEFT, RIGHT, TOP] : [message('To bottom'), message('To left'), message('To right'), message('To top')];
  return ['BOTTOM', 'LEFT', 'RIGHT', 'TOP'].map((side, index) => o(`${prefix}_${side}`, labels[index], index === 0));
};
const FROM8 = (prefix: string, word: 'FROM' | 'TO') => {
  const sides = ['BOTTOM', 'BOTTOM_LEFT', 'LEFT', 'TOP_LEFT', 'TOP', 'TOP_RIGHT', 'RIGHT', 'BOTTOM_RIGHT'];
  const from = [BOTTOM, message('From bottom left'), LEFT, message('From top left'), TOP, message('From top right'), RIGHT, message('From bottom right')];
  const to = [message('To bottom'), message('To bottom left'), message('To left'), message('To top left'), message('To top'), message('To top right'), message('To right'), message('To bottom right')];
  return sides.map((side, index) => o(`${prefix}_${side}`, (word === 'FROM' ? from : to)[index], index === 0));
};
const STRETCH = (prefix: string, across: string) => [o(`${prefix}_${across}`, message('Across'), true), ...FROM4(prefix + '_FROM', 'FROM').map(option => ({...option, default: false}))];
const CENTER = (prefix: string) => [o(`${prefix}_OBJECT_CENTER`, message('Object center'), true), o(`${prefix}_SLIDE_CENTER`, message('Slide center'))];

const e = (group: EffectGroup, level: Level, preset: string, label: MessageDescriptor, look: string, extra: Partial<EffectDef> = {}): EffectDef => ({group, level, preset, label, look, ...extra});

export const EFFECTS: EffectDef[] = [
  e('entrance', 'basic', 'ENTRANCE_APPEAR', message('Appear'), 'appear', {featured: true}),
  e('entrance', 'subtle', 'ENTRANCE_FADE', message('Fade in'), 'fade', {featured: true}),
  e('entrance', 'basic', 'ENTRANCE_FLY_IN_FROM', message('Fly in'), 'fly', {featured: true, options: FROM8('ENTRANCE_FLY_IN_FROM', 'FROM')}),
  e('entrance', 'moderate', 'ENTRANCE_FLOAT_UP', message('Float in'), 'float', {featured: true, family: 'entrfloat'}),
  e('entrance', 'basic', 'ENTRANCE_SPLIT', message('Split open'), 'split', {featured: true, options: SPLIT('ENTRANCE_SPLIT')}),
  e('entrance', 'basic', 'ENTRANCE_WIPE_FROM', message('Wipe'), 'wipe', {featured: true, options: FROM4('ENTRANCE_WIPE_FROM', 'FROM')}),
  e('entrance', 'basic', 'ENTRANCE_CIRCLE', message('Shape'), 'iris', {featured: true, family: 'entrshape', options: IN_OUT('ENTRANCE_CIRCLE')}),
  e('entrance', 'basic', 'ENTRANCE_WHEEL', message('Wheel'), 'wheel', {featured: true, options: WHEEL('ENTRANCE_WHEEL')}),
  e('entrance', 'basic', 'ENTRANCE_RANDOM_BARS', message('Random bars'), 'bars', {featured: true, options: HV('ENTRANCE_RANDOM_BARS')}),
  e('entrance', 'moderate', 'ENTRANCE_GROW_AND_TURN', message('Grow and turn'), 'grow-turn', {featured: true}),
  e('entrance', 'subtle', 'ENTRANCE_ZOOM', message('Zoom'), 'zoom', {featured: true, options: CENTER('ENTRANCE_ZOOM')}),
  e('entrance', 'subtle', 'ENTRANCE_SWIVEL', message('Swivel'), 'swivel', {featured: true}),
  e('entrance', 'exciting', 'ENTRANCE_BOUNCE', message('Bounce'), 'bounce', {featured: true}),
  e('entrance', 'basic', 'ENTRANCE_BLINDS', message('Blinds'), 'blinds', {options: HV('ENTRANCE_BLINDS')}),
  e('entrance', 'basic', 'ENTRANCE_BOX', message('Box'), 'iris', {family: 'entrshape', options: IN_OUT('ENTRANCE_BOX')}),
  e('entrance', 'basic', 'ENTRANCE_CHECKERBOARD', message('Checkerboard'), 'checker', {options: [o('ENTRANCE_CHECKERBOARD_ACROSS', message('Across'), true), o('ENTRANCE_CHECKERBOARD_DOWN', message('Downward'))]}),
  e('entrance', 'basic', 'ENTRANCE_DIAMOND', message('Diamond'), 'iris', {family: 'entrshape', options: IN_OUT('ENTRANCE_DIAMOND')}),
  e('entrance', 'basic', 'ENTRANCE_DISSOLVE_IN', message('Dissolve in'), 'dissolve'),
  e('entrance', 'basic', 'ENTRANCE_PEEK_IN_FROM', message('Peek in'), 'peek', {options: FROM4('ENTRANCE_PEEK_IN_FROM', 'FROM')}),
  e('entrance', 'basic', 'ENTRANCE_PLUS', message('Plus'), 'iris', {family: 'entrshape', options: IN_OUT('ENTRANCE_PLUS')}),
  e('entrance', 'basic', 'ENTRANCE_STRIPS', message('Strips'), 'wipe', {options: STRIPS('ENTRANCE_STRIPS')}),
  e('entrance', 'basic', 'ENTRANCE_WEDGE', message('Wedge'), 'wheel'),
  e('entrance', 'subtle', 'ENTRANCE_EXPAND', message('Expand'), 'expand'),
  e('entrance', 'moderate', 'ENTRANCE_BASIC_ZOOM', message('Basic zoom'), 'zoom', {
    options: [
      o('ENTRANCE_BASIC_ZOOM_IN', message('Inward'), true),
      o('ENTRANCE_BASIC_ZOOM_IN_FROM_SCREEN_CENTER', message('In from screen center')),
      o('ENTRANCE_BASIC_ZOOM_IN_SLIGHTLY', message('In slightly')),
      o('ENTRANCE_BASIC_ZOOM_OUT', message('Outward')),
      o('ENTRANCE_BASIC_ZOOM_OUT_FROM_SCREEN_BOTTOM', message('Out from screen bottom')),
      o('ENTRANCE_BASIC_ZOOM_OUT_SLIGHTLY', message('Out slightly')),
    ],
  }),
  e('entrance', 'moderate', 'ENTRANCE_CENTER_REVOLVE', message('Center revolve'), 'revolve'),
  e('entrance', 'moderate', 'ENTRANCE_CENTER_COMPRESS', message('Compress'), 'expand'),
  e('entrance', 'moderate', 'ENTRANCE_FLOAT_DOWN', message('Float down'), 'float-down', {family: 'entrfloat'}),
  e('entrance', 'moderate', 'ENTRANCE_RISE_UP', message('Rise up'), 'float'),
  e('entrance', 'moderate', 'ENTRANCE_SPINNER', message('Spinner'), 'grow-turn'),
  e('entrance', 'moderate', 'ENTRANCE_STRETCH', message('Stretch'), 'expand', {options: STRETCH('ENTRANCE_STRETCH', 'ACROSS')}),
  e('entrance', 'exciting', 'ENTRANCE_BASIC_SWIVEL', message('Basic swivel'), 'swivel', {options: HV('ENTRANCE_BASIC_SWIVEL')}),
  e('entrance', 'exciting', 'ENTRANCE_BOOMERANG', message('Boomerang'), 'revolve'),
  e('entrance', 'exciting', 'ENTRANCE_CREDITS', message('Credits'), 'float'),
  e('entrance', 'exciting', 'ENTRANCE_CURVE_UP', message('Curve up'), 'curve'),
  e('entrance', 'exciting', 'ENTRANCE_DROP', message('Drop'), 'drop'),
  e('entrance', 'exciting', 'ENTRANCE_FLIP', message('Flip'), 'swivel'),
  e('entrance', 'exciting', 'ENTRANCE_FLOAT', message('Float'), 'float'),
  e('entrance', 'exciting', 'ENTRANCE_PINWHEEL', message('Pinwheel'), 'grow-turn'),
  e('entrance', 'exciting', 'ENTRANCE_SPIRAL_IN', message('Spiral in'), 'curve'),
  e('entrance', 'exciting', 'ENTRANCE_WHIP', message('Whip'), 'fly'),

  e('emphasis', 'subtle', 'EMPHASIS_PULSE', message('Pulse'), 'pulse', {featured: true}),
  e('emphasis', 'moderate', 'EMPHASIS_COLOR_PULSE', message('Color pulse'), 'color-pulse', {featured: true, color: true}),
  e('emphasis', 'moderate', 'EMPHASIS_TEETER', message('Teeter'), 'teeter', {featured: true}),
  e('emphasis', 'basic', 'EMPHASIS_SPIN', message('Spin'), 'spin', {featured: true}),
  e('emphasis', 'basic', 'EMPHASIS_GROW_SHRINK', message('Grow/Shrink'), 'grow', {featured: true}),
  e('emphasis', 'subtle', 'EMPHASIS_DESATURATE', message('Desaturate'), 'desaturate', {featured: true}),
  e('emphasis', 'subtle', 'EMPHASIS_CONTRASTING_DARKEN', message('Darken'), 'darken', {featured: true}),
  e('emphasis', 'subtle', 'EMPHASIS_LIGHTEN', message('Lighten'), 'lighten', {featured: true}),
  e('emphasis', 'basic', 'EMPHASIS_TRANSPARENCY', message('Transparency'), 'transparency', {featured: true}),
  e('emphasis', 'subtle', 'EMPHASIS_OBJECT_COLOR', message('Object color'), 'recolor', {featured: true, color: true}),
  e('emphasis', 'subtle', 'EMPHASIS_COMPLEMENTARY_COLOR', message('Complementary color'), 'complement', {featured: true}),
  e('emphasis', 'basic', 'EMPHASIS_LINE_COLOR', message('Line color'), 'line-color', {featured: true, color: true}),
  e('emphasis', 'basic', 'EMPHASIS_FILL_COLOR', message('Fill color'), 'recolor', {featured: true, color: true}),
  e('emphasis', 'subtle', 'EMPHASIS_COMPLEMENTARY_COLOR_2', message('Complementary color 2'), 'complement'),
  e('emphasis', 'subtle', 'EMPHASIS_CONTRASTING_COLOR', message('Contrasting color'), 'complement'),
  e('emphasis', 'moderate', 'EMPHASIS_GROW_WITH_COLOR', message('Grow with color'), 'grow', {color: true}),
  e('emphasis', 'moderate', 'EMPHASIS_SHIMMER', message('Shimmer'), 'shimmer'),
  e('emphasis', 'exciting', 'EMPHASIS_BLINK', message('Blink'), 'blink'),

  e('exit', 'basic', 'EXIT_DISAPPEAR', message('Disappear'), 'appear', {featured: true}),
  e('exit', 'subtle', 'EXIT_FADE', message('Fade out'), 'fade', {featured: true}),
  e('exit', 'basic', 'EXIT_FLY_OUT_TO', message('Fly out'), 'fly', {featured: true, options: FROM8('EXIT_FLY_OUT_TO', 'TO')}),
  e('exit', 'moderate', 'EXIT_FLOAT_DOWN', message('Float out'), 'float-down', {featured: true, family: 'exitfloat'}),
  e('exit', 'basic', 'EXIT_SPLIT', message('Split close'), 'split', {featured: true, options: SPLIT('EXIT_SPLIT')}),
  e('exit', 'basic', 'EXIT_WIPE_FROM', message('Wipe'), 'wipe', {featured: true, options: FROM4('EXIT_WIPE_FROM', 'FROM')}),
  e('exit', 'basic', 'EXIT_CIRCLE', message('Shape'), 'iris', {featured: true, family: 'shape', options: IN_OUT('EXIT_CIRCLE', true)}),
  e('exit', 'basic', 'EXIT_WHEEL', message('Wheel'), 'wheel', {featured: true, options: WHEEL('EXIT_WHEEL')}),
  e('exit', 'basic', 'EXIT_RANDOM_BARS', message('Random bars'), 'bars', {featured: true, options: HV('EXIT_RANDOM_BARS')}),
  e('exit', 'moderate', 'EXIT_SHRINK_AND_TURN', message('Shrink and turn'), 'grow-turn', {featured: true}),
  e('exit', 'subtle', 'EXIT_ZOOM', message('Zoom'), 'zoom', {featured: true, options: CENTER('EXIT_ZOOM')}),
  e('exit', 'subtle', 'EXIT_SWIVEL', message('Swivel'), 'swivel', {featured: true}),
  e('exit', 'exciting', 'EXIT_BOUNCE', message('Bounce'), 'bounce', {featured: true}),
  e('exit', 'basic', 'EXIT_BLINDS', message('Blinds'), 'blinds', {options: HV('EXIT_BLINDS')}),
  e('exit', 'basic', 'EXIT_BOX', message('Box'), 'iris', {family: 'shape', options: IN_OUT('EXIT_BOX', true)}),
  e('exit', 'basic', 'EXIT_CHECKERBOARD', message('Checkerboard'), 'checker', {options: [o('EXIT_CHECKERBOARD_ACROSS', message('Across'), true), o('EXIT_CIRCLE_OUT', message('Upward'))]}),
  e('exit', 'basic', 'EXIT_DIAMOND', message('Diamond'), 'iris', {family: 'shape', options: IN_OUT('EXIT_DIAMOND', true)}),
  e('exit', 'basic', 'EXIT_DISSOLVE_OUT', message('Dissolve out'), 'dissolve'),
  e('exit', 'basic', 'EXIT_PEEK_OUT_TO', message('Peek out'), 'peek', {options: FROM4('EXIT_PEEK_OUT_TO', 'TO')}),
  e('exit', 'basic', 'EXIT_PLUS', message('Plus'), 'iris', {family: 'shape', options: IN_OUT('EXIT_PLUS', true)}),
  e('exit', 'basic', 'EXIT_STRIPS', message('Strips'), 'wipe', {options: STRIPS('EXIT_STRIPS')}),
  e('exit', 'basic', 'EXIT_WEDGE', message('Wedge'), 'wheel'),
  e('exit', 'subtle', 'EXIT_CONTRACT', message('Contract'), 'expand'),
  e('exit', 'moderate', 'EXIT_BASIC_ZOOM', message('Basic zoom'), 'zoom', {
    options: [
      o('EXIT_BASIC_ZOOM_OUT', message('Outward'), true),
      o('EXIT_BASIC_ZOOM_OUT_TO_SCREEN_CENTER', message('Out to screen center')),
      o('EXIT_BASIC_ZOOM_OUT_SLIGHTLY', message('Out slightly')),
      o('EXIT_BASIC_ZOOM_IN', message('Inward')),
      o('EXIT_BASIC_ZOOM_IN_TO_SCREEN_BOTTOM', message('In to screen bottom')),
      o('EXIT_BASIC_ZOOM_IN_SLIGHTLY', message('In slightly')),
    ],
  }),
  e('exit', 'moderate', 'EXIT_CENTER_REVOLVE', message('Center revolve'), 'revolve'),
  e('exit', 'moderate', 'EXIT_COLLAPSE', message('Collapse'), 'expand', {options: [o('EXIT_COLLAPSE_ACROSS', message('Across'), true), ...FROM4('EXIT_COLLAPSE_TO', 'TO').map(option => ({...option, default: false}))]}),
  e('exit', 'moderate', 'EXIT_FLOAT_UP', message('Float up'), 'float', {family: 'exitfloat'}),
  e('exit', 'moderate', 'EXIT_SINK_DOWN', message('Sink down'), 'float-down'),
  e('exit', 'moderate', 'EXIT_SPINNER', message('Spinner'), 'grow-turn'),
  e('exit', 'moderate', 'EXIT_STRETCHY', message('Stretch'), 'expand'),
  e('exit', 'exciting', 'EXIT_BASIC_SWIVEL', message('Basic swivel'), 'swivel', {options: HV('EXIT_BASIC_SWIVEL')}),
  e('exit', 'exciting', 'EXIT_BOOMERANG', message('Boomerang'), 'revolve'),
  e('exit', 'exciting', 'EXIT_CREDITS', message('Credits'), 'float'),
  e('exit', 'exciting', 'EXIT_CURVE_DOWN', message('Curve down'), 'curve'),
  e('exit', 'exciting', 'EXIT_DROP', message('Drop'), 'drop'),
  e('exit', 'exciting', 'EXIT_FLIP', message('Flip'), 'swivel'),
  e('exit', 'exciting', 'EXIT_FLOAT', message('Float'), 'float'),
  e('exit', 'exciting', 'EXIT_PINWHEEL', message('Pinwheel'), 'grow-turn'),
  e('exit', 'exciting', 'EXIT_SPIRAL_OUT', message('Spiral out'), 'curve'),
  e('exit', 'exciting', 'EXIT_WHIP', message('Whip'), 'fly'),

  e('path', 'lines', 'MOTION_DOWN', message('Lines'), 'path', {featured: true, family: 'pathlines', path: 'M20 4 L20 24'}),
  e('path', 'lines', 'MOTION_ARC_DOWN', message('Arcs'), 'path', {featured: true, family: 'patharcs', path: 'M6 8 Q20 30 34 8'}),
  e('path', 'lines', 'MOTION_TURN_DOWN', message('Turns'), 'path', {featured: true, family: 'pathturns', path: 'M6 6 L22 6 Q30 6 30 14 L30 24'}),
  e('path', 'basic', 'MOTION_CIRCLE', message('Shapes'), 'path', {featured: true, family: 'pathshapes'}),
  e('path', 'special', 'MOTION_HORIZONTAL_FIGURE_8_FOUR', message('Loops'), 'path', {featured: true, family: 'pathloops'}),
  e('path', 'basic', 'MOTION_CUSTOM_PATH', message('Custom path'), 'path', {
    featured: true,
    path: 'M6 22 C10 6 18 26 24 12 S34 8 34 18',
    options: [o('MOTION_CUSTOM_PATH_LINE', message('Lines'), true), o('MOTION_CUSTOM_PATH_CURVE', message('Curve')), o('MOTION_CUSTOM_PATH_SCRIBBLE', message('Scribble'))],
  }),
  e('path', 'basic', 'MOTION_PATH_4_POINT_STAR', message('4-point star'), 'path'),
  e('path', 'basic', 'MOTION_PATH_5_POINT_STAR', message('5-point star'), 'path'),
  e('path', 'basic', 'MOTION_PATH_6_POINT_STAR', message('6-point star'), 'path'),
  e('path', 'basic', 'MOTION_PATH_8_POINT_STAR', message('8-point star'), 'path'),
  e('path', 'basic', 'MOTION_CRESCENT_MOON', message('Crescent moon'), 'path', {path: 'M24 4 A10 10 0 1 0 24 24 A8 8 0 1 1 24 4'}),
  e('path', 'basic', 'MOTION_DIAMOND', message('Diamond'), 'path', {family: 'pathshapes'}),
  e('path', 'basic', 'MOTION_EQUAL_TRIANGLE', message('Equal triangle'), 'path', {family: 'pathshapes'}),
  e('path', 'basic', 'MOTION_FOOTBALL', message('Football'), 'path', {path: 'M6 14 Q20 0 34 14 Q20 28 6 14'}),
  e('path', 'basic', 'MOTION_HEART', message('Heart'), 'path', {path: 'M20 24 C4 14 8 2 20 9 C32 2 36 14 20 24'}),
  e('path', 'basic', 'MOTION_HEXAGON', message('Hexagon'), 'path', {family: 'pathshapes'}),
  e('path', 'basic', 'MOTION_OCTAGON', message('Octagon'), 'path', {family: 'pathshapes'}),
  e('path', 'basic', 'MOTION_PARALLELOGRAM', message('Parallelogram'), 'path', {family: 'pathshapes', path: 'M12 6 L34 6 L28 22 L6 22 Z'}),
  e('path', 'basic', 'MOTION_PENTAGON', message('Pentagon'), 'path', {family: 'pathshapes'}),
  e('path', 'basic', 'MOTION_RIGHT_TRIANGLE', message('Right triangle'), 'path', {family: 'pathshapes', path: 'M10 4 L10 24 L30 24 Z'}),
  e('path', 'basic', 'MOTION_SQUARE', message('Square'), 'path', {family: 'pathshapes', path: 'M11 5 L29 5 L29 23 L11 23 Z'}),
  e('path', 'basic', 'MOTION_TEARDROP', message('Teardrop'), 'path', {path: 'M20 4 L28 16 A8 8 0 1 1 12 16 Z'}),
  e('path', 'basic', 'MOTION_TRAPEZOID', message('Trapezoid'), 'path', {family: 'pathshapes', path: 'M13 6 L27 6 L34 22 L6 22 Z'}),
  e('path', 'lines', 'MOTION_ARC_LEFT', message('Arc left'), 'path', {family: 'patharcs', path: 'M28 4 Q4 14 28 24'}),
  e('path', 'lines', 'MOTION_ARC_RIGHT', message('Arc right'), 'path', {family: 'patharcs', path: 'M12 4 Q36 14 12 24'}),
  e('path', 'lines', 'MOTION_ARC_UP', message('Arc up'), 'path', {family: 'patharcs', path: 'M6 22 Q20 -2 34 22'}),
  e('path', 'lines', 'MOTION_BOUNCE_LEFT', message('Bounce left'), 'path', {path: 'M34 6 Q28 24 22 24 Q16 12 12 24 Q8 18 6 24'}),
  e('path', 'lines', 'MOTION_BOUNCE_RIGHT', message('Bounce right'), 'path', {path: 'M6 6 Q12 24 18 24 Q24 12 28 24 Q32 18 34 24'}),
  e('path', 'lines', 'MOTION_CURVY_LEFT', message('Curvy left'), 'path', {path: 'M34 8 C26 -2 22 30 14 18 S6 14 6 20'}),
  e('path', 'lines', 'MOTION_CURVY_RIGHT', message('Curvy right'), 'path', {path: 'M6 8 C14 -2 18 30 26 18 S34 14 34 20'}),
  e('path', 'lines', 'MOTION_DECAYING_WAVE', message('Decaying wave'), 'path', {path: 'M4 14 Q8 0 12 14 T20 14 T26 14 T32 14 T36 14'}),
  e('path', 'lines', 'MOTION_DIAGONAL_DOWN_RIGHT', message('Diagonal down right'), 'path', {path: 'M8 6 L32 22'}),
  e('path', 'lines', 'MOTION_DIAGONAL_UP_RIGHT', message('Diagonal up right'), 'path', {path: 'M8 22 L32 6'}),
  e('path', 'lines', 'MOTION_FUNNEL', message('Funnel'), 'path', {path: 'M6 4 Q34 6 10 10 Q30 12 14 16 Q26 18 18 22 L20 26'}),
  e('path', 'lines', 'MOTION_HEARTBEAT', message('Heartbeat'), 'path', {path: 'M4 16 L14 16 L17 6 L21 24 L24 12 L26 16 L36 16'}),
  e('path', 'lines', 'MOTION_LEFT', message('To the left'), 'path', {family: 'pathlines', path: 'M34 14 L6 14'}),
  e('path', 'lines', 'MOTION_RIGHT', message('To the right'), 'path', {family: 'pathlines', path: 'M6 14 L34 14'}),
  e('path', 'lines', 'MOTION_S_CURVE_1', message('S curve 1'), 'path', {path: 'M10 4 C34 4 6 24 30 24'}),
  e('path', 'lines', 'MOTION_S_CURVE_2', message('S curve 2'), 'path', {path: 'M6 18 C14 -4 26 32 34 10'}),
  e('path', 'lines', 'MOTION_SINE_WAVE', message('Sine wave'), 'path', {path: 'M4 14 Q8 4 12 14 T20 14 T28 14 T36 14'}),
  e('path', 'lines', 'MOTION_SINE_SPIRAL_LEFT', message('Spiral left'), 'path', {path: 'M34 4 C4 4 4 24 20 24 C30 24 30 12 22 12 C16 12 16 18 20 18'}),
  e('path', 'lines', 'MOTION_SINE_SPIRAL_RIGHT', message('Spiral right'), 'path', {path: 'M6 4 C36 4 36 24 20 24 C10 24 10 12 18 12 C24 12 24 18 20 18'}),
  e('path', 'lines', 'MOTION_SPRING', message('Spring'), 'path', {path: 'M6 14 C6 4 14 4 14 14 C14 24 10 24 12 14 C14 4 22 4 22 14 C22 24 18 24 20 14 C22 4 30 4 30 14 L34 14'}),
  e('path', 'lines', 'MOTION_STAIRS_DOWN', message('Stairs down'), 'path', {path: 'M6 6 L12 6 L12 12 L20 12 L20 18 L28 18 L28 24 L34 24'}),
  e('path', 'lines', 'MOTION_TURN_DOWN_RIGHT', message('Turn down right'), 'path', {family: 'pathturns', path: 'M10 4 L10 16 Q10 22 16 22 L34 22'}),
  e('path', 'lines', 'MOTION_TURN_UP', message('Turn up'), 'path', {family: 'pathturns', path: 'M6 22 L22 22 Q30 22 30 14 L30 4'}),
  e('path', 'lines', 'MOTION_TURN_UP_RIGHT', message('Turn up right'), 'path', {family: 'pathturns', path: 'M10 24 L10 12 Q10 6 16 6 L34 6'}),
  e('path', 'lines', 'MOTION_UP', message('Upward'), 'path', {family: 'pathlines', path: 'M20 24 L20 4'}),
  e('path', 'lines', 'MOTION_WAVE', message('Wave'), 'path', {path: 'M4 14 C10 2 14 2 20 14 S30 26 36 14'}),
  e('path', 'lines', 'MOTION_ZIGZAG', message('Zigzag'), 'path', {path: 'M4 8 L10 20 L16 8 L22 20 L28 8 L34 20'}),
  e('path', 'special', 'MOTION_BEAN', message('Bean'), 'path', {path: 'M10 8 C16 2 30 2 30 12 C30 24 18 26 14 20 C12 16 6 16 10 8'}),
  e('path', 'special', 'MOTION_CURVED_SQUARE', message('Curved square'), 'path', {path: 'M10 6 Q20 10 30 6 Q26 14 30 22 Q20 18 10 22 Q14 14 10 6'}),
  e('path', 'special', 'MOTION_CURVED_X', message('Curved X'), 'path', {path: 'M8 4 Q20 14 32 4 Q22 14 32 24 Q20 14 8 24 Q18 14 8 4'}),
  e('path', 'special', 'MOTION_CURVY_STAR', message('Curvy star'), 'path', {path: 'M20 3 Q23 11 31 9 Q25 15 30 23 Q22 19 20 26 Q18 19 10 23 Q15 15 9 9 Q17 11 20 3'}),
  e('path', 'special', 'MOTION_FIGURE_8_FOUR', message('Figure 8 four'), 'path', {path: 'M20 14 C26 2 34 6 30 12 C26 18 22 10 20 14 C18 18 14 26 10 20 C6 14 14 10 20 14'}),
  e('path', 'special', 'MOTION_INVERTED_SQUARE', message('Inverted square'), 'path', {path: 'M8 4 Q20 14 32 4 Q22 14 32 24 Q20 14 8 24 Q18 14 8 4'}),
  e('path', 'special', 'MOTION_INVERTED_TRIANGLE', message('Inverted triangle'), 'path', {path: 'M8 6 Q20 14 32 6 Q22 12 20 24 Q18 12 8 6'}),
  e('path', 'special', 'MOTION_LOOP_DE_LOOP', message('Loop de loop'), 'path', {family: 'pathloops', path: 'M4 20 L16 20 C26 20 26 6 20 6 C14 6 14 20 24 20 L36 20'}),
  e('path', 'special', 'MOTION_NEUTRON', message('Neutron'), 'path', {path: 'M20 14 C34 2 36 26 20 14 C4 2 6 26 20 14 C10 0 30 0 20 14'}),
  e('path', 'special', 'MOTION_PEANUT', message('Peanut'), 'path', {path: 'M8 14 C8 4 18 6 20 10 C22 6 32 4 32 14 C32 24 22 22 20 18 C18 22 8 24 8 14'}),
  e('path', 'special', 'MOTION_POINTY_STAR', message('Pointy star'), 'path'),
  e('path', 'special', 'MOTION_SWOOSH', message('Swoosh'), 'path', {path: 'M4 8 C10 24 28 24 36 6 C28 18 14 18 4 8'}),
  e('path', 'special', 'MOTION_VERTICAL_FIGURE_8', message('Vertical figure 8'), 'path', {family: 'pathloops', path: 'M20 14 C30 10 30 2 20 2 C10 2 10 10 20 14 C30 18 30 26 20 26 C10 26 10 18 20 14'}),
];

export const FAMILIES: Record<string, string[]> = {
  entrshape: ['ENTRANCE_CIRCLE', 'ENTRANCE_BOX', 'ENTRANCE_DIAMOND', 'ENTRANCE_PLUS'],
  shape: ['EXIT_CIRCLE', 'EXIT_BOX', 'EXIT_DIAMOND', 'EXIT_PLUS'],
  pathlines: ['MOTION_DOWN', 'MOTION_LEFT', 'MOTION_RIGHT', 'MOTION_UP'],
  patharcs: ['MOTION_ARC_DOWN', 'MOTION_ARC_LEFT', 'MOTION_ARC_RIGHT', 'MOTION_ARC_UP'],
  pathturns: ['MOTION_TURN_DOWN', 'MOTION_TURN_DOWN_RIGHT', 'MOTION_TURN_UP', 'MOTION_TURN_UP_RIGHT'],
  pathshapes: ['MOTION_CIRCLE', 'MOTION_DIAMOND', 'MOTION_EQUAL_TRIANGLE', 'MOTION_HEXAGON', 'MOTION_OCTAGON', 'MOTION_PARALLELOGRAM', 'MOTION_PENTAGON', 'MOTION_RIGHT_TRIANGLE', 'MOTION_SQUARE', 'MOTION_TRAPEZOID'],
  pathloops: ['MOTION_HORIZONTAL_FIGURE_8_FOUR', 'MOTION_VERTICAL_FIGURE_8', 'MOTION_LOOP_DE_LOOP'],
  entrfloat: ['ENTRANCE_FLOAT_UP', 'ENTRANCE_FLOAT_DOWN'],
  exitfloat: ['EXIT_FLOAT_UP', 'EXIT_FLOAT_DOWN'],
};

export const GROUPS: {key: EffectGroup; label: MessageDescriptor; tab: MessageDescriptor; presetClass: string}[] = [
  {key: 'entrance', label: message('Entrance'), tab: message('Entrance'), presetClass: 'PRESET_CLASS_ENTR'},
  {key: 'emphasis', label: message('Emphasis'), tab: message('Emphasis'), presetClass: 'PRESET_CLASS_EMPH'},
  {key: 'exit', label: message('Exit effects'), tab: message('Exits'), presetClass: 'PRESET_CLASS_EXIT'},
  {key: 'path', label: message('Motion paths'), tab: message('Paths'), presetClass: 'PRESET_CLASS_PATH'},
];

export const LEVELS: Record<Level, MessageDescriptor> = {
  basic: message('Basic'),
  subtle: message('Subtle'),
  moderate: message('Moderate effects'),
  exciting: message('Exciting'),
  lines: message('Lines and curves'),
  special: message('Special paths'),
};

function polygon(sides: number, radius = 10, inner = 0, start = -90) {
  const points: string[] = [];
  const count = inner ? sides * 2 : sides;
  for (let i = 0; i < count; i++) {
    const r = inner && i % 2 ? inner : radius;
    const angle = ((start + (360 / count) * i) * Math.PI) / 180;
    points.push(`${(20 + r * Math.cos(angle)).toFixed(1)} ${(14 + r * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${points.join(' L')} Z`;
}

const GENERATED: Record<string, string> = {
  MOTION_CIRCLE: 'M20 4 A10 10 0 1 1 19.9 4 Z',
  MOTION_DIAMOND: polygon(4, 11),
  MOTION_EQUAL_TRIANGLE: polygon(3, 12),
  MOTION_HEXAGON: polygon(6, 11),
  MOTION_OCTAGON: polygon(8, 11, 0, -112.5),
  MOTION_PENTAGON: polygon(5, 11),
  MOTION_PATH_4_POINT_STAR: polygon(4, 12, 4),
  MOTION_PATH_5_POINT_STAR: polygon(5, 12, 5),
  MOTION_PATH_6_POINT_STAR: polygon(6, 12, 6),
  MOTION_PATH_8_POINT_STAR: polygon(8, 12, 7),
  MOTION_POINTY_STAR: polygon(4, 13, 2.5),
  MOTION_HORIZONTAL_FIGURE_8_FOUR: 'M20 14 C26 4 36 4 36 14 C36 24 26 24 20 14 C14 4 4 4 4 14 C4 24 14 24 20 14',
};

export function pathOf(effect: EffectDef): string {
  return effect.path ?? GENERATED[effect.preset] ?? 'M6 20 C12 4 28 4 34 20';
}
