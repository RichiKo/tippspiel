import { IsDefined, IsNotEmpty, IsString, MinLength } from 'class-validator';
import { MaxPasswordBytes } from './max-bytes.validator';
import { MatchesField } from './matches-field.validator';

export class RedeemPasswordResetLinkDto {
  @IsString()
  @IsNotEmpty()
  token!: string;

  @IsDefined()
  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  @MaxPasswordBytes()
  newPassword!: string;

  @IsDefined()
  @IsNotEmpty()
  @IsString()
  @MatchesField('newPassword')
  newPasswordRepeat!: string;
}
