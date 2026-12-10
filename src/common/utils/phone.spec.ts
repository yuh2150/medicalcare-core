import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from '../../modules/auth/dto/register.dto';
import { normalizePhone, phoneAliases } from './phone';

describe('H09 registration contract', () => {
  it.each(['0912345678', '84912345678', '+84912345678'])(
    'canonicalizes %s',
    async (phone) => {
      const dto = plainToInstance(RegisterDto, {
        name: 'Test',
        email: 'test@example.com',
        phone,
        password: 'StrongPassword123',
      });
      expect(dto.phone).toBe('+84912345678');
      expect(await validate(dto)).toEqual([]);
    },
  );
  it('retains aliases for pre-existing phone values without rewriting data', () => {
    expect(phoneAliases('0912345678')).toContain('0912345678');
    expect(normalizePhone('+14155552671')).toBe('+14155552671');
  });
  it('rejects malformed phones and short passwords', async () => {
    const dto = plainToInstance(RegisterDto, {
      name: 'Test',
      email: 'test@example.com',
      phone: '123',
      password: 'Short1',
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['phone', 'password']),
    );
  });
  it.each(['a'.repeat(12), 'Aa1' + 'ế'.repeat(24), 'Aa1' + 'a'.repeat(70)])(
    'rejects weak or bcrypt-truncated passwords',
    async (password) => {
      const dto = plainToInstance(RegisterDto, {
        name: 'Test',
        email: 'test@example.com',
        phone: '0901234567',
        password,
      });
      expect(
        (await validate(dto)).some((error) => error.property === 'password'),
      ).toBe(true);
    },
  );
});
