import { compare, hash } from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { sign } from 'jsonwebtoken';
import { CreateUserDto } from './dto/create-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ArchiveUserOption } from './types/archive-user-option.type';
import { UserResponseInterface } from './types/user-response';
import { UserEntity } from './user.entity';
import { UserRole } from './user-rolle.enum';

const PASSWORD_RESET_LIFETIME_MS = 30 * 60 * 1000;
const BCRYPT_COST = 10;

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async createUser(createUserDto: CreateUserDto): Promise<UserEntity> {
    const existingUser = await this.userRepository.findOne({
      where: [
        { email: createUserDto.email },
        { username: createUserDto.username },
      ],
    });

    if (existingUser) {
      throw new HttpException(
        'Email or username are taken',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const { username, email, password } = createUserDto;
    const newUser = this.userRepository.create({
      username,
      email,
      password: await hash(password, BCRYPT_COST),
      role: UserRole.USER,
    });
    return this.userRepository.save(newUser);
  }

  async updatetUser(
    userId: number,
    updateUserDto: UpdateUserDto,
    sessionVersion: number,
  ): Promise<UserEntity> {
    return this.userRepository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(UserEntity);
      const user = await repository.findOne({
        where: { id: userId },
        select: ['id', 'username', 'email', 'image', 'role', 'sessionVersion'],
        lock: { mode: 'pessimistic_write' },
      });

      if (!user) throw new NotFoundException('User not found');
      if (user.sessionVersion !== sessionVersion) {
        throw new UnauthorizedException('Not authorized');
      }

      const { username, email, image, password } = updateUserDto;
      if (username) user.username = username;
      if (email) user.email = email;
      if (image !== undefined) user.image = image;
      if (password) {
        user.password = await hash(password, BCRYPT_COST);
        user.passwordResetTokenHash = null;
        user.passwordResetExpiresAt = null;
      }
      return repository.save(user);
    });
  }

  async issuePasswordReset(
    userId: number,
  ): Promise<{ token: string; expiresAt: Date }> {
    return this.userRepository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(UserEntity);
      const user = await repository.findOne({
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('User not found');
      if (user.role !== UserRole.USER) {
        throw new ForbiddenException('Only participant accounts can be reset');
      }

      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + PASSWORD_RESET_LIFETIME_MS);
      user.passwordResetTokenHash = this.hashResetToken(token);
      user.passwordResetExpiresAt = expiresAt;
      await repository.save(user);
      return { token, expiresAt };
    });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Password exceeds 72 UTF-8 bytes');
    }

    await this.userRepository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(UserEntity);
      const user = await repository.findOne({
        where: { passwordResetTokenHash: this.hashResetToken(token) },
        select: ['id', 'role', 'passwordResetExpiresAt', 'sessionVersion'],
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !user ||
        user.role !== UserRole.USER ||
        !user.passwordResetExpiresAt ||
        user.passwordResetExpiresAt.getTime() <= Date.now()
      ) {
        throw new BadRequestException('Invalid or expired password reset link');
      }

      await repository.update(user.id, {
        password: await hash(password, BCRYPT_COST),
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        sessionVersion: user.sessionVersion + 1,
      });
    });
  }

  private hashResetToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async login(loginUserDto: LoginUserDto): Promise<UserEntity> {
    const existingUser = await this.userRepository.findOne({
      where: { email: loginUserDto.email },
      select: [
        'id',
        'email',
        'image',
        'password',
        'role',
        'username',
        'sessionVersion',
      ],
    });

    if (!existingUser) {
      throw new HttpException(
        'Credentials are not valid',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
    const isPasswordCorrect = await compare(
      loginUserDto.password,
      existingUser.password,
    );

    if (!isPasswordCorrect) {
      throw new HttpException(
        'Credentials are not valid',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const userResponse: Partial<UserEntity> = { ...existingUser };
    delete userResponse.password;

    return userResponse as UserEntity;
  }

  findById(id: number): Promise<UserEntity | null> {
    return this.userRepository.findOne({
      where: { id },
      select: ['id', 'username', 'email', 'image', 'role', 'sessionVersion'],
    });
  }

  findArchiveOptions(participantsOnly = false): Promise<ArchiveUserOption[]> {
    return this.userRepository.find({
      ...(participantsOnly ? { where: { role: UserRole.USER } } : {}),
      select: ['id', 'username', 'image'],
      order: { username: 'ASC' },
    });
  }

  generateJwt(user: UserEntity): string {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not defined in environment variables');
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    return sign(
      {
        id: user.id,
        username: user.username,
        email: user.email,
        sessionVersion: user.sessionVersion ?? 0,
      },
      process.env.JWT_SECRET,
    ) as string;
  }

  buildUserResponse(user: UserEntity): UserResponseInterface {
    return {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        image: user.image,
        token: this.generateJwt(user),
      },
    };
  }
}
