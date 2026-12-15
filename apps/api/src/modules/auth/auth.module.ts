import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { WecomService } from './wecom.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, WecomService],
  exports: [AuthService],
})
export class AuthModule {}
