import {
  customComponentIds,
  parsePageDoc,
  parseSlug,
  slugFrom,
} from './page-doc';

const block = (extra = {}) => ({
  id: 'b1',
  type: 'hero',
  variant: 'split',
  props: { title: 'Chào bạn' },
  ...extra,
});

describe('parsePageDoc', () => {
  it('keeps the known fields and drops the rest', () => {
    const doc = parsePageDoc({
      theme: { accent: '#ff5500', font: 'lora' },
      blocks: [block({ evil: true })],
      components: { stolen: {} },
    });
    expect(doc).toEqual({
      version: 1,
      mode: 'guided',
      theme: { accent: '#ff5500', font: 'lora' },
      blocks: [block()],
    });
  });

  it('keeps the place of every block in free mode', () => {
    const pos = { x: 10.4, y: 0, w: 600, h: 300, z: 2 };
    const doc = parsePageDoc({ mode: 'free', blocks: [block({ pos })] });
    expect(doc.mode).toBe('free');
    expect(doc.blocks[0].pos).toEqual({ ...pos, x: 10 });
  });

  it('refuses a block named after something every object has', () => {
    for (const type of ['constructor', 'toString', '__proto__']) {
      const blocks = [{ id: 'a', type, variant: 'x', props: {} }];
      expect(() => parsePageDoc({ blocks })).toThrow('khối');
    }
  });

  it('allows text that only looks like a script link', () => {
    const props = { title: 'JavaScript: 5 năm' };
    expect(
      parsePageDoc({ blocks: [block({ props })] }).blocks[0].props,
    ).toEqual(props);
  });

  it.each([
    [
      'a script link',
      { blocks: [block({ props: { url: ' Java\tScript:x' } })] },
    ],
    [
      'a nested link',
      { blocks: [block({ props: { a: [{ image: 'data:x' }] } })] },
    ],
    ['css in the theme', { theme: { bg: 'red;}' }, blocks: [] }],
    ['repeated ids', { blocks: [block(), block()] }],
    ['a free block without a place', { mode: 'free', blocks: [block()] }],
    [
      'a place far outside the page',
      { blocks: [block({ pos: { x: 1e9, y: 0, w: 600, h: 1, z: 1 } })] },
    ],
    ['no blocks', { theme: {} }],
    ['too many blocks', { blocks: Array(81).fill(block()) }],
  ])('rejects %s', (_name, input) => {
    expect(() => parsePageDoc(input)).toThrow();
  });
});

describe('customComponentIds', () => {
  it('finds blocks and scenes used as pictures, also inside lists', () => {
    const doc = parsePageDoc({
      blocks: [
        block({ props: { image: 'scene:s1', title: 'scene: not an id' } }),
        block({ id: 'b2', type: 'custom', props: { componentId: 'c1' } }),
        block({ id: 'b3', props: { items: [{ image: 'scene:s2' }] } }),
        block({ id: 'b4', props: { image: 'scene:s1' } }),
      ],
    });
    expect(customComponentIds(doc)).toEqual(['s1', 'c1', 's2']);
  });
});

describe('slugs', () => {
  it('turns a Vietnamese name into a link name', () => {
    expect(slugFrom('Phan Nguyễn Đăng')).toBe('phan-nguyen-dang');
    expect(slugFrom('An')).toBe('portfolio-an');
  });

  it('only accepts letters, digits and dashes', () => {
    expect(parseSlug(' Hai-Dang ')).toBe('hai-dang');
    for (const bad of ['ab', '-abc', 'a b c', 'admin', '../x', 42]) {
      expect(() => parseSlug(bad)).toThrow();
    }
  });
});
