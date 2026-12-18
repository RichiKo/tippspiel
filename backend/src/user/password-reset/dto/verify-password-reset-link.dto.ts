import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyPasswordResetLinkDto {
  @IsString()
  @IsNotEmpty()
  token!: string;
}
