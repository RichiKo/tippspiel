import { UserRole } from './user-rolle.enum';
import { UserService } from './user.service';

describe('UserService', () => {
  const userRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((data: object) => data),
    save: jest.fn((data: object) => Promise.resolve(data)),
  };

  let service: UserService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new UserService(userRepository as never);
  });

  it('assigns the participant role even when registration supplies an admin role', async () => {
    userRepository.findOne.mockResolvedValue(null);
    const registration = {
      username: 'Anna',
      email: 'anna@example.com',
      password: 'password',
      role: UserRole.ADMIN,
    };

    await service.createUser(registration);

    expect(userRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'user' }),
    );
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
});
