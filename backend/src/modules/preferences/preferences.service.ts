import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Preference, Notification } from '../../database/documents';
import { Booking } from '../../database/entities';
import type { SettingsDto } from './preferences.controller';

@Injectable()
export class PreferencesService {
  constructor(
    @InjectModel('Preference') private prefs: Model<Preference>,
    @InjectModel('Notification') private notices: Model<Notification>,
  ) {}
  get(userId: string, changes?: SettingsDto) {
    return this.prefs
      .findOneAndUpdate({ userId }, changes ? { $set: changes } : { $setOnInsert: { userId } }, {
        upsert: true,
        new: true,
        runValidators: true,
        timestamps: !!changes,
      })
      .select('theme language emailNotifications -_id')
      .lean()
      .exec();
  }
  async list(userId: string) {
    const items = await this.notices.find({ userId }).sort({ createdAt: -1, _id: -1 }).lean();
    return { items, unreadCount: items.filter((n) => !n.isRead).length };
  }
  async read(userId: string, id: string) {
    const item = await this.notices.findOneAndUpdate(
      { _id: id, userId },
      { isRead: true },
      { new: true },
    );
    if (!item) throw new NotFoundException();
    return item;
  }
  async readAll(userId: string) {
    const result = await this.notices.updateMany({ userId, isRead: false }, { isRead: true });
    return { updated: result.modifiedCount };
  }
  notify(rows: Booking[], hallName: string) {
    return this.notices.insertMany(
      rows.map((b) => ({
        userId: b.customerId,
        type: 'BOOKING_' + b.status,
        title: b.status === 'CONFIRMED' ? 'Booking confirmed' : 'Booking rejected',
        message: hallName + ' · ' + b.bookingDate,
        data: { bookingId: b.id },
      })),
      { ordered: false },
    );
  }
}
