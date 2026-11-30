import { getRequiredEnv } from '../src/utils/test-data';

export const testData = {
  projectName: process.env.TEST_PROJECT ?? 'posttestbed',
  username: getRequiredEnv('TEST_USERNAME'),
  password: getRequiredEnv('TEST_PASSWORD'),
  invalidUsername: 'qa.invalid.user',
  invalidPassword: 'qa-invalid-password',
} as const;
