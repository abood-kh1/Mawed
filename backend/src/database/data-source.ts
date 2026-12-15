import 'dotenv/config';
import { DataSource } from 'typeorm';
import { databaseUrl } from '../config/environment';
import { postgresOptions } from './postgres';

export default new DataSource(
  postgresOptions(databaseUrl(process.env.POSTGRES_URL, 'POSTGRES_URL')),
);
