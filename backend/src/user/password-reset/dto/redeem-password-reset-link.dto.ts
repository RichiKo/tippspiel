import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { MatchesField } from './matches-field.validator';

export class RedeemPasswordResetLinkDto {
  @IsString()
  @IsNotEmpty()
  token!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  newPassword!: string;

  @IsString()
  @MatchesField('newPassword')
  newPasswordRepeat!: string;
}
