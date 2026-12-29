/** The part of react-test-renderer (it comes with jest-expo, without types) that the component tests use. */
declare module 'react-test-renderer' {
  import type { ComponentType, ReactElement } from 'react';

  export interface ReactTestInstance {
    parent: ReactTestInstance | null;
    children: (ReactTestInstance | string)[];
    type: unknown;
    props: any;
    findAll(match: (node: ReactTestInstance) => boolean): ReactTestInstance[];
    findAllByType(type: ComponentType<any>): ReactTestInstance[];
  }
  export interface ReactTestRenderer {
    root: ReactTestInstance;
    update(element: ReactElement): void;
    unmount(): void;
  }
  export function create(element: ReactElement): ReactTestRenderer;
  export function act(work: () => Promise<unknown>): Promise<void>;
  export function act(work: () => void): void;
}
