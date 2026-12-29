/** For tests only: what is written on a screen, and pressing the button with a given text. */
import type { ReactElement } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

/** Numbers have a non-breaking space between the thousands; here it is a plain one. */
const textOf = (n: ReactTestInstance | string): string => (typeof n === 'string' ? n.replace(/\u00a0/g, ' ') : n.children.map(textOf).join(''));

export class Rendered {
  tree!: ReactTestRenderer;

  static async of(element: ReactElement): Promise<Rendered> {
    const r = new Rendered();
    await act(async () => {
      r.tree = create(element);
    });
    return r;
  }

  /** Every line of text, top to bottom. */
  get texts(): string[] {
    return this.tree.root.findAll((n) => (n.type as unknown) === 'Text').map(textOf);
  }

  /** The element that writes the line `text`. */
  line(text: string): ReactTestInstance {
    const found = this.tree.root.findAll((n) => (n.type as unknown) === 'Text' && textOf(n) === text)[0];
    if (!found) throw new Error(`no "${text}" on the screen: ${this.texts.join(' | ')}`);
    return found;
  }

  /** The innermost pressable around the first text equal to `label`, or with that accessibility label. */
  private pressable(label: string): ReactTestInstance {
    const found = this.tree.root.findAll((n) => typeof n.type === 'string' && (n.props.accessibilityLabel === label || (n.type === 'Text' && textOf(n) === label)))[0];
    if (!found) throw new Error(`no "${label}" on the screen: ${this.texts.join(' | ')}`);
    let at: ReactTestInstance | null = found;
    while (at && typeof at.props.onPress !== 'function') at = at.parent;
    if (!at) throw new Error(`"${label}" can't be pressed`);
    return at;
  }

  async press(label: string) {
    const target = this.pressable(label);
    await act(async () => {
      await target.props.onPress();
    });
  }

  /** Into the last field: the one of an open sheet comes after those of the screen. */
  async type(text: string) {
    const field = this.tree.root.findAll((n) => typeof n.props.onChangeText === 'function').at(-1)!;
    await act(async () => field.props.onChangeText(text));
  }

  /** The switch after the line `label`. */
  async toggle(label: string, on: boolean) {
    const field = this.tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onValueChange === 'function')[0];
    if (!field) throw new Error(`no switch "${label}": ${this.texts.join(' | ')}`);
    await act(async () => field.props.onValueChange(on));
  }

  async close() {
    await act(async () => this.tree.unmount());
  }
}
