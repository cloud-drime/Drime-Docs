import {EQUATIONS} from '../labels.generated';

export function equationsOfGroup(main: number) {
  return EQUATIONS.filter(eq => eq.id >>> 24 === main);
}

const SYMBOLS: Record<string, string> = {
  pm: '\\pm', infinity: '\\infty', equals: '=', neq: '\\neq', about: '\\sim', times: '\\times', div: '\\div', factorial: '!', propto: '\\propto',
  less: '<', ll: '\\ll', greater: '>', gg: '\\gg', leq: '\\leq', geq: '\\geq', mp: '\\mp', cong: '\\cong', approx: '\\approx', equiv: '\\equiv',
  forall: '\\forall', additional: '\\complement', partial: '\\partial', sqrt: '\\sqrt{\\,}', cbrt: '\\sqrt[3]{\\,}', qdrt: '\\sqrt[4]{\\,}', cup: '\\cup',
  cap: '\\cap', emptyset: '\\emptyset', percent: '\\%', degree: '{}^\\circ', fahrenheit: '{}^\\circ\\mathrm{F}', celsius: '{}^\\circ\\mathrm{C}', inc: '\\Delta',
  nabla: '\\nabla', exists: '\\exists', notexists: '\\nexists', in: '\\in', ni: '\\ni', leftarrow: '\\leftarrow', uparrow: '\\uparrow', rightarrow: '\\rightarrow',
  downarrow: '\\downarrow', leftrightarrow: '\\leftrightarrow', therefore: '\\therefore', plus: '+', minus: '-', not: '\\neg', ast: '\\ast', bullet: '\\bullet',
  vdots: '\\vdots', cdots: '\\cdots', rddots: '\\mathinner{\\kern1mu\\raise1pt{.}\\kern2mu\\raise4pt{.}\\kern2mu\\raise7pt{.}\\kern1mu}', ddots: '\\ddots', aleph: '\\aleph', beth: '\\beth', QED: '\\blacksquare',
  xsi: '\\xi', o: 'o', Xsi: '\\Xi', O: 'O',
};

const FIXED: Record<string, string> = {
  FractionVertical: '\\frac{x}{y}', FractionDiagonal: '{}^{x}\\!/\\!{}_{y}', FractionHorizontal: 'x/y', FractionSmall: '\\tfrac{x}{y}',
  FractionDifferential_1: '\\frac{dy}{dx}', FractionDifferential_2: '\\frac{\\Delta y}{\\Delta x}', FractionDifferential_3: '\\frac{\\partial y}{\\partial x}', FractionDifferential_4: '\\frac{\\delta y}{\\delta x}', FractionPi_2: '\\frac{\\pi}{2}',
  ScriptSup: 'x^{y}', ScriptSub: 'x_{y}', ScriptSubSup: 'x_{y}^{z}', ScriptSubSupLeft: '{}_{y}^{z}x', ScriptCustom_1: 'e^{-i\\omega t}', ScriptCustom_2: 'x^{2}', ScriptCustom_3: '{}^{n}_{1}Y', ScriptCustom_4: 'x_{1}',
  RadicalSqrt: '\\sqrt{x}', RadicalRoot_n: '\\sqrt[n]{x}', RadicalRoot_2: '\\sqrt[2]{x}', RadicalRoot_3: '\\sqrt[3]{x}', RadicalCustom_1: '\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}', RadicalCustom_2: '\\sqrt{a^2+b^2}',
  Integral_dx: 'dx', Integral_dy: 'dy', Integral_dtheta: 'd\\theta',
  LargeOperator_Custom_1: '\\sum_{k=0}^{n}\\binom{n}{k}', LargeOperator_Custom_2: '\\sum_{i=0}^{n}', LargeOperator_Custom_3: '\\sum_{0\\le i\\le m}', LargeOperator_Custom_4: '\\prod_{k=1}^{n}A_k', LargeOperator_Custom_5: '\\bigcup_{n=1}^{m}',
  Bracket_Round: '(x)', Bracket_Square: '[x]', Bracket_Curve: '\\{x\\}', Bracket_Angle: '\\langle x\\rangle', Bracket_LowLim: '\\lfloor x\\rfloor', Bracket_UppLim: '\\lceil x\\rceil', Bracket_Line: '|x|', Bracket_LineDouble: '\\|x\\|',
  Bracket_Square_OpenOpen: '[x[', Bracket_Square_CloseClose: ']x]', Bracket_Square_CloseOpen: ']x[', Bracket_SquareDouble: '[\\![x]\\!]',
  Bracket_Round_Delimiter_2: '(x|y)', Bracket_Curve_Delimiter_2: '\\{x|y\\}', Bracket_Angle_Delimiter_2: '\\langle x|y\\rangle', Bracket_Angle_Delimiter_3: '\\langle x|y|z\\rangle',
  Bracket_Round_OpenNone: '(x', Bracket_Round_NoneOpen: 'x)', Bracket_Square_OpenNone: '[x', Bracket_Square_NoneOpen: 'x]', Bracket_Curve_OpenNone: '\\{x', Bracket_Curve_NoneOpen: 'x\\}', Bracket_Angle_OpenNone: '\\langle x', Bracket_Angle_NoneOpen: 'x\\rangle',
  Bracket_LowLim_OpenNone: '\\lfloor x', Bracket_LowLim_NoneNone: 'x\\rfloor', Bracket_UppLim_OpenNone: '\\lceil x', Bracket_UppLim_NoneOpen: 'x\\rceil', Bracket_Line_OpenNone: '|x', Bracket_Line_NoneOpen: 'x|', Bracket_LineDouble_OpenNone: '\\|x', Bracket_LineDouble_NoneOpen: 'x\\|', Bracket_SquareDouble_OpenNone: '[\\![x', Bracket_SquareDouble_NoneOpen: 'x]\\!]',
  Bracket_Custom_1: 'f(x)=\\begin{cases}-x\\\\x\\end{cases}', Bracket_Custom_2: '\\begin{cases}x\\\\y\\end{cases}', Bracket_Custom_3: '\\binom{n}{k}', Bracket_Custom_4: '\\left\\langle{n\\atop k}\\right\\rangle', Bracket_Custom_5: '\\begin{Bmatrix}x\\\\y\\\\z\\end{Bmatrix}', Bracket_Custom_6: '\\begin{pmatrix}x\\\\y\\end{pmatrix}', Bracket_Custom_7: '\\begin{bmatrix}x\\\\y\\end{bmatrix}',
  Function_Custom_1: '\\sin\\theta', Function_Custom_2: '\\cos 2x', Function_Custom_3: '\\tan\\theta=\\frac{\\sin\\theta}{\\cos\\theta}',
  Accent_Dot: '\\dot a', Accent_DDot: '\\ddot a', Accent_DDDot: '\\dddot a', Accent_Hat: '\\hat a', Accent_Check: '\\check a', Accent_Accent: '\\acute a', Accent_Grave: '\\grave a', Accent_Smile: '\\breve a', Accent_Tilde: '\\tilde a', Accent_Bar: '\\bar a', Accent_DoubleBar: '\\bar{\\bar a}',
  Accent_CurveBracketTop: '\\overbrace{a}', Accent_CurveBracketBot: '\\underbrace{a}', Accent_GroupTop: '\\overgroup{a}', Accent_GroupBot: '\\undergroup{a}', Accent_ArrowL: '\\overleftarrow{a}', Accent_ArrowR: '\\overrightarrow{a}', Accent_ArrowD: '\\overleftrightarrow{a}', Accent_HarpoonL: '\\overleftharpoon{a}', Accent_HarpoonR: '\\overrightharpoon{a}',
  Accent_BorderBox: '\\boxed{a}', Accent_BorderBoxCustom: '\\boxed{a^2=b^2+c^2}', Accent_BarTop: '\\overline{a}', Accent_BarBot: '\\underline{a}', Accent_Custom_1: '\\overrightarrow{AB}', Accent_Custom_2: '\\overline{a\\oplus b}', Accent_Custom_3: '\\overbrace{a+b}',
  LimitLog_LogBase: '\\log_{a}b', LimitLog_Log: '\\log x', LimitLog_Lim: '\\lim_{n}x', LimitLog_Min: '\\min_{n}x', LimitLog_Max: '\\max_{n}x', LimitLog_Ln: '\\ln x', LimitLog_Custom_1: '\\lim_{n\\to\\infty}(1+\\tfrac{1}{n})^n', LimitLog_Custom_2: '\\max_{0\\le x\\le 1}xe^{-x^2}',
  Operator_ColonEquals: ':=', Operator_EqualsEquals: '==', Operator_PlusEquals: '+=', Operator_MinusEquals: '-=', Operator_Definition: '\\stackrel{\\mathrm{def}}{=}', Operator_UnitOfMeasure: '\\stackrel{m}{=}', Operator_DeltaEquals: '\\stackrel{\\Delta}{=}',
  Operator_ArrowL_Top: '\\xleftarrow{a}', Operator_ArrowR_Top: '\\xrightarrow{a}', Operator_ArrowL_Bot: '\\xleftarrow[a]{}', Operator_ArrowR_Bot: '\\xrightarrow[a]{}', Operator_DoubleArrowL_Top: '\\xLeftarrow{a}', Operator_DoubleArrowR_Top: '\\xRightarrow{a}', Operator_DoubleArrowL_Bot: '\\xLeftarrow[a]{}', Operator_DoubleArrowR_Bot: '\\xRightarrow[a]{}', Operator_ArrowD_Top: '\\xleftrightarrow{a}', Operator_ArrowD_Bot: '\\xleftrightarrow[a]{}', Operator_DoubleArrowD_Top: '\\xLeftrightarrow{a}', Operator_DoubleArrowD_Bot: '\\xLeftrightarrow[a]{}',
  Operator_Custom_1: '\\xrightarrow{\\mathrm{yields}}', Operator_Custom_2: '\\xrightarrow{\\Delta}',
  Matrix_Dots_Center: '\\cdots', Matrix_Dots_Baseline: '\\ldots', Matrix_Dots_Vertical: '\\vdots', Matrix_Dots_Diagonal: '\\ddots',
  Matrix_Identity_2: '\\begin{matrix}1&0\\\\0&1\\end{matrix}', Matrix_Identity_2_NoZeros: '\\begin{matrix}1&\\\\&1\\end{matrix}', Matrix_Identity_3: '\\begin{matrix}1&0&0\\\\0&1&0\\\\0&0&1\\end{matrix}', Matrix_Identity_3_NoZeros: '\\begin{matrix}1&&\\\\&1&\\\\&&1\\end{matrix}',
  Matrix_2_2_RoundBracket: '\\begin{pmatrix}x&y\\\\z&w\\end{pmatrix}', Matrix_2_2_SquareBracket: '\\begin{bmatrix}x&y\\\\z&w\\end{bmatrix}', Matrix_2_2_LineBracket: '\\begin{vmatrix}x&y\\\\z&w\\end{vmatrix}', Matrix_2_2_DLineBracket: '\\begin{Vmatrix}x&y\\\\z&w\\end{Vmatrix}', Matrix_Flat_Round: '\\begin{pmatrix}\\cdots\\end{pmatrix}', Matrix_Flat_Square: '\\begin{bmatrix}\\cdots\\end{bmatrix}',
};

const INTEGRALS: Record<string, string> = {'': '\\int', Double: '\\iint', Triple: '\\iiint', Oriented: '\\oint', OrientedDouble: '\\oiint', OrientedTriple: '\\oiiint'};
const OPERATORS: Record<string, string> = {Sum: '\\sum', Prod: '\\prod', CoProd: '\\coprod', Union: '\\bigcup', Intersection: '\\bigcap', Disjunction: '\\bigvee', Conjunction: '\\bigwedge'};

export function equationLatex(name: string): string {
  if (FIXED[name]) return FIXED[name];
  if (name.startsWith('Symbol_')) {
    const symbol = name.slice('Symbol_'.length);
    return SYMBOLS[symbol] ?? `\\${symbol}`;
  }
  let match = /^Integral(Oriented)?(Double|Triple)?(CenterSubSup|SubSup)?$/.exec(name);
  if (match) {
    const base = INTEGRALS[`${match[1] ?? ''}${match[2] ?? ''}`];
    if (match[3] === 'SubSup') return `${base}_{a}^{b}`;
    if (match[3] === 'CenterSubSup') return `${base}\\limits_{a}^{b}`;
    return base;
  }
  match = /^LargeOperator_([A-Za-z]+?)(?:_(CenterSubSup|SubSup|CenterSub|Sub))?$/.exec(name);
  if (match && OPERATORS[match[1]]) {
    const base = OPERATORS[match[1]];
    switch (match[2]) {
      case 'CenterSubSup':
        return `${base}\\limits_{k}^{n}`;
      case 'SubSup':
        return `${base}\\nolimits_{k}^{n}`;
      case 'CenterSub':
        return `${base}\\limits_{k}`;
      case 'Sub':
        return `${base}\\nolimits_{k}`;
      default:
        return base;
    }
  }
  match = /^Function_(1_)?([A-Z][a-z]+)$/.exec(name);
  if (match) return `\\${match[2].toLowerCase()}${match[1] ? '^{-1}' : ''}x`;
  match = /^Matrix_(\d)_(\d)$/.exec(name);
  if (match) {
    const row = Array(Number(match[2])).fill('\\square').join('&');
    return `\\begin{matrix}${Array(Number(match[1])).fill(row).join('\\\\')}\\end{matrix}`;
  }
  return name;
}
