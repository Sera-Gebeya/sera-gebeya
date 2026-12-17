import { resetDatabase } from '../src/db/reset';
import { TEST_DATABASE_URL } from './helpers';

export default async function setup() {
  await resetDatabase(TEST_DATABASE_URL);
}
