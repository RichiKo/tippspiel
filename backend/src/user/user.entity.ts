import { hash } from 'bcrypt';
import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { UserRole } from './user-rolle.enum';
import { MembershipEntity } from '../membership/membership.entity';

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  username: string;

  @Column()
  email: string;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.USER,
  })
  role: UserRole;

  @Column({ default: '' })
  image: string;

  @Column({ select: false })
  password: string;

  @Column({ type: 'timestamptz', nullable: true, select: false })
  resetFirstRequestedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true, select: false })
  resetLastRequestedAt: Date | null;

  @Index('IDX_users_reset_token_hash', { unique: true })
  @Column({ type: 'varchar', length: 64, nullable: true, select: false })
  resetTokenHash: string | null;

  @Column({ type: 'timestamptz', nullable: true, select: false })
  resetTokenExpiresAt: Date | null;

  @OneToMany(() => MembershipEntity, (membership) => membership.user)
  memberships: MembershipEntity[];

  @BeforeInsert()
  @BeforeUpdate()
  async hashPassword() {
    // Only hash if password is provided and not already hashed
    if (this.password && !this.password.startsWith('$2b$')) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
      this.password = await hash(this.password, 10);
    }
  }
}
