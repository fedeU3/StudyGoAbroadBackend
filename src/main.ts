import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { QueryFailedFilter } from './common/filters/query-failed.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS_ORIGIN: URL del frontend (varias separadas por coma). Sin la variable se
  // acepta cualquier origen, solo para desarrollo local: en la imagen Docker
  // (NODE_ENV=production) es obligatoria para no dejar la API abierta.
  const origenes = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((origen) => origen.trim())
    .filter(Boolean);
  if (origenes.length === 0 && process.env.NODE_ENV === 'production') {
    throw new Error('Falta la variable CORS_ORIGIN');
  }
  app.enableCors({ origin: origenes.length > 0 ? origenes : true });

  // Valida los DTOs, descarta y rechaza campos que no estan declarados
  // y convierte los query params a los tipos del DTO
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Traduce errores de PostgreSQL (UNIQUE, FK) a 409 / 404
  app.useGlobalFilters(new QueryFailedFilter());

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
