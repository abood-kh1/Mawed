import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateHallDto, EditHallDto, HallQuery } from './dto';
import { HallRepository } from './halls.repository';

function cents(value: string) {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

@Injectable()
export class HallsService {
  constructor(@Inject(HallRepository) private readonly halls: HallRepository) {}
  async list(filters: HallQuery, ownerId?: string) {
    const { page, limit, minPrice, maxPrice } = filters;
    if (minPrice && maxPrice && cents(minPrice) > cents(maxPrice))
      throw new BadRequestException('Minimum price exceeds maximum');
    const [items, total] = await this.halls.list(filters, ownerId);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }
  async detail(id: string) {
    const hall = await this.halls.active(id);
    if (!hall) throw new NotFoundException('Hall not found');
    return hall;
  }
  create(ownerId: string, input: CreateHallDto) {
    return this.halls.create(ownerId, input);
  }
  edit(ownerId: string, id: string, changes: EditHallDto) {
    if (Object.values(changes).every((v) => v === undefined))
      throw new BadRequestException('Submit at least one field');
    return this.halls.edit(ownerId, id, changes);
  }
}
