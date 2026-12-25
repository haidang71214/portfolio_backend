import { BadRequestException } from '@nestjs/common';

export interface PageBlock {
  id: string;
  type: string;
  variant: string;
  props: Record<string, unknown>;
  hidden?: boolean;
  // Where the block sits in free mode, on a canvas 1200 units wide
  pos?: BlockPosition;
}

export interface BlockPosition {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

export interface PageDoc {
  version: 1;
  // guided: blocks stack in order. free: blocks sit at their own position
  mode: 'guided' | 'free';
  theme: Record<string, unknown>;
  blocks: PageBlock[];
  // Snapshot of the personal components in use, filled in when publishing
  components?: Record<string, unknown>;
}

const MAX_BLOCKS = 80;
const NAME = /^[a-zA-Z0-9_-]{1,64}$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const URL_KEY = /(url|href|link|image|src)s?$/i;
const UNSAFE_URL = /^(javascript|vbscript|data):/i;
const MAX_DEPTH = 12;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Rejects script URLs in link fields. Other text may say "JavaScript: ..." */
export function assertSafeContent(value: unknown, key = '', depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new BadRequestException('Nội dung có quá nhiều lớp lồng nhau');
  }
  if (typeof value === 'string') {
    // Browsers skip spaces and control characters in a link's scheme
    const compact = value.slice(0, 200).replace(/[^!-~]/g, '');
    if (URL_KEY.test(key) && UNSAFE_URL.test(compact)) {
      throw new BadRequestException('Đường dẫn không hợp lệ');
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => assertSafeContent(item, key, depth + 1));
  } else if (isObject(value)) {
    Object.entries(value).forEach(([name, item]) =>
      assertSafeContent(item, name, depth + 1),
    );
  }
}

/** Checks a page sent by the browser and keeps only the known fields */
export function parsePageDoc(input: unknown): PageDoc {
  if (!isObject(input) || !Array.isArray(input.blocks)) {
    throw new BadRequestException('Trang portfolio không đúng định dạng');
  }
  if (input.blocks.length > MAX_BLOCKS) {
    throw new BadRequestException(`Một trang có tối đa ${MAX_BLOCKS} khối`);
  }

  const ids = new Set<string>();
  const blocks = input.blocks.map((block: unknown): PageBlock => {
    if (
      !isObject(block) ||
      typeof block.id !== 'string' ||
      typeof block.type !== 'string' ||
      typeof block.variant !== 'string' ||
      !NAME.test(block.id) ||
      !NAME.test(block.type) ||
      // Names every object has, such as constructor, are never a block
      block.type in Object.prototype ||
      !NAME.test(block.variant) ||
      (block.props !== undefined && !isObject(block.props))
    ) {
      throw new BadRequestException('Có khối không đúng định dạng');
    }
    if (ids.has(block.id)) {
      throw new BadRequestException('Có hai khối trùng mã');
    }
    ids.add(block.id);
    const props = block.props ?? {};
    assertSafeContent(props);
    return {
      id: block.id,
      type: block.type,
      variant: block.variant,
      props,
      ...(block.hidden === true && { hidden: true }),
      ...(block.pos !== undefined && { pos: parsePosition(block.pos) }),
    };
  });

  const mode = input.mode === 'free' ? 'free' : 'guided';
  if (mode === 'free' && blocks.some((block) => !block.pos)) {
    throw new BadRequestException('Có khối chưa có vị trí trên trang');
  }
  return { version: 1, mode, theme: parseTheme(input.theme), blocks };
}

function parsePosition(input: unknown): BlockPosition {
  const limits = {
    x: [-600, 1200],
    y: [0, 60000],
    w: [80, 1800],
    h: [0, 20000],
    z: [0, 999],
  } as const;
  const position = {} as BlockPosition;
  for (const key of Object.keys(limits) as (keyof BlockPosition)[]) {
    const value = isObject(input) ? input[key] : undefined;
    const [min, max] = limits[key];
    if (typeof value !== 'number' || !(value >= min && value <= max)) {
      throw new BadRequestException('Vị trí của khối không hợp lệ');
    }
    position[key] = Math.round(value);
  }
  return position;
}

function parseTheme(input: unknown): Record<string, unknown> {
  if (input === undefined) return {};
  if (!isObject(input)) {
    throw new BadRequestException('Màu và font không đúng định dạng');
  }
  const theme: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!NAME.test(key)) continue;
    // Theme values become CSS, so only colours and plain names are allowed
    if (typeof value === 'string' && (COLOR.test(value) || NAME.test(value))) {
      theme[key] = value;
    } else {
      throw new BadRequestException(`Giá trị "${key}" không hợp lệ`);
    }
  }
  return theme;
}

const SCENE = /^scene:([\w-]{1,60})$/;

/** Components the page shows: whole blocks, and scenes used as pictures */
export function customComponentIds(doc: PageDoc): string[] {
  const ids = new Set<string>();
  const findScenes = (value: unknown): void => {
    if (typeof value === 'string') {
      const id = SCENE.exec(value)?.[1];
      if (id) ids.add(id);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(findScenes);
    }
  };
  for (const { type, props } of doc.blocks) {
    if (type === 'custom' && typeof props.componentId === 'string') {
      ids.add(props.componentId);
    }
    findScenes(props);
  }
  return [...ids];
}

const RESERVED_SLUGS = new Set(['admin', 'api', 'login', 'new', 'edit', 'me']);

export function parseSlug(input: unknown): string {
  const slug = typeof input === 'string' ? input.trim().toLowerCase() : '';
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug)) {
    throw new BadRequestException(
      'Tên link dài 3 đến 40 ký tự, chỉ gồm chữ thường không dấu, số và dấu gạch ngang',
    );
  }
  if (RESERVED_SLUGS.has(slug)) {
    throw new BadRequestException('Tên link này không dùng được');
  }
  return slug;
}

export function slugFrom(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 30)
    .replace(/^-+|-+$/g, '');
  return slug.length >= 3 && !RESERVED_SLUGS.has(slug)
    ? slug
    : `portfolio-${slug}`.replace(/-+$/, '');
}
