import { IsEmail, MaxLength, MinLength, IsOptional } from 'class-validator';

export class UpdateUserDto {
  @IsOptional()
  @MaxLength(30)
  readonly username?: string;

  @IsOptional()
  @IsEmail()
  readonly email?: string;

  @IsOptional()
  @MinLength(6)
  readonly password?: string;

  @IsOptional()
  readonly image?: string;
}
