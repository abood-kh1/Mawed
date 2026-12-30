import {
  Column,
  Entity,
  CreateDateColumn,
  UpdateDateColumn,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Check,
  Unique,
} from 'typeorm';
import { Exclude } from 'class-transformer';

abstract class RecordId {
  @PrimaryGeneratedColumn('uuid') id!: string;
}
abstract class Created extends RecordId {
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
}
abstract class Editable extends Created {
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}

@Entity('users')
@Check('ck_email', "email = lower(btrim(email)) AND email <> ''")
export class User extends Editable {
  @Exclude() @Column({ name: 'google_sub', type:'varchar', length:255, nullable:true, unique:true, select:false }) googleSub!: string | null;
  @Exclude() @Column({ name:'reset_hash', type:'varchar', length:64, nullable:true, select:false }) resetHash!: string | null;
  @Exclude() @Column({ name:'reset_until', type:'timestamptz', nullable:true, select:false }) resetUntil!: Date | null;
  @Column({ name: 'token_version', type: 'integer', default: 0 }) tokenVersion = 0;
  @Column({ name: 'full_name', length: 150 }) fullName!: string;
  @Column({
    length: 254,
    unique: true,
    transformer: { to: (s: string) => s.trim().toLowerCase(), from: (s: string) => s },
  })
  email!: string;
  @Exclude() @Column({ name: 'password_hash', length: 255, select: false }) passwordHash!: string;
  @Column({ type: 'varchar', length: 30, nullable: true }) phone!: string | null;
  @Column({ type: 'enum', enum: ['CUSTOMER', 'OWNER', 'ADMIN'], enumName: 'user_role' }) role!:
    'CUSTOMER' | 'OWNER' | 'ADMIN';
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  toJSON() {
    const { passwordHash, tokenVersion, googleSub, resetHash, resetUntil, ...safe } = this;
    return safe;
  }
}

@Entity('halls')
@Index(['ownerId'])
@Index(['city'])
@Check('ck_capacity', 'capacity > 0')
@Check('ck_daily_price', "daily_price > 0 AND daily_price <> 'NaN'")
@Check('ck_coordinates', 'latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180')
export class Hall extends Editable {
  @Column({ name: 'owner_id', type: 'uuid' }) ownerId!: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_id' })
  owner!: User;
  @Column({ length: 160 }) name!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ length: 100 }) city!: string;
  @Column({ length: 300 }) address!: string;
  @Column({ type: 'double precision', nullable: true }) latitude!: number | null;
  @Column({ type: 'double precision', nullable: true }) longitude!: number | null;
  @Column('integer') capacity!: number;
  @Column({ name: 'daily_price', type: 'numeric', precision: 14, scale: 2 }) dailyPrice!: string;
  @Column({ name: 'image_url', type: 'text', nullable: true }) imageUrl!: string | null;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
}

@Entity('hall_services')
@Index(['hallId'])
@Check('ck_service_price', "price >= 0 AND price <> 'NaN'")
export class HallService extends Editable {
  @Column({ name: 'hall_id', type: 'uuid' }) hallId!: string;
  @ManyToOne(() => Hall, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'hall_id' })
  hall!: Hall;
  @Column({ length: 160 }) name!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ name: 'price', type: 'numeric', precision: 14, scale: 2 }) price!: string;
  @Column({
    name: 'pricing_type',
    type: 'enum',
    enum: ['FIXED', 'PER_GUEST'],
    enumName: 'pricing_type',
  })
  pricingType!: 'FIXED' | 'PER_GUEST';
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
}

@Entity('bookings')
@Index(['customerId'])
@Index(['hallId', 'bookingDate'])
@Index('uq_confirmed_hall_booking', ['hallId', 'bookingDate'], {
  unique: true,
  where: "status = 'CONFIRMED'",
})
@Check('ck_guests', 'guest_count > 0')
@Check(
  'ck_total',
  "hall_price >= 0 AND services_total >= 0 AND total_price <> 'NaN' AND total_price = hall_price + services_total",
)
export class Booking extends Editable {
  @Column({ name: 'hall_id', type: 'uuid' }) hallId!: string;
  @ManyToOne(() => Hall, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'hall_id' })
  hall!: Hall;
  @Column({ name: 'customer_id', type: 'uuid' }) customerId!: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'customer_id' })
  customer!: User;
  @Column({ name: 'booking_date', type: 'date' }) bookingDate!: string;
  @Column({ name: 'guest_count', type: 'integer' }) guestCount!: number;
  @Column({ name: 'hall_price', type: 'numeric', precision: 14, scale: 2 }) hallPrice!: string;
  @Column({ name: 'services_total', type: 'numeric', precision: 14, scale: 2 })
  servicesTotal!: string;
  @Column({ name: 'total_price', type: 'numeric', precision: 14, scale: 2 }) totalPrice!: string;
  @Column({
    type: 'enum',
    enumName: 'booking_status',
    enum: ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED'],
    default: 'PENDING',
  })
  status!: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED';
  @Column({ type: 'text', nullable: true }) notes!: string | null;
}

@Entity('booking_services')
@Unique(['bookingId', 'hallServiceId'])
@Index(['hallServiceId'])
@Check('ck_quantity', "quantity > 0 AND (pricing_type <> 'FIXED' OR quantity = 1)")
@Check('ck_subtotal', "unit_price >= 0 AND subtotal <> 'NaN' AND subtotal = unit_price * quantity")
export class BookingService extends RecordId {
  @Column({ name: 'booking_id', type: 'uuid' }) bookingId!: string;
  @ManyToOne(() => Booking, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'booking_id' })
  booking!: Booking;
  @Column({ name: 'hall_service_id', type: 'uuid' }) hallServiceId!: string;
  @ManyToOne(() => HallService, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'hall_service_id' })
  hallService!: HallService;
  @Column({ name: 'service_name', length: 160 }) serviceName!: string;
  @Column({
    name: 'pricing_type',
    type: 'enum',
    enum: ['FIXED', 'PER_GUEST'],
    enumName: 'pricing_type',
  })
  pricingType!: 'FIXED' | 'PER_GUEST';
  @Column({ name: 'unit_price', type: 'numeric', precision: 14, scale: 2 }) unitPrice!: string;
  @Column('integer') quantity!: number;
  @Column({ name: 'subtotal', type: 'numeric', precision: 14, scale: 2 }) subtotal!: string;
}

@Entity('blocked_dates')
@Unique(['hallId', 'blockedDate'])
export class BlockedDate extends Created {
  @Column({ name: 'hall_id', type: 'uuid' }) hallId!: string;
  @ManyToOne(() => Hall, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'hall_id' })
  hall!: Hall;
  @Column({ name: 'blocked_date', type: 'date' }) blockedDate!: string;
  @Column({ type: 'text', nullable: true }) reason!: string | null;
}

export const entities = [User, Hall, HallService, Booking, BookingService, BlockedDate];
