import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class SendMessageDto {
  @ApiProperty({ example: 'Здравствуйте! Уточните, пожалуйста, график на выходные.' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;
}
