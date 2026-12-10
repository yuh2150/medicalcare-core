import { ApiProperty } from '@nestjs/swagger';

export class CustomerMeResponseDto {
  @ApiProperty({ example: 'customerId' })
  customerId: string;

  @ApiProperty({ example: 'Nguyễn Văn A' })
  name: string;

  @ApiProperty({ example: '0901234567' })
  phone: string;

  @ApiProperty({ example: 'a@example.com' })
  email: string;
}
