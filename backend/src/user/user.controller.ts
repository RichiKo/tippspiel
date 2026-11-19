import { ResetPasswordDto } from './dto/reset-password.dto';
import { AuthGuard } from '@app/guards/auth.guard';
import { AdminGuard } from '@app/guards/admin.guard';
import { CreateUserDto } from '@app/user/dto/create-user.dto';
import { LoginUserDto } from '@app/user/dto/login-user.dto';
import { UpdateUserDto } from '@app/user/dto/update-user.dto';
import { User } from '@app/user/decoratos/user.decorator';
import { ArchiveUserOption } from '@app/user/types/archive-user-option.type';
import { UserEntity } from '@app/user/user.entity';
import { UserResponseInterface } from '@app/user/types/user-response';
import { UserService } from '@app/user/user.service';
import {
  Body,
  Controller,
  Get,
  Query,
  ParseIntPipe,
  Param,
  HttpStatus,
  HttpCode,
  Header,
  Post,
  Put,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

@Controller()
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post('users')
  @UsePipes(new ValidationPipe())
  async createUser(
    @Body('user') createUserDto: CreateUserDto,
  ): Promise<UserResponseInterface> {
    const savedUser = await this.userService.createUser(createUserDto);
    return this.userService.buildUserResponse(savedUser);
  }

  @Get('user')
  @UseGuards(AuthGuard)
  getCurrentUser(@User() user: UserEntity): UserResponseInterface {
    return this.userService.buildUserResponse(user);
  }

  @Post('users/login')
  @UsePipes(new ValidationPipe())
  async login(
    @Body('user') loginUserDto: LoginUserDto,
  ): Promise<UserResponseInterface> {
    const loggedUser = await this.userService.login(loginUserDto);
    return this.userService.buildUserResponse(loggedUser);
  }

  @Get('users/archive-options')
  @UseGuards(AuthGuard, AdminGuard)
  findArchiveOptions(
    @Query('participantsOnly') participantsOnly?: string,
  ): Promise<ArchiveUserOption[]> {
    return this.userService.findArchiveOptions(participantsOnly === 'true');
  }

  @Post('admin/users/:id/password-reset')
  @UseGuards(AuthGuard, AdminGuard)
  @Header('Cache-Control', 'no-store')
  issuePasswordReset(
    @Param('id', ParseIntPipe) userId: number,
  ): Promise<{ token: string; expiresAt: Date }> {
    return this.userService.issuePasswordReset(userId);
  }

  @Post('users/password-reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(new ValidationPipe())
  resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    return this.userService.resetPassword(dto.token, dto.password);
  }

  @Put('user')
  @UsePipes(new ValidationPipe({ skipMissingProperties: true }))
  @UseGuards(AuthGuard)
  async updateCurrentUser(
    @Body('user') userToUpdate: UpdateUserDto,
    @User() currentUser: UserEntity,
  ): Promise<UserResponseInterface> {
    const updatedUser = await this.userService.updatetUser(
      currentUser.id,
      userToUpdate,
      currentUser.sessionVersion,
    );
    return this.userService.buildUserResponse(updatedUser);
  }
}
