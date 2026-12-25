import { BadRequestException } from '@nestjs/common';
import sanitizeHtml from 'sanitize-html';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// prettier-ignore
const SHAPES = [
  'svg', 'g', 'defs', 'style', 'symbol', 'use', 'title', 'desc',
  'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'textPath',
  'linearGradient', 'radialGradient', 'stop', 'pattern', 'clipPath', 'mask',
  'marker', 'filter',
  'feGaussianBlur', 'feOffset', 'feBlend', 'feColorMatrix', 'feComposite',
  'feFlood', 'feMerge', 'feMergeNode', 'feMorphology', 'feTurbulence',
  'feDisplacementMap', 'feDropShadow', 'feComponentTransfer',
  'feFuncR', 'feFuncG', 'feFuncB', 'feFuncA',
];

const isInternal = (value: string) => value.trim().startsWith('#');
// url(#gradient) is fine, url(https://...) would load something from outside
const loadsOutside = (value: string) =>
  /url\s*\(\s*['"]?\s*(?!#)[^)]/i.test(value) ||
  /@import|expression\s*\(|javascript:|\\/i.test(value);

/**
 * Keeps only drawing elements: no script, event handlers, foreignObject,
 * embedded pages or references to anything outside the file.
 */
export function sanitizeSvg(source: string): string {
  const drawing = source
    .replace(/^\uFEFF/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\]\s*)?>/i, '')
    .trim();
  if (!/^<svg[\s>]/.test(drawing)) {
    throw new BadRequestException('File SVG không đọc được');
  }

  const clean = sanitizeHtml(drawing, {
    parser: {
      xmlMode: true,
      lowerCaseTags: false,
      lowerCaseAttributeNames: false,
    },
    allowedTags: SHAPES,
    allowedAttributes: false,
    allowedSchemes: [],
    allowVulnerableTags: true,
    // Text inside these must go too, not only the tags around it
    nonTextTags: ['script', 'foreignObject', 'textarea', 'noscript'],
    transformTags: {
      '*': (tagName, attribs) => {
        const kept: Record<string, string> = {};
        for (const [name, value] of Object.entries(attribs)) {
          const lower = name.toLowerCase();
          if (lower.startsWith('on') || lower === 'src') continue;
          if (lower === 'href' || lower === 'xlink:href') {
            if (isInternal(value)) kept[name] = value;
          } else if (!loadsOutside(value) && !value.startsWith('&')) {
            kept[name] = value;
          }
        }
        return { tagName, attribs: kept };
      },
    },
  })
    .trim()
    // Illustrator keeps the colours in <style>, so plain rules stay
    .replace(/<style[^>]*>([\s\S]*?)<\/style>/g, (style, css: string) =>
      loadsOutside(css) || css.includes('<') ? '' : style,
    );

  return /\sxmlns=/.test(clean.slice(0, clean.indexOf('>')))
    ? clean
    : clean.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
}

type ImageKind = 'png' | 'jpg' | 'webp' | 'svg';

/** Looks at the bytes, because the name and mime type come from the browser */
export function detectImage(buffer: Buffer): ImageKind | null {
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    return 'png';
  }
  if (buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'jpg';
  if (
    buffer.subarray(0, 4).toString('latin1') === 'RIFF' &&
    buffer.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'webp';
  }
  const head = buffer.subarray(0, 4096).toString('utf8');
  return /^\uFEFF?\s*</.test(head) && /<svg[\s>]/.test(head) ? 'svg' : null;
}

/** Returns the file ready for upload, with SVG drawings cleaned */
export function prepareImage(file?: Express.Multer.File): Express.Multer.File {
  if (!file) throw new BadRequestException('Bạn chưa chọn file');
  const kind = detectImage(file.buffer);
  if (!kind) {
    throw new BadRequestException('Chỉ nhận file SVG, PNG, JPG hoặc WebP');
  }
  if (kind !== 'svg') return file;
  const buffer = Buffer.from(sanitizeSvg(file.buffer.toString('utf8')), 'utf8');
  return { ...file, buffer, size: buffer.length, mimetype: 'image/svg+xml' };
}
