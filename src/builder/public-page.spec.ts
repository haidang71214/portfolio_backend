import type { PageDoc } from './page-doc';
import { publicData, publicDoc } from './public-page';

const block = (type: string, hidden?: boolean) => ({
  id: type,
  type,
  variant: 'a',
  props: {},
  hidden,
});
const page = (...blocks: object[]) =>
  ({ version: 1, theme: {}, blocks }) as unknown as PageDoc;
const data = {
  owner: { username: 'Linh', email: 'linh@example.com' },
  certificates: [{ id: '1', user_id: 'u', credential_id: 'c', name: 'B2' }],
};

describe('public page', () => {
  it('leaves hidden blocks out', () => {
    const { blocks } = publicDoc(page(block('hero'), block('faq', true)));
    expect(blocks.map((item) => item.type)).toEqual(['hero']);
  });

  it('sends the email only when a block shows it', () => {
    expect(publicData(data, page(block('hero'))).owner.email).toBe('');
    expect(publicData(data, page(block('contact'))).owner.email).toBe(
      'linh@example.com',
    );
  });

  it('drops internal ids and certificate codes', () => {
    expect(publicData(data, page())).toMatchObject({
      certificates: [{ id: '1', name: 'B2' }],
    });
    expect(JSON.stringify(publicData(data, page()))).not.toMatch(
      /user_id|credential_id/,
    );
  });
});
