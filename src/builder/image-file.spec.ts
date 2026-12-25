import { detectImage, prepareImage, sanitizeSvg } from './image-file';

describe('sanitizeSvg', () => {
  it('keeps the drawing', () => {
    const svg = sanitizeSvg(
      '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/></linearGradient></defs><path d="M0 0L10 10" fill="url(#g)"/><use href="#g"/></svg>',
    );
    expect(svg).toContain('viewBox="0 0 10 10"');
    expect(svg).toContain('<linearGradient id="g">');
    expect(svg).toContain('fill="url(#g)"');
    expect(svg).toContain('href="#g"');
  });

  it('keeps the colours of an Illustrator file', () => {
    const svg = sanitizeSvg(
      '<?xml version="1.0"?><!-- Generator --><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/svg11.dtd" [<!ENTITY ns_svg "http://www.w3.org/2000/svg">]><svg xmlns="&ns_svg;"><style type="text/css">.st0{fill:#FF0000;}</style><path class="st0" d="M0 0"/></svg>',
    );
    expect(svg).toContain('.st0{fill:#FF0000;}');
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toMatch(/^<svg/);
  });

  it.each([
    '<svg onload="alert(1)"><script>alert(1)</script><rect/></svg>',
    '<svg><foreignObject><iframe src="https://alert.x"/></foreignObject></svg>',
    '<svg><a href="javascript:alert(1)"><text>x</text></a></svg>',
    '<svg><use xlink:href="https://alert.x/a.svg#b"/></svg>',
    '<svg><image href="https://alert.x/track.png"/></svg>',
    '<svg><rect style="fill:url(https://alert.x)"/><style>@import "https://alert.x"</style></svg>',
    '<svg><animate attributeName="href" to="javascript:alert(1)"/></svg>',
    '<svg><set attributeName="onload" to="alert(1)"/></svg>',
    '<!DOCTYPE svg [<!ENTITY x "alert(1)">]><svg><RECT ONCLICK="alert(1)"/></svg>',
  ])('removes what could run or load: %s', (source) => {
    expect(sanitizeSvg(source)).not.toMatch(/alert/i);
  });

  it('refuses a file that is not a drawing', () => {
    expect(() => sanitizeSvg('<html><svg/></html>')).toThrow();
  });
});

describe('prepareImage', () => {
  const file = (buffer: Buffer, mimetype = 'image/png') =>
    ({ buffer, mimetype, size: buffer.length }) as Express.Multer.File;

  it('trusts the bytes, not the mime type', () => {
    expect(detectImage(Buffer.from('89504e470d0a1a0a00', 'hex'))).toBe('png');
    expect(() => prepareImage(file(Buffer.from('MZ program')))).toThrow();
    expect(() =>
      prepareImage(file(Buffer.from('<html><script>x</script></html>'))),
    ).toThrow();
  });

  it('cleans an SVG sent as a PNG', () => {
    const cleaned = prepareImage(
      file(Buffer.from('<svg onload="x()"><rect/></svg>')),
    );
    expect(cleaned.mimetype).toBe('image/svg+xml');
    expect(cleaned.buffer.toString()).not.toContain('onload');
  });
});
