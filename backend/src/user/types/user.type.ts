import { UserEntity } from '@app/user/user.entity';

export type UserType = Pick<
  UserEntity,
  'id' | 'username' | 'email' | 'image' | 'role'
>;
