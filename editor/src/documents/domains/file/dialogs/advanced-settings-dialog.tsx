import {ReactNode, useEffect, useState} from 'react';
import {message, Trans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, PillTabs, type PrimitiveValue, Select, toast, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {openEngineDialog, TabPanes} from '../../../../shell/engine-dialog';
import {applyPreferences, DocsPreferences, loadPreferences, savePreferences} from '../preferences';
import {fileSession} from '../../../../shell/file/engine-io';
import {useStorageName} from '../../../../shell/file/brand';
import {AutoCorrectDialog} from './autocorrect-dialog';
import {ChoiceList} from './shared';
import {SectionTitle} from '../../../../shell/file/details-dialog';

type Tab = 'editing' | 'collaboration' | 'proofing' | 'display';

export function AdvancedSettingsDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const storage = useStorageName();
  const [tab, setTab] = useState<Tab>('editing');
  const [values, setValues] = useState<DocsPreferences>(() => loadPreferences());
  const [canForcesave, setCanForcesave] = useState(false);
  const [isEdit, setIsEdit] = useState(true);

  useEffect(() => {
    void fileSession(engine).then(session => {
      setCanForcesave(session.canForcesave);
      setIsEdit(session.mode !== 'view' && session.permissions.edit !== false);
    });
  }, [engine]);

  const set = <K extends keyof DocsPreferences>(key: K, value: DocsPreferences[K]) => setValues(current => ({...current, [key]: value}));

  const onCoEditMode = (fast: boolean) => {
    setValues(current => ({...current, coEditFast: fast, autosave: fast ? true : current.autosave, showChanges: fast ? 'none' : 'last'}));
  };

  const apply = async () => {
    savePreferences(values);
    await applyPreferences(engine, values);
    toast(message('Settings applied'));
    close();
  };

  const check = (key: keyof DocsPreferences, label: ReactNode, disabled?: boolean) => (
    <Checkbox checked={values[key] as boolean} disabled={disabled} onChange={event => set(key, event.target.checked as never)}>
      {label}
    </Checkbox>
  );

  return (
    <Dialog size="w-[640px]">
      <DialogHeader>
        <Trans message="Advanced settings" />
      </DialogHeader>
      <DialogBody>
        <PillTabs
          size="sm"
          value={tab}
          onChange={next => setTab(next as Tab)}
          items={[
            {key: 'editing', label: <Trans message="Editing and saving" />},
            {key: 'collaboration', label: <Trans message="Collaboration" />},
            {key: 'proofing', label: <Trans message="Proofing" />},
            {key: 'display', label: <Trans message="Display" />},
          ]}
        />
        <TabPanes
          className="mt-16 text-sm"
          active={tab}
          panes={[
            {
              key: 'editing',
              content: (
                <div className="flex flex-col gap-10">
                  {check('autosave', <Trans message="Save changes automatically" />, !isEdit || values.coEditFast)}
                  {values.coEditFast && (
                    <p className="-mt-6 ml-30 text-xs text-muted">
                      <Trans message="Always on while the fast co-editing mode is selected." />
                    </p>
                  )}
                  {canForcesave && check('forcesave', <Trans message="Write the file to :storage each time you save" values={{storage}} />, !isEdit)}
                  {check('pasteButton', <Trans message="Show the paste options button after pasting" />, !isEdit)}
                  {check('smartSelection', <Trans message="Select the paragraph mark with the paragraph" />, !isEdit)}
                  {check('compatibleSave', <Trans message="Keep DOCX files compatible with older applications" />)}
                </div>
              ),
            },
            {
              key: 'collaboration',
              content: (
                <div className="flex flex-col gap-10">
                  <SectionTitle>
                    <Trans message="Co-editing mode" />
                  </SectionTitle>
                  <ChoiceList
                    disabled={!isEdit}
                    value={values.coEditFast ? 'fast' : 'strict'}
                    onChange={next => onCoEditMode(next === 'fast')}
                    options={[
                      {value: 'fast', label: message('Fast'), description: message('Everyone sees changes as they are typed.')},
                      {value: 'strict', label: message('Strict'), description: message('Changes reach other people when you save.')},
                    ]}
                  />
                  <SectionTitle>
                    <Trans message="Show other people's changes" />
                  </SectionTitle>
                  <ChoiceList
                    disabled={!isEdit}
                    value={values.showChanges}
                    onChange={next => set('showChanges', next as DocsPreferences['showChanges'])}
                    options={[
                      {value: 'none', label: message('None')},
                      {value: 'all', label: message('All')},
                      ...(values.coEditFast ? [] : [{value: 'last' as const, label: message('Last changes')}]),
                    ]}
                  />
                  <SectionTitle>
                    <Trans message="Tracked changes appear as" />
                  </SectionTitle>
                  <ChoiceList
                    value={values.reviewHover ? 'hover' : 'balloons'}
                    onChange={next => set('reviewHover', next === 'hover')}
                    options={[
                      {value: 'balloons', label: message('Balloons beside the document')},
                      {value: 'hover', label: message('Tooltips on hover')},
                    ]}
                  />
                  <SectionTitle>
                    <Trans message="Comments" />
                  </SectionTitle>
                  {check('showComments', <Trans message="Show comments in the document" />)}
                  {check('showResolvedComments', <Trans message="Show resolved comments" />, !values.showComments)}
                </div>
              ),
            },
            {
              key: 'proofing',
              content: (
                <div className="flex flex-col gap-10">
                  {check('spellcheck', <Trans message="Check spelling" />, !isEdit)}
                  {check('ignoreUppercase', <Trans message="Ignore words in uppercase" />, !isEdit || !values.spellcheck)}
                  {check('ignoreNumbers', <Trans message="Ignore words with numbers" />, !isEdit || !values.spellcheck)}
                  <div>
                    <Button variant="outline" onClick={() => void openEngineDialog(engine, AutoCorrectDialog, {})}>
                      <Trans message="Autocorrect options" />
                    </Button>
                  </div>
                  <SectionTitle>
                    <Trans message="Numbers in the document" />
                  </SectionTitle>
                  <Select selectedValue={values.numeral} onSelectionChange={(next: PrimitiveValue) => set('numeral', next as DocsPreferences['numeral'])}>
                    <Option value="arabic">
                      <Trans message="Arabic numerals (0123456789)" />
                    </Option>
                    <Option value="hindi">
                      <Trans message="Hindi numerals" />
                    </Option>
                    <Option value="context">
                      <Trans message="According to the context" />
                    </Option>
                  </Select>
                </div>
              ),
            },
            {
              key: 'display',
              content: (
                <div className="flex flex-col gap-10">
                  <Select label={<Trans message="Units" />} selectedValue={values.unit} onSelectionChange={(next: PrimitiveValue) => set('unit', next as DocsPreferences['unit'])}>
                    <Option value="cm">
                      <Trans message="Centimeters" />
                    </Option>
                    <Option value="pt">
                      <Trans message="Points" />
                    </Option>
                    <Option value="in">
                      <Trans message="Inches" />
                    </Option>
                  </Select>
                  <Select label={<Trans message="Default zoom" />} selectedValue={values.zoom} onSelectionChange={(next: PrimitiveValue) => set('zoom', Number(next))}>
                    <Option value={-3}>
                      <Trans message="Last used" />
                    </Option>
                    <Option value={-1}>
                      <Trans message="Fit to page" />
                    </Option>
                    <Option value={-2}>
                      <Trans message="Fit to width" />
                    </Option>
                    {[50, 60, 70, 80, 90, 100, 110, 120, 150, 175, 200, 300, 400, 500].map(level => (
                      <Option key={level} value={level}>
                        {`${level}%`}
                      </Option>
                    ))}
                  </Select>
                  <Select label={<Trans message="Font hinting" />} selectedValue={values.fontRender} onSelectionChange={(next: PrimitiveValue) => set('fontRender', next as DocsPreferences['fontRender'])}>
                    <Option value="windows">
                      <Trans message="As Windows" />
                    </Option>
                    <Option value="mac">
                      <Trans message="As macOS" />
                    </Option>
                    <Option value="native">
                      <Trans message="Native" />
                    </Option>
                  </Select>
                  {check('fontCache', <Trans message="Keep rendered text in memory for faster scrolling" />)}
                  {check('alignGuides', <Trans message="Show alignment guides when moving objects" />, !isEdit)}
                  {check('documentDark', <Trans message="Show the page in dark mode" />)}
                  {check('screenReader', <Trans message="Screen reader support" />)}
                </div>
              ),
            },
          ]}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => void apply()}>
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
