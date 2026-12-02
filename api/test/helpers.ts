import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';
import type { AddressInfo } from 'node:net';
import type { Connection } from 'mongoose';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { UsersService } from '../src/users/users.service';
import { Role } from '../src/users/user.schema';

export const PASSWORD = 'Password12345';

function databaseName(uri: string) {
  const match = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/.exec(uri);
  return match ? match[1] : '';
}

export function requireTestMongoUri() {
  dotenv.config({ quiet: true });
  const uri = process.env.MONGODB_URI_TEST;
  if (!uri) {
    throw new Error('Задайте MONGODB_URI_TEST: отдельная тестовая база MongoDB');
  }
  const name = databaseName(uri);
  if (!/test/i.test(name)) {
    throw new Error('Имя тестовой базы должно содержать "test"');
  }
  if (process.env.MONGODB_URI && databaseName(process.env.MONGODB_URI) === name) {
    throw new Error('MONGODB_URI_TEST указывает на рабочую базу');
  }
  return uri;
}

export interface TestApp {
  app: INestApplication;
  baseUrl: string;
  port: number;
}

export async function createTestApp(env: Record<string, string> = {}): Promise<TestApp> {
  process.env.MONGODB_URI = requireTestMongoUri();
  process.env.JWT_SECRET = 'integration-test-secret-not-for-production-use';
  process.env.WEB_ORIGIN = 'http://localhost:3001';
  process.env.REPORT_SERVICE_KEY = 'test-internal-key';
  Object.assign(process.env, env);
  const app = await NestFactory.create(AppModule, { logger: ['error'] });
  configureApp(app, 'http://localhost:3001');
  await app.listen(0, '127.0.0.1');
  const port = (app.getHttpServer().address() as AddressInfo).port;
  return { app, port, baseUrl: `http://127.0.0.1:${port}` };
}

export async function resetDatabase(app: INestApplication) {
  const connection = app.get<Connection>(getConnectionToken());
  for (const model of Object.values(connection.models)) {
    await model.init();
    await model.deleteMany({});
  }
}

export async function createUser(
  app: INestApplication,
  displayName: string,
  email: string,
  role: string,
) {
  const users = app.get(UsersService);
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const user = await users.create({
    displayName,
    email,
    passwordHash,
    role: role as Role,
  });
  return { id: user.id as string, email };
}

export interface CallResult<T = any> {
  status: number;
  body: T;
  text: string;
  headers: Headers;
}

export function client(baseUrl: string) {
  return async function call<T = any>(
    method: string,
    path: string,
    options: { token?: string; body?: unknown } = {},
  ): Promise<CallResult<T>> {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = Buffer.from(await response.arrayBuffer()).toString('utf8');
    let body: any = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    return { status: response.status, body, text, headers: response.headers };
  };
}
