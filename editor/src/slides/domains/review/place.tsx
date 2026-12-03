import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import type {CommentObject} from '../../../comments/store';

const KINDS: Record<CommentObject['kind'], MessageDescriptor> = {
  shape: message('Shape'),
  image: message('Image'),
  chart: message('Chart'),
  table: message('Table'),
  group: message('Group'),
  other: message('Object'),
};

export function useObjectLabel() {
  const {trans} = useTrans();
  return (object: CommentObject) => object.text || trans(KINDS[object.kind]);
}

export function SlideNumber({slide}: {slide: number}) {
  return <Trans message="Slide :number" values={{number: slide + 1}} />;
}

export function SlidePlace({slide, object}: {slide: number | null | undefined; object?: CommentObject | null}) {
  const label = useObjectLabel();
  if (slide == null) {
    return (
      <p className="mb-8 text-xs text-muted">
        <Trans message="Whole presentation" />
      </p>
    );
  }
  return (
    <p className="mb-8 flex min-w-0 items-center gap-6 text-xs text-muted" data-slides-comment-place={slide}>
      <span className="flex-shrink-0 font-medium text-main">
        <SlideNumber slide={slide} />
      </span>
      {object && (
        <>
          <span aria-hidden>·</span>
          <span className="truncate">{label(object)}</span>
        </>
      )}
    </p>
  );
}
