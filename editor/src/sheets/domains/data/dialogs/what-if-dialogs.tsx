import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {DeleteIcon, EditIcon, PlusIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, ConfirmationDialog, Dialog, DialogBody, DialogFooter, DialogHeader, IconButton, Option, type PrimitiveValue, Radio, RadioGroup, Select, TextField, Tooltip, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {openEngineDialog} from '../../../../shell/engine-dialog';

const RANGE_ERRORS: Record<string, MessageDescriptor> = {
  DataRangeError: message('The reference is not valid.'),
  MustSingleCell: message('The reference must be a single cell.'),
  MustContainFormula: message('The cell must contain a formula.'),
  MustFormulaResultNumber: message('The formula must result in a number.'),
  MustContainValue: message('The cell must contain a value.'),
  TooManyVarCellsSolver: message('Too many variable cells.'),
  TooManyCells: message('Too many cells.'),
  DataConstraintError: message('A constraint must be a number, a simple reference or a formula with a numeric value.'),
  UnequalCellsNumber: message('The cell reference and the constraint have a different number of cells.'),
};

const REQUIRED = message('This field is required.');
const NOT_A_NUMBER = message('Enter a whole or decimal number.');

function useRangeCheck() {
  const engine = useEngine();
  return async (type: string, value: string): Promise<MessageDescriptor | null> => {
    if (!value.trim()) return REQUIRED;
    const result = await engine.client.host<string>('cellValidateRange', type, value, true);
    return result === 'No' ? null : RANGE_ERRORS[result] ?? RANGE_ERRORS.DataRangeError;
  };
}

function errorOf(error: MessageDescriptor | null | undefined) {
  return error ? <Trans {...error} /> : undefined;
}

export interface GoalSeekRequest {
  cell: string;
  value: string;
  changing: string;
}

export function GoalSeekDialog({cell}: {cell: string}) {
  const {close} = useDialogContext();
  const check = useRangeCheck();
  const [values, setValues] = useState<GoalSeekRequest>({cell, value: '', changing: ''});
  const [errors, setErrors] = useState<Partial<Record<keyof GoalSeekRequest, MessageDescriptor | null>>>({});

  const submit = async () => {
    const next = {
      cell: await check('GoalSeek_Cell', values.cell),
      value: !values.value.trim() ? REQUIRED : Number.isNaN(Number(values.value.replace(',', '.'))) ? NOT_A_NUMBER : null,
      changing: await check('GoalSeek_ChangingCell', values.changing),
    };
    setErrors(next);
    if (!next.cell && !next.value && !next.changing) close(values);
  };

  const field = (key: keyof GoalSeekRequest, label: MessageDescriptor, placeholder: string) => (
    <TextField
      label={<Trans {...label} />}
      placeholder={placeholder}
      value={values[key]}
      invalid={!!errors[key]}
      errorMessage={errorOf(errors[key])}
      onChange={event => {
        setErrors(current => ({...current, [key]: null}));
        setValues(current => ({...current, [key]: event.target.value}));
      }}
    />
  );

  return (
    <Dialog size="w-[440px]">
      <DialogHeader>
        <Trans message="Goal seek" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-12">
        {field('cell', message('Set cell'), 'D2')}
        {field('value', message('To value'), '100')}
        {field('changing', message('By changing cell'), 'B2')}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void submit()}>
          <Trans message="Start" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function GoalSeekStatusDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [update, setUpdate] = useState<{target: number; current: number; iteration: number; cell: string} | null>(null);
  const [found, setFound] = useState<boolean | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const offUpdate = engine.store.subscribe('asc_onGoalSeekUpdate', () => {
      const [target, current, iteration, cell] = engine.store.get('asc_onGoalSeekUpdate') ?? [];
      setUpdate(previous => ({target: Number(target), current: Number(current), iteration: Number(iteration), cell: previous?.cell ?? String(cell ?? '')}));
    });
    const offStop = engine.store.subscribe('asc_onGoalSeekStop', () => setFound(!!engine.store.get('asc_onGoalSeekStop')?.[0]));
    return () => {
      offUpdate();
      offStop();
    };
  }, [engine]);

  const finish = (keep: boolean) => {
    void engine.client.call('asc_CloseGoalClose', keep);
    close(keep);
  };

  const pause = () => {
    void engine.client.call(paused ? 'asc_ContinueGoalSeek' : 'asc_PauseGoalSeek');
    setPaused(!paused);
  };

  return (
    <Dialog size="w-[440px]">
      <DialogHeader hideDismissButton>
        <Trans message="Goal seek status" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-10 text-sm">
        <p className="text-main">
          {found === null ? (
            <Trans message="Seeking with cell :cell, iteration :iteration." values={{cell: update?.cell ?? '…', iteration: update?.iteration ?? 0}} />
          ) : found ? (
            <Trans message="Goal seeking with cell :cell found a solution." values={{cell: update?.cell ?? ''}} />
          ) : (
            <Trans message="Goal seeking with cell :cell may not have found a solution." values={{cell: update?.cell ?? ''}} />
          )}
        </p>
        <dl className="grid grid-cols-[140px_1fr] gap-y-4">
          <dt className="text-muted">
            <Trans message="Target value" />
          </dt>
          <dd className="tabular-nums">{update?.target ?? '–'}</dd>
          <dt className="text-muted">
            <Trans message="Current value" />
          </dt>
          <dd className="tabular-nums">{update?.current ?? '–'}</dd>
        </dl>
      </DialogBody>
      <DialogFooter
        startAction={
          <div className="flex gap-8">
            <Button variant="outline" size="sm" disabled={found !== null} onClick={pause}>
              {paused ? <Trans message="Continue" /> : <Trans message="Pause" />}
            </Button>
            <Button variant="outline" size="sm" disabled={found !== null || !paused} onClick={() => void engine.client.call('asc_StepGoalSeek')}>
              <Trans message="Step" />
            </Button>
          </div>
        }
      >
        <Button variant="outline" onClick={() => finish(false)}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={found === null} onClick={() => finish(true)}>
          <Trans message="Keep result" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

interface Constraint {
  index: number;
  cellRef: string;
  operator: number;
  constraint: string;
  isNotSupported: boolean;
}

export interface SolverParams {
  objective: string;
  optimizeTo: number;
  valueOf: string | number;
  changing: string;
  constraints: Constraint[];
  nonNegative: boolean;
  method: number;
  options: {precision: string | number; autoScaling: boolean; maxTime: string | number; iterations: string | number};
}

const OPERATORS: Record<number, string> = {1: '<=', 2: '=', 3: '>=', 4: 'int', 5: 'bin', 6: 'dif'};
const SIMPLEX_LP = 2;
const METHODS: Record<number, MessageDescriptor> = {1: message('GRG Nonlinear'), [SIMPLEX_LP]: message('Simplex LP'), 3: message('Evolutionary')};
const TO = {max: 1, min: 2, value: 3};

function ConstraintDialog({initial}: {initial?: Omit<Constraint, 'index' | 'isNotSupported'>}) {
  const {close} = useDialogContext();
  const check = useRangeCheck();
  const [values, setValues] = useState(initial ?? {cellRef: '', operator: 1, constraint: ''});
  const [errors, setErrors] = useState<{cellRef?: MessageDescriptor | null; constraint?: MessageDescriptor | null}>({});
  const special = values.operator >= 4;

  const submit = async (again: boolean) => {
    const next = {
      cellRef: await check('Solver_CellReference', values.cellRef),
      constraint: special ? null : await check('Solver_Constraint', values.constraint),
    };
    setErrors(next);
    if (next.cellRef || next.constraint) return;
    close({...values, again});
  };

  return (
    <Dialog size="w-[520px]">
      <DialogHeader>{initial ? <Trans message="Edit constraint" /> : <Trans message="Add constraint" />}</DialogHeader>
      <DialogBody className="grid grid-cols-[minmax(0,1fr)_96px_minmax(0,1fr)] items-start gap-10">
        <TextField label={<Trans message="Cell reference" />} placeholder="$B$2" value={values.cellRef} invalid={!!errors.cellRef} errorMessage={errorOf(errors.cellRef)} onChange={event => setValues({...values, cellRef: event.target.value})} />
        <Select
          label={<Trans message="Relation" />}
          selectedValue={values.operator}
          onSelectionChange={(next: PrimitiveValue) => {
            const operator = Number(next);
            setValues({...values, operator, constraint: operator === 4 ? 'integer' : operator === 5 ? 'binary' : operator === 6 ? 'AllDifferent' : values.constraint});
          }}
        >
          {Object.entries(OPERATORS).map(([value, label]) => (
            <Option key={value} value={Number(value)}>
              {label}
            </Option>
          ))}
        </Select>
        <TextField label={<Trans message="Constraint" />} disabled={special} value={values.constraint} invalid={!!errors.constraint} errorMessage={errorOf(errors.constraint)} onChange={event => setValues({...values, constraint: event.target.value})} />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        {!initial && (
          <Button variant="outline" onClick={() => void submit(true)}>
            <Trans message="Add another" />
          </Button>
        )}
        <Button variant="flat" color="primary" onClick={() => void submit(false)}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function SolverDialog({initial}: {initial: SolverParams}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const check = useRangeCheck();
  const [values, setValues] = useState(initial);
  const [selected, setSelected] = useState<number | null>(null);
  const [errors, setErrors] = useState<{objective?: MessageDescriptor | null; target?: MessageDescriptor | null; changing?: MessageDescriptor | null; constraints?: MessageDescriptor | null}>({});
  const originalMethod = initial.method;
  const set = <K extends keyof SolverParams>(key: K, value: SolverParams[K]) => setValues(current => ({...current, [key]: value}));

  const editConstraint = async (constraint?: Constraint) => {
    let again = true;
    let first = true;
    while (again) {
      const result = await openEngineDialog<{initial?: Omit<Constraint, 'index' | 'isNotSupported'>}, {cellRef: string; operator: number; constraint: string; again: boolean}>(engine, ConstraintDialog, {initial: first ? constraint : undefined});
      if (!result) return;
      const {again: more, ...value} = result;
      const index = constraint && first ? constraint.index : Math.max(0, ...values.constraints.map(item => item.index)) + 1;
      const list = await engine.client.host<Constraint[]>('cellSolverConstraint', constraint && first ? 'edit' : 'add', index, value);
      set('constraints', list);
      first = false;
      again = more;
      constraint = undefined;
    }
  };

  const removeConstraint = async (index: number) => {
    set('constraints', await engine.client.host<Constraint[]>('cellSolverConstraint', 'remove', index));
    setSelected(null);
  };

  const reset = async () => {
    const ok = await openEngineDialog(engine, ConfirmationDialog, {
      title: <Trans message="Reset everything?" />,
      body: <Trans message="Reset all solver options and cell selections?" />,
      confirm: <Trans message="Reset" />,
    });
    if (ok) setValues(await engine.client.host<SolverParams>('cellSolverReset'));
  };

  const solve = async () => {
    const valueOf = values.optimizeTo === TO.value ? (String(values.valueOf).trim() === '' ? REQUIRED : Number.isNaN(Number(values.valueOf)) ? NOT_A_NUMBER : null) : null;
    const next = {
      objective: await check('Solver_ObjectiveCell', values.objective),
      target: valueOf,
      changing: await check('Solver_VariableCell', values.changing),
      constraints: values.constraints.some(item => item.isNotSupported) ? message('Some constraints use int, bin or dif relations, which this method does not support. Delete or change them.') : null,
    };
    setErrors(next);
    if (next.objective || next.target || next.changing || next.constraints) return;
    if (originalMethod !== SIMPLEX_LP && values.method === SIMPLEX_LP) {
      const ok = await openEngineDialog(engine, ConfirmationDialog, {
        title: <Trans message="Change the solving method?" />,
        body: <Trans message="After solving, you cannot go back to the :method method." values={{method: <Trans {...METHODS[originalMethod]} />}} />,
        confirm: <Trans message="Solve" />,
      });
      if (!ok) return;
    }
    await engine.client.host('cellSolverStart', values);
    close(true);
  };

  const cancel = () => {
    void engine.client.host('cellSolverClose');
    close();
  };

  return (
    <Dialog size="w-[640px]">
      <DialogHeader>
        <Trans message="Solver" />
      </DialogHeader>
      <DialogBody className="flex h-[520px] flex-col gap-14 overflow-y-auto">
        <TextField
          label={<Trans message="Set objective" />}
          value={values.objective}
          invalid={!!errors.objective}
          errorMessage={errorOf(errors.objective)}
          onChange={event => set('objective', event.target.value)}
        />
        <div className="flex flex-wrap items-center gap-16">
          <RadioGroup label={<Trans message="To" />} orientation="horizontal" className="flex items-center gap-16">
            <Radio checked={values.optimizeTo === TO.max} onChange={() => set('optimizeTo', TO.max)}>
              <Trans message="Max" />
            </Radio>
            <Radio checked={values.optimizeTo === TO.min} onChange={() => set('optimizeTo', TO.min)}>
              <Trans message="Min" />
            </Radio>
            <Radio checked={values.optimizeTo === TO.value} onChange={() => set('optimizeTo', TO.value)}>
              <Trans message="Value of" />
            </Radio>
          </RadioGroup>
          <TextField
            size="sm"
            className="w-[120px]"
            aria-label={trans(message('Value of'))}
            disabled={values.optimizeTo !== TO.value}
            value={String(values.valueOf ?? '')}
            invalid={!!errors.target}
            errorMessage={errorOf(errors.target)}
            onChange={event => set('valueOf', event.target.value)}
          />
        </div>
        <TextField
          label={<Trans message="By changing variable cells" />}
          value={values.changing}
          invalid={!!errors.changing}
          errorMessage={errorOf(errors.changing)}
          onChange={event => set('changing', event.target.value)}
        />
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <span className="flex-auto text-sm font-medium">
              <Trans message="Subject to the constraints" />
            </span>
            <Tooltip label={<Trans message="Add constraint" />}>
              <IconButton size="xs" aria-label={trans(message('Add constraint'))} onClick={() => void editConstraint()}>
                <PlusIcon size="sm" />
              </IconButton>
            </Tooltip>
            <Tooltip label={<Trans message="Edit constraint" />}>
              <IconButton size="xs" aria-label={trans(message('Edit constraint'))} disabled={selected === null} onClick={() => void editConstraint(values.constraints.find(item => item.index === selected))}>
                <EditIcon size="sm" />
              </IconButton>
            </Tooltip>
            <Tooltip label={<Trans message="Delete constraint" />}>
              <IconButton size="xs" aria-label={trans(message('Delete constraint'))} disabled={selected === null} onClick={() => selected !== null && void removeConstraint(selected)}>
                <DeleteIcon size="sm" />
              </IconButton>
            </Tooltip>
          </div>
          <div className="docs-scrollbar flex min-h-[96px] flex-col overflow-y-auto rounded-xl border border-divider p-4">
            {values.constraints.length ? (
              values.constraints.map(item => (
                <button
                  key={item.index}
                  type="button"
                  className={clsx('rounded-lg px-8 py-6 text-left text-sm', item.index === selected ? 'bg-selected' : 'hover:bg-hover', item.isNotSupported && 'text-danger')}
                  onClick={() => setSelected(item.index)}
                  onDoubleClick={() => void editConstraint(item)}
                >
                  {`${item.cellRef} ${OPERATORS[item.operator] ?? ''} ${item.constraint}`}
                </button>
              ))
            ) : (
              <span className="px-8 py-6 text-sm text-muted">
                <Trans message="No constraints yet." />
              </span>
            )}
          </div>
          {errors.constraints && (
            <span className="text-xs text-danger">
              <Trans {...errors.constraints} />
            </span>
          )}
        </div>
        <Checkbox checked={values.nonNegative} onChange={event => set('nonNegative', event.target.checked)}>
          <Trans message="Make unconstrained variables non-negative" />
        </Checkbox>
        <div className="grid grid-cols-2 gap-10">
          <Select label={<Trans message="Solving method" />} selectedValue={values.method} onSelectionChange={(next: PrimitiveValue) => set('method', Number(next))}>
            {[SIMPLEX_LP, ...(originalMethod !== SIMPLEX_LP ? [originalMethod] : [])].map(method => (
              <Option key={method} value={method}>
                <Trans {...METHODS[method]} />
              </Option>
            ))}
          </Select>
          <TextField label={<Trans message="Constraint precision" />} value={String(values.options.precision ?? '')} onChange={event => set('options', {...values.options, precision: event.target.value})} />
          <TextField label={<Trans message="Maximum time (seconds)" />} value={String(values.options.maxTime ?? '')} onChange={event => set('options', {...values.options, maxTime: event.target.value.replace(/\D/g, '')})} />
          <TextField label={<Trans message="Iterations" />} value={String(values.options.iterations ?? '')} onChange={event => set('options', {...values.options, iterations: event.target.value.replace(/\D/g, '')})} />
        </div>
        <Checkbox checked={values.options.autoScaling} onChange={event => set('options', {...values.options, autoScaling: event.target.checked})}>
          <Trans message="Use automatic scaling" />
        </Checkbox>
      </DialogBody>
      <DialogFooter
        startAction={
          <Button variant="text" onClick={() => void reset()}>
            <Trans message="Reset all" />
          </Button>
        }
      >
        <Button variant="outline" onClick={cancel}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={values.method !== SIMPLEX_LP} onClick={() => void solve()}>
          <Trans message="Solve" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

const RESULTS: Record<number, MessageDescriptor> = {
  0: message('Solver found a solution. All constraints and optimality conditions are satisfied.'),
  1: message('Solver has converged to the current solution. All constraints are satisfied.'),
  2: message('Solver cannot improve the current solution. All constraints are satisfied.'),
  3: message('The maximum iteration limit was reached.'),
  4: message('The objective cell values do not converge.'),
  5: message('Solver could not find a feasible solution.'),
  6: message('Solver stopped at your request.'),
  7: message('The linearity conditions required by this method are not satisfied.'),
  9: message('An error value was found in the objective or a constraint cell.'),
  10: message('The maximum time limit was reached.'),
  11: message('There is not enough memory to solve the problem.'),
  12: message('There is an error in the model. Check that every cell and constraint is valid.'),
  13: message('Solver found an integer solution within tolerance. All constraints are satisfied.'),
  14: message('The maximum number of feasible solutions was reached.'),
  15: message('The maximum number of subproblems was reached.'),
};

export function SolverResultDialog({status}: {status: number}) {
  const {close} = useDialogContext();
  const [keep, setKeep] = useState(true);
  const [reopen, setReopen] = useState(false);
  return (
    <Dialog size="w-[480px]">
      <DialogHeader hideDismissButton>
        <Trans message="Solver results" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <p className="text-sm text-main">
          <Trans {...(RESULTS[status] ?? RESULTS[12])} />
        </p>
        <RadioGroup orientation="vertical" className="flex flex-col gap-8">
          <Radio checked={keep} onChange={() => setKeep(true)}>
            <Trans message="Keep the solver solution" />
          </Radio>
          <Radio checked={!keep} onChange={() => setKeep(false)}>
            <Trans message="Restore the original values" />
          </Radio>
        </RadioGroup>
        <Checkbox checked={reopen} onChange={event => setReopen(event.target.checked)}>
          <Trans message="Return to the solver parameters" />
        </Checkbox>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close({keep: false, reopen})}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => close({keep, reopen})}>
          <Trans message="OK" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export const SOLVER_TRIALS: Record<number, MessageDescriptor> = {
  3: message('The maximum iteration limit was reached. Continue anyway?'),
  10: message('The maximum time limit was reached. Continue anyway?'),
  14: message('The maximum number of feasible solutions was reached. Continue anyway?'),
  15: message('The maximum number of subproblems was reached. Continue anyway?'),
};
