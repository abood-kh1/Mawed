import { EntityManager } from 'typeorm';
import { Hall } from './entities';

export function lockHall(manager: EntityManager, id: string) {
  if (!manager.queryRunner?.isTransactionActive)
    throw new Error('Hall lock requires a transaction');
  return manager.findOneOrFail(Hall, { where: { id }, lock: { mode: 'pessimistic_write' } });
}
