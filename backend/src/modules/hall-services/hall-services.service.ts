import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateHallServiceDto, EditHallServiceDto } from './dto';
import { HallServiceRepository } from './hall-services.repository';

@Injectable()
export class HallServicesService {
  constructor(@Inject(HallServiceRepository) private readonly services: HallServiceRepository) {}

  async listPublic(hallId: string) {
    const hall = await this.services.findHall(hallId);
    if (!hall?.isActive) throw new NotFoundException('Hall not found');
    return this.services.list(hallId, true);
  }
  async listMine(ownerId: string, hallId: string) {
    const hall = await this.services.findHall(hallId);
    if (!hall) throw new NotFoundException('Hall not found');
    if (hall.ownerId !== ownerId)
      throw new ForbiddenException('You can only manage services of your own halls');
    const { id, name, isActive } = hall;
    return { hall: { id, name, isActive }, items: await this.services.list(hallId, false) };
  }
  create(ownerId: string, hallId: string, input: CreateHallServiceDto) {
    return this.services.create(ownerId, hallId, input);
  }
  edit(ownerId: string, id: string, changes: EditHallServiceDto) {
    if (Object.values(changes).every((v) => v === undefined))
      throw new BadRequestException('Submit at least one field');
    return this.services.edit(ownerId, id, changes);
  }
}
