import { getMetadataArgsStorage } from 'typeorm';
import { UserEntity } from './user.entity';
import { UserService } from './user.service';

describe('UserService', () => {
  const userRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((data: object) => ({ ...data })),
    save: jest.fn((entity: object) => Promise.resolve(entity)),
  };

  let service: UserService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new UserService(userRepository as never);
  });

  it('returns only safe user data for archive options', async () => {
    userRepository.find.mockResolvedValue([
      { id: 1, username: 'Anna', image: 'anna.png' },
    ]);

    const result = await service.findArchiveOptions();

    expect(userRepository.find).toHaveBeenCalledWith({
      select: ['id', 'username', 'image'],
      order: { username: 'ASC' },
    });
    expect(result).toEqual([{ id: 1, username: 'Anna', image: 'anna.png' }]);
  });

  describe('role from the request body is ignored (admin-role-lockdown)', () => {
    // The controller's ValidationPipe neither whitelists nor transforms, so the
    // raw request body reaches the service, including fields the DTO lacks.
    it('createUser never takes over a role sent at registration', async () => {
      userRepository.findOne.mockResolvedValue(null);
      const body = {
        username: 'mallory',
        email: 'mallory@example.test',
        password: 'secret-123',
        role: 'admin',
      };

      await service.createUser(body as never);

      const created = userRepository.create.mock.calls[0][0] as Record<
        string,
        unknown
      >;
      expect(created).not.toHaveProperty('role');
      expect(created).toEqual({
        username: 'mallory',
        email: 'mallory@example.test',
        password: 'secret-123',
      });
    });

    it('updatetUser never changes the role of the current user', async () => {
      userRepository.findOne.mockResolvedValue({
        id: 7,
        username: 'mallory',
        email: 'mallory@example.test',
        role: 'user',
        image: '',
        password: '$2b$10$hash',
      });

      const saved = await service.updatetUser(7, {
        username: 'mallory2',
        role: 'super_admin',
      } as never);

      expect(saved.role).toBe('user');
      expect(saved.username).toBe('mallory2');
    });
  });

  describe('reset columns on UserEntity (AC-06, AC-11)', () => {
    const expected: Record<string, { type: string; length?: number }> = {
      resetFirstRequestedAt: { type: 'timestamptz' },
      resetLastRequestedAt: { type: 'timestamptz' },
      resetTokenHash: { type: 'varchar', length: 64 },
      resetTokenExpiresAt: { type: 'timestamptz' },
    };

    it.each(Object.keys(expected))(
      'maps %s as nullable select:false column',
      (name) => {
        const col = getMetadataArgsStorage().columns.find(
          (c) => c.target === UserEntity && c.propertyName === name,
        );

        expect(col).toBeDefined();
        expect(col?.options.select).toBe(false);
        expect(col?.options.nullable).toBe(true);
        expect(col?.options.type).toBe(expected[name].type);
        expect(col?.options.length).toBe(expected[name].length);
      },
    );

    it('declares the unique index IDX_users_reset_token_hash like the migration (F-11)', () => {
      const idx = getMetadataArgsStorage().indices.find(
        (i) =>
          i.target === UserEntity && i.name === 'IDX_users_reset_token_hash',
      );

      expect(idx).toBeDefined();
      expect(idx?.unique).toBe(true);
      expect(idx?.columns).toEqual(['resetTokenHash']);
    });
  });
});
