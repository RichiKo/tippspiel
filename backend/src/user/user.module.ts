import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserController } from '@app/user/user.controller';
import { UserEntity } from '@app/user/user.entity';
import { UserService } from '@app/user/user.service';
import { clockProvider } from '@app/user/password-reset/clock.provider';
import { PasswordResetController } from '@app/user/password-reset/password-reset.controller';
import { PasswordResetService } from '@app/user/password-reset/password-reset.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  controllers: [UserController, PasswordResetController],
  providers: [UserService, PasswordResetService, clockProvider],
  exports: [UserService],
})
export class UserModule {}
