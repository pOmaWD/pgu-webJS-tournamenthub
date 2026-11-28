import { BadRequestException, INestApplication, ValidationPipe } from '@nestjs/common';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { SocketIoAdapter } from './events/socket-io.adapter';

export function configureApp(app: INestApplication, origin: string) {
  app.setGlobalPrefix('api/v1', { exclude: ['graphql'] });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Проверьте поля формы',
          fields: Object.fromEntries(
            errors.map((e) => [e.property, Object.values(e.constraints ?? {})[0]]),
          ),
        }),
    }),
  );
  app.enableCors({ origin });
  app.useWebSocketAdapter(new SocketIoAdapter(app, origin));
  app.enableShutdownHooks();
}
