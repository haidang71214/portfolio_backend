import { sanitizeSvg } from '../builder/image-file';

const wrap = (inside: string, attributes = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attributes}>${inside}<rect width="5" height="5"/></svg>`;

const ATTACKS: [string, string][] = [
  ['script', wrap('<script>alert(1)</script>')],
  ['handler on the root', wrap('', 'onload="alert(1)"')],
  ['handler on a shape', wrap('<rect onclick="alert(1)"/>')],
  ['script link', wrap('<a xlink:href="javascript:alert(1)"><g/></a>')],
  [
    'web page inside the drawing',
    wrap('<foreignObject><iframe src="javascript:alert(1)"/></foreignObject>'),
  ],
  ['picture from outside', wrap('<image href="https://evil.test/a.png"/>')],
  ['data link', wrap('<use href="data:image/svg+xml,alert"/>')],
  [
    'animated link',
    wrap('<animate attributeName="href" values="javascript:alert(1)"/>'),
  ],
  [
    'stylesheet from outside',
    wrap('<style>@import url(https://evil.test/x.css);</style>'),
  ],
  [
    'style loading from outside',
    wrap('<rect style="fill:url(https://evil.test/z)"/>'),
  ],
  [
    'file from the server',
    `<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]>${wrap('<text>&x;</text>')}`,
  ],
];

describe('drawings that try to attack the viewer', () => {
  it.each(ATTACKS)('removes: %s', (_, source) => {
    const clean = sanitizeSvg(source);
    expect(clean).not.toMatch(
      /script|\son\w+=|evil|foreignObject|iframe|data:|<a[\s>]|animate|ENTITY|file:/i,
    );
    expect(clean).toContain('<rect width="5" height="5">');
  });
});
