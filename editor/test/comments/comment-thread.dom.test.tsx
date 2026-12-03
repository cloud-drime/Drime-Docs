import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {DocComment} from '../../src/comments/store';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const host = vi.fn();

vi.mock('../../src/comments/store', async importOriginal => ({
  ...(await importOriginal<typeof import('../../src/comments/store')>()),
  useReviewHost: () => host,
  useDocPeople: () => [],
  useAvatarOf: () => () => undefined,
  useUserName: () => '',
}));

const {CommentThread} = await import('../../src/comments/comment-thread');
const {useOutsidePress} = await import('../../src/comments/overlay-parts');

let root: Root | null = null;
let container: HTMLElement;

beforeEach(() => {
  host.mockReset();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container.remove();
  document.body.innerHTML = '';
});

function comment(overrides: Partial<DocComment> = {}): DocComment {
  return {
    id: 'c1',
    guid: 'g1',
    userId: 'other',
    userName: 'Reviewer',
    time: null,
    quote: null,
    text: 'Imported comment',
    solved: false,
    unattached: false,
    replies: [],
    position: 0,
    lockUserId: null,
    editable: false,
    removable: false,
    ...overrides,
  };
}

const render = (value: DocComment, canUse = true) => act(() => root!.render(<CommentThread comment={value} canUse={canUse} />));
const resolveButton = () => container.querySelector<HTMLButtonElement>('[data-docs-comment-resolve]');
const menuButtons = () => container.querySelectorAll<HTMLButtonElement>('[data-docs-comment-menu]');
const menuItems = () => Array.from(document.querySelectorAll('[role="menuitem"]')).map(item => item.textContent);

describe('CommentThread actions', () => {
  it("shows resolve without hover on someone else's comment and offers no menu", () => {
    render(comment());
    expect(resolveButton()?.getAttribute('aria-label')).toBe('Resolve');
    expect(menuButtons()).toHaveLength(0);
    act(() => resolveButton()!.click());
    expect(host).toHaveBeenCalledWith('reviewCommentResolve', {id: 'c1'});
  });

  it('labels a resolved comment Reopen', () => {
    render(comment({solved: true}));
    expect(resolveButton()?.getAttribute('aria-label')).toBe('Reopen');
  });

  it('offers edit and delete to the author', () => {
    render(comment({editable: true, removable: true}));
    act(() => menuButtons()[0].click());
    expect(menuItems()).toEqual(['Edit', 'Delete']);
    act(() => document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[1].click());
    expect(host).toHaveBeenCalledWith('reviewCommentRemove', {id: 'c1'});
  });

  it('offers only delete when the file owner may remove the comment', () => {
    render(comment({removable: true}));
    act(() => menuButtons()[0].click());
    expect(menuItems()).toEqual(['Delete']);
  });

  it('gives a reply its own menu', () => {
    const reply = {index: 0, userId: 'me', userName: 'Me', time: null, text: 'Mine', editable: true, removable: true};
    render(comment({replies: [reply]}));
    expect(menuButtons()).toHaveLength(1);
    act(() => menuButtons()[0].click());
    act(() => document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[1].click());
    expect(host).toHaveBeenCalledWith('reviewReplyRemove', {id: 'c1', index: 0});
  });

  it('shows no actions to someone who cannot comment', () => {
    render(comment({editable: true, removable: true}), false);
    expect(resolveButton()).toBeNull();
    expect(menuButtons()).toHaveLength(0);
  });
});

describe('useOutsidePress', () => {
  function Card({onPress}: {onPress: () => void}) {
    useOutsidePress(true, '[data-card]', onPress);
    return <div data-card />;
  }

  it('keeps a floating card open while its actions menu is used', () => {
    const onPress = vi.fn();
    act(() => root!.render(<Card onPress={onPress} />));
    const menu = document.createElement('div');
    menu.className = 'docs-menu-panel';
    menu.innerHTML = '<button role="menuitem">Edit</button>';
    document.body.append(menu);
    const press = (target: Element) => target.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}));
    press(menu.querySelector('button')!);
    press(container.querySelector('[data-card]')!);
    expect(onPress).not.toHaveBeenCalled();
    press(document.body);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
