import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  PipeTransform,
  Post,
  UseGuards,
  UsePipes,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';
import { AdminGuard } from '../../guards/admin.guard';
import { AuthGuard } from '../../guards/auth.guard';
import { User } from '../decoratos/user.decorator';
import { CreatePasswordResetRequestDto } from './dto/create-password-reset-request.dto';
import { RedeemPasswordResetLinkDto } from './dto/redeem-password-reset-link.dto';
import { VerifyPasswordResetLinkDto } from './dto/verify-password-reset-link.dto';
import { PasswordResetException } from './password-reset.errors';
import {
  PasswordResetLink,
  PasswordResetRedeemed,
  PasswordResetRequest,
  PasswordResetService,
} from './password-reset.service';

const REASONS: Record<string, string> = {
  isEmail: 'email_invalid',
  isNotEmpty: 'required',
  isDefined: 'required',
  whitelistValidation: 'not_allowed',
  minLength: 'password_too_short',
  maxPasswordBytes: 'password_too_long',
  matchesField: 'password_mismatch',
};

function collectFields(
  errors: ValidationError[],
  prefix = '',
): Array<{ field: string; reason: string }> {
  return errors.flatMap((error) => {
    const field = prefix ? `${prefix}.${error.property}` : error.property;
    const keys = Object.keys(error.constraints ?? {});
    // A missing value or a wrong type makes every other rule meaningless:
    // report only that one reason for the field (required before invalid).
    const exclusive =
      keys.find((key) => REASONS[key] === 'required') ??
      keys.find((key) => key === 'isString');
    const own = (exclusive ? [exclusive] : keys).map((key) => ({
      field,
      reason: REASONS[key] ?? 'invalid',
    }));
    return [...own, ...collectFields(error.children ?? [], field)];
  });
}

class UserIdPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    const id = typeof value === 'string' ? Number(value) : value;
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) {
      throw PasswordResetException.validationFailed([
        { field: 'userId', reason: 'invalid' },
      ]);
    }
    return id;
  }
}

@Controller('password-reset')
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors: ValidationError[]) =>
      PasswordResetException.validationFailed(collectFields(errors)),
  }),
)
export class PasswordResetController {
  constructor(private readonly service: PasswordResetService) {}

  @Get('contact')
  getContact(): { adminContact: string | null } {
    return this.service.getContact();
  }

  @Post('requests')
  @HttpCode(204)
  async requestReset(
    @Body() dto: CreatePasswordResetRequestDto,
  ): Promise<void> {
    await this.service.requestReset(dto.email);
  }

  @Get('requests')
  @UseGuards(AuthGuard, AdminGuard)
  listRequests(): Promise<PasswordResetRequest[]> {
    return this.service.listOpen();
  }

  @Post('requests/:userId/link')
  @HttpCode(201)
  @UseGuards(AuthGuard, AdminGuard)
  createLink(
    @Param('userId', new UserIdPipe()) userId: number,
    @User('id') adminId: number,
  ): Promise<PasswordResetLink> {
    return this.service.createLink(userId, adminId);
  }

  @Delete('requests/:userId')
  @HttpCode(204)
  @UseGuards(AuthGuard, AdminGuard)
  async discard(
    @Param('userId', new UserIdPipe()) userId: number,
    @User('id') adminId: number,
  ): Promise<void> {
    await this.service.discard(userId, adminId);
  }

  @Post('link/verify')
  @HttpCode(204)
  async verify(@Body() dto: VerifyPasswordResetLinkDto): Promise<void> {
    await this.service.verify(dto.token);
  }

  @Post('link/redeem')
  @HttpCode(200)
  redeem(
    @Body() dto: RedeemPasswordResetLinkDto,
  ): Promise<PasswordResetRedeemed> {
    return this.service.redeem(
      dto.token,
      dto.newPassword,
      dto.newPasswordRepeat,
    );
  }
}
