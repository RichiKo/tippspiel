import { IsEmail, IsNotEmpty } from 'class-validator';

export class CreatePasswordResetRequestDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;
}
