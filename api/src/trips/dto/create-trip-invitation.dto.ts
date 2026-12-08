import { IsDateString, IsInt, Matches, Max, Min } from 'class-validator';

export class CreateTripInvitationDto {
  @IsDateString({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  expiresAt!: string;

  @IsInt()
  @Min(1)
  @Max(100)
  maxUses!: number;
}
