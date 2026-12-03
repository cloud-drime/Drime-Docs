import {useMemo, useState} from 'react';
import {Dialog, DialogBody, DialogHeader, Option, type PrimitiveValue, Select, useDialogContext} from '../../../../ui';
import {message, Trans} from '../../../../i18n';
import {DialogActions, ErrorLine, LengthField, SectionTitle} from '../ui';
import {fromMM, toMM, useDocumentUnit} from '../units';
import {MARGIN_ERRORS, MIN_TEXT_HEIGHT_MM, MIN_TEXT_WIDTH_MM, rememberLastMargins, SectionProps} from '../page-setup';

function MarginsPreview({section}: {section: SectionProps}) {
  const {W, H, TopMargin, BottomMargin, LeftMargin, RightMargin, Gutter, GutterAtTop, GutterRTL, MirrorMargins} = section;
  const pages = MirrorMargins ? 2 : 1;
  const boxW = 168;
  const boxH = 132;
  const available = (boxW - 8 * pages) / pages;
  const scale = Math.min(available / W, (boxH - 8) / H);
  const pageW = W * scale;
  const pageH = H * scale;

  const gutterAt = (index: number) => {
    if (GutterAtTop && !MirrorMargins) return 'top';
    if (MirrorMargins) return index === 0 ? 'right' : 'left';
    return GutterRTL ? 'right' : 'left';
  };

  const renderPage = (index: number) => {
    const side = gutterAt(index);
    const gutter = Gutter * scale;
    const top = TopMargin * scale + (side === 'top' ? gutter : 0);
    const bottom = BottomMargin * scale;
    const inner = {left: LeftMargin * scale, right: RightMargin * scale};
    if (MirrorMargins && index === 0) {
      inner.left = RightMargin * scale;
      inner.right = LeftMargin * scale;
    }
    return (
      <div key={index} className="relative flex-shrink-0 border border-divider bg-paper" style={{width: pageW, height: pageH}}>
        {gutter > 0 && (
          <div
            className="absolute bg-selected"
            style={
              side === 'top'
                ? {left: 0, right: 0, top: 0, height: gutter}
                : side === 'left'
                  ? {left: 0, top: 0, bottom: 0, width: gutter}
                  : {right: 0, top: 0, bottom: 0, width: gutter}
            }
          />
        )}
        <div
          className="absolute overflow-hidden border border-dashed border-divider"
          style={{
            top,
            bottom,
            left: inner.left + (side === 'left' ? gutter : 0),
            right: inner.right + (side === 'right' ? gutter : 0),
          }}
        />
      </div>
    );
  };

  return (
    <div className="flex items-center justify-center gap-[6px] rounded-xl bg-alt" style={{width: boxW, height: boxH}}>
      {Array.from({length: pages}, (_, index) => renderPage(index))}
    </div>
  );
}

export function PageMarginsDialog({section}: {section: SectionProps}) {
  const {close} = useDialogContext();
  const unit = useDocumentUnit();
  const [top, setTop] = useState(fromMM(section.TopMargin, unit));
  const [bottom, setBottom] = useState(fromMM(section.BottomMargin, unit));
  const [left, setLeft] = useState(fromMM(section.LeftMargin, unit));
  const [right, setRight] = useState(fromMM(section.RightMargin, unit));
  const [gutter, setGutter] = useState(fromMM(section.Gutter, unit));
  const [gutterAtTop, setGutterAtTop] = useState(section.MirrorMargins ? false : !!section.GutterAtTop);
  const [orientation, setOrientation] = useState(section.Orientation);
  const [mirror, setMirror] = useState(!!section.MirrorMargins);
  const [size, setSize] = useState({w: section.W, h: section.H});
  const [error, setError] = useState<ReturnType<typeof message> | null>(null);

  const maxW = fromMM(size.w - MIN_TEXT_WIDTH_MM, unit);
  const maxH = fromMM(size.h - MIN_TEXT_HEIGHT_MM, unit);

  const preview: SectionProps = useMemo(
    () => ({
      W: size.w,
      H: size.h,
      Orientation: orientation,
      TopMargin: toMM(top, unit),
      BottomMargin: toMM(bottom, unit),
      LeftMargin: toMM(left, unit),
      RightMargin: toMM(right, unit),
      Gutter: toMM(gutter, unit),
      GutterAtTop: gutterAtTop,
      GutterRTL: section.GutterRTL,
      MirrorMargins: mirror,
    }),
    [size, orientation, top, bottom, left, right, gutter, gutterAtTop, mirror, unit, section.GutterRTL],
  );

  const changeOrientation = (value: number) => {
    if (value === orientation) return;
    const landscape = value === 1;
    const nextTop = landscape ? left : right;
    const nextBottom = landscape ? right : left;
    const nextLeft = landscape ? bottom : top;
    const nextRight = landscape ? top : bottom;
    setSize({w: size.h, h: size.w});
    setOrientation(value);
    setTop(nextTop);
    setBottom(nextBottom);
    setLeft(nextLeft);
    setRight(nextRight);
    setError(null);
  };

  const changeMirror = (value: boolean) => {
    setMirror(value);
    if (value) setGutterAtTop(false);
    setError(null);
  };

  const confirm = () => {
    if (left + right + (gutterAtTop ? 0 : gutter) > maxW) {
      setError(MARGIN_ERRORS.width);
      return;
    }
    if (Math.abs(top + bottom + (gutterAtTop ? gutter : 0)) > maxH) {
      setError(MARGIN_ERRORS.height);
      return;
    }
    const values = {
      TopMargin: toMM(top, unit),
      BottomMargin: toMM(bottom, unit),
      LeftMargin: toMM(left, unit),
      RightMargin: toMM(right, unit),
    };
    rememberLastMargins([values.TopMargin, values.LeftMargin, values.BottomMargin, values.RightMargin]);
    close({
      __c: 'Asc.CDocumentSectionProps',
      __new: true,
      ...values,
      Orientation: orientation,
      Gutter: toMM(gutter, unit),
      GutterAtTop: gutterAtTop,
      MirrorMargins: mirror,
      H: size.h,
      W: size.w,
    });
  };

  const limit = (setter: (value: number) => void) => (value: number) => {
    setter(value);
    setError(null);
  };

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans message="Page margins" />
      </DialogHeader>
      <DialogBody>
        <div className="flex gap-20 max-md:flex-col">
          <div className="flex min-w-0 flex-auto flex-col gap-14">
            <div className="flex flex-col gap-8">
              <SectionTitle>
                <Trans message="Margins" />
              </SectionTitle>
              <div className="grid grid-cols-2 gap-8">
                <LengthField label={<Trans message="Top" />} value={top} min={fromMM(-558.7, unit)} max={maxH} onChange={limit(setTop)} />
                <LengthField label={<Trans message="Bottom" />} value={bottom} min={fromMM(-558.7, unit)} max={maxH} onChange={limit(setBottom)} />
                <LengthField label={mirror ? <Trans message="Inside" /> : <Trans message="Left" />} value={left} min={0} max={maxW} onChange={limit(setLeft)} />
                <LengthField label={mirror ? <Trans message="Outside" /> : <Trans message="Right" />} value={right} min={0} max={maxW} onChange={limit(setRight)} />
              </div>
            </div>
            <div className="flex flex-col gap-8">
              <SectionTitle>
                <Trans message="Gutter" />
              </SectionTitle>
              <div className="grid grid-cols-2 gap-8">
                <LengthField label={<Trans message="Size" />} value={gutter} min={0} max={fromMM(558.8, unit)} onChange={limit(setGutter)} />
                <Select
                  label={<Trans message="Position" />}
                  disabled={mirror}
                  selectedValue={gutterAtTop ? 1 : 0}
                  onSelectionChange={(value: PrimitiveValue) => {
                    setGutterAtTop(Number(value) === 1);
                    setError(null);
                  }}
                >
                  <Option value={0}>
                    <Trans message="Left" />
                  </Option>
                  <Option value={1}>
                    <Trans message="Top" />
                  </Option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-8">
              <Select
                label={<Trans message="Orientation" />}
                selectedValue={orientation}
                onSelectionChange={(value: PrimitiveValue) => changeOrientation(Number(value))}
              >
                <Option value={0}>
                  <Trans message="Portrait" />
                </Option>
                <Option value={1}>
                  <Trans message="Landscape" />
                </Option>
              </Select>
              <Select
                label={<Trans message="Multiple pages" />}
                selectedValue={mirror ? 1 : 0}
                onSelectionChange={(value: PrimitiveValue) => changeMirror(Number(value) === 1)}
              >
                <Option value={0}>
                  <Trans message="Normal" />
                </Option>
                <Option value={1}>
                  <Trans message="Mirror margins" />
                </Option>
              </Select>
            </div>
          </div>
          <div className="flex flex-shrink-0 flex-col gap-8">
            <SectionTitle>
              <Trans message="Preview" />
            </SectionTitle>
            <MarginsPreview section={preview} />
          </div>
        </div>
        {error && (
          <div className="pt-10">
            <ErrorLine>
              <Trans {...error} />
            </ErrorLine>
          </div>
        )}
      </DialogBody>
      <DialogActions onConfirm={confirm} />
    </Dialog>
  );
}
