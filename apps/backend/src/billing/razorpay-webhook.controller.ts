import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { BillingService } from './billing.service';

@Controller('api/webhooks/razorpay')
export class RazorpayWebhookController {
  constructor(private readonly billingService: BillingService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string,
    @Headers('x-razorpay-event-id') eventId: string,
  ) {
    if (!req.rawBody) {
      throw new BadRequestException('Missing raw request body');
    }

    const isValid = this.billingService.verifyRazorpaySignature(
      req.rawBody,
      signature,
    );

    if (!isValid) {
      throw new UnauthorizedException('Invalid Razorpay webhook signature');
    }

    return this.billingService.handleRazorpayWebhook(eventId, req.body);
  }
}
