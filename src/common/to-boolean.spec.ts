import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { CreateTechStackDto } from '../technology/dto/createTechStack';

describe('is_active of a technology', () => {
  const read = (body: object) =>
    plainToInstance(CreateTechStackDto, body).is_active;

  it('stays unset when it was not sent, so the new technology is visible', () => {
    expect(read({ name: 'Blender' })).toBeUndefined();
  });

  it('reads both JSON and form values', () => {
    expect(read({ name: 'Blender', is_active: 'true' })).toBe(true);
    expect(read({ name: 'Blender', is_active: true })).toBe(true);
    expect(read({ name: 'Blender', is_active: 'false' })).toBe(false);
  });
});
