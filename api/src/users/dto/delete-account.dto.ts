import { IsString, MinLength, MaxLength } from 'class-validator';

export class DeleteAccountDto {
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  currentPassword: string;
}
