import { BadGatewayException, Body, CanActivate, Controller, ExecutionContext, Injectable, Post, ServiceUnavailableException, UseGuards, ValidationPipe } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { JwtGuard } from './auth';

class AssistantMessageDto {
  @IsIn(['user', 'assistant']) role!: 'user' | 'assistant';
  @IsString() @MaxLength(4000) content!: string;
}

class AssistantReplyDto {
  @IsString() @MinLength(1) @MaxLength(4000) message!: string;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => AssistantMessageDto)
  history?: AssistantMessageDto[];
}

@Injectable()
export class AssistantAccessGuard implements CanActivate {
  constructor(private readonly jwt: JwtGuard) {}
  canActivate(context: ExecutionContext) {
    return this.jwt.canActivate(context);
  }
}

@Controller('ai')
@UseGuards(AssistantAccessGuard)
export class AiController {
  @Post('reply')
  async reply(@Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, expectedType: AssistantReplyDto })) body: AssistantReplyDto) {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) throw new ServiceUnavailableException('OpenAI is not configured on the server.');

    let response: Response;
    try {
      response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL?.trim() || 'gpt-6.2-sol',
          instructions: 'You are SupportAI, a concise assistant for customer support agents. Help draft replies, summarize conversations, and suggest next steps. Use only information supplied in the conversation. Never claim to have accessed customer records or performed actions. Do not ask for passwords, API keys, or other credentials. If the request lacks important facts, say what is missing instead of inventing details.',
          input: [...(body.history ?? []).slice(-12), { role: 'user', content: body.message.trim() }],
          max_output_tokens: 500,
        }),
      });
    } catch {
      throw new BadGatewayException('Could not reach the OpenAI API. Please try again.');
    }

    if (!response.ok) throw new BadGatewayException('OpenAI could not generate a reply. Check the server API key and model configuration.');
    const result = await response.json() as { output?: { content?: { type?: string; text?: string }[] }[] };
    const reply = (result.output ?? []).flatMap(item => item.content ?? []).filter(part => part.type === 'output_text').map(part => part.text ?? '').join('').trim();
    if (!reply) throw new BadGatewayException('OpenAI returned an empty reply. Please try again.');
    return { reply };
  }
}
