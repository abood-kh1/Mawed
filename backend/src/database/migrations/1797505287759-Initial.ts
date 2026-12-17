import { MigrationInterface, QueryRunner } from 'typeorm';

export class Initial1797505287759 implements MigrationInterface {
  name = 'Initial1797505287759';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."user_role" AS ENUM('CUSTOMER', 'OWNER', 'ADMIN')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "full_name" character varying(150) NOT NULL, "email" character varying(254) NOT NULL, "password_hash" character varying(255) NOT NULL, "phone" character varying(30), "role" "public"."user_role" NOT NULL, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "ck_email" CHECK (email = lower(btrim(email)) AND email <> ''), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "halls" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "owner_id" uuid NOT NULL, "name" character varying(160) NOT NULL, "description" text, "city" character varying(100) NOT NULL, "address" character varying(300) NOT NULL, "latitude" double precision, "longitude" double precision, "capacity" integer NOT NULL, "daily_price" numeric(14,2) NOT NULL, "image_url" text, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "ck_coordinates" CHECK (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180), CONSTRAINT "ck_daily_price" CHECK (daily_price > 0 AND daily_price <> 'NaN'), CONSTRAINT "ck_capacity" CHECK (capacity > 0), CONSTRAINT "PK_4665c2f3b1e718e12b06278bae8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_63bf7963cd755d5d37ca89181b" ON "halls" ("city") `);
    await queryRunner.query(
      `CREATE INDEX "IDX_dad8185bcdbcbdbcafae091d56" ON "halls" ("owner_id") `,
    );
    await queryRunner.query(`CREATE TYPE "public"."pricing_type" AS ENUM('FIXED', 'PER_GUEST')`);
    await queryRunner.query(
      `CREATE TABLE "hall_services" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "hall_id" uuid NOT NULL, "name" character varying(160) NOT NULL, "description" text, "price" numeric(14,2) NOT NULL, "pricing_type" "public"."pricing_type" NOT NULL, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "ck_service_price" CHECK (price >= 0 AND price <> 'NaN'), CONSTRAINT "PK_61f41dd44425b9d1f1da3fe5743" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f254120b467f1c89876c1636f5" ON "hall_services" ("hall_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."booking_status" AS ENUM('PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "bookings" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "hall_id" uuid NOT NULL, "customer_id" uuid NOT NULL, "booking_date" date NOT NULL, "guest_count" integer NOT NULL, "hall_price" numeric(14,2) NOT NULL, "services_total" numeric(14,2) NOT NULL, "total_price" numeric(14,2) NOT NULL, "status" "public"."booking_status" NOT NULL DEFAULT 'PENDING', "notes" text, CONSTRAINT "ck_total" CHECK (hall_price >= 0 AND services_total >= 0 AND total_price <> 'NaN' AND total_price = hall_price + services_total), CONSTRAINT "ck_guests" CHECK (guest_count > 0), CONSTRAINT "PK_bee6805982cc1e248e94ce94957" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_confirmed_hall_booking" ON "bookings" ("hall_id", "booking_date") WHERE status = 'CONFIRMED'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f08d437dc44a95d841f1b647bd" ON "bookings" ("hall_id", "booking_date") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8e21b7ae33e7b0673270de4146" ON "bookings" ("customer_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "booking_services" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "booking_id" uuid NOT NULL, "hall_service_id" uuid NOT NULL, "service_name" character varying(160) NOT NULL, "pricing_type" "public"."pricing_type" NOT NULL, "unit_price" numeric(14,2) NOT NULL, "quantity" integer NOT NULL, "subtotal" numeric(14,2) NOT NULL, CONSTRAINT "UQ_f2fe43bf47284c9f327b3e24598" UNIQUE ("booking_id", "hall_service_id"), CONSTRAINT "ck_subtotal" CHECK (unit_price >= 0 AND subtotal <> 'NaN' AND subtotal = unit_price * quantity), CONSTRAINT "ck_quantity" CHECK (quantity > 0 AND (pricing_type <> 'FIXED' OR quantity = 1)), CONSTRAINT "PK_8997bf4d0728c8740c87694d59a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_aae4dbe44c310a9f9fce8b7b37" ON "booking_services" ("hall_service_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "blocked_dates" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "hall_id" uuid NOT NULL, "blocked_date" date NOT NULL, "reason" text, CONSTRAINT "UQ_07a7e0c8a965c3e5ee83e6ab1d9" UNIQUE ("hall_id", "blocked_date"), CONSTRAINT "PK_4240f703af930f08148a0571a95" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "halls" ADD CONSTRAINT "FK_dad8185bcdbcbdbcafae091d567" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "hall_services" ADD CONSTRAINT "FK_f254120b467f1c89876c1636f53" FOREIGN KEY ("hall_id") REFERENCES "halls"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_09e822e7f6a28951f4d7cd4fb25" FOREIGN KEY ("hall_id") REFERENCES "halls"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_8e21b7ae33e7b0673270de4146f" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_services" ADD CONSTRAINT "FK_813fb23d7e327b6d9cff929cce6" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_services" ADD CONSTRAINT "FK_aae4dbe44c310a9f9fce8b7b375" FOREIGN KEY ("hall_service_id") REFERENCES "hall_services"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "blocked_dates" ADD CONSTRAINT "FK_812c2f9d819291ef85c55890812" FOREIGN KEY ("hall_id") REFERENCES "halls"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "blocked_dates" DROP CONSTRAINT "FK_812c2f9d819291ef85c55890812"`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_services" DROP CONSTRAINT "FK_aae4dbe44c310a9f9fce8b7b375"`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_services" DROP CONSTRAINT "FK_813fb23d7e327b6d9cff929cce6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_8e21b7ae33e7b0673270de4146f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_09e822e7f6a28951f4d7cd4fb25"`,
    );
    await queryRunner.query(
      `ALTER TABLE "hall_services" DROP CONSTRAINT "FK_f254120b467f1c89876c1636f53"`,
    );
    await queryRunner.query(`ALTER TABLE "halls" DROP CONSTRAINT "FK_dad8185bcdbcbdbcafae091d567"`);
    await queryRunner.query(`DROP TABLE "blocked_dates"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_aae4dbe44c310a9f9fce8b7b37"`);
    await queryRunner.query(`DROP TABLE "booking_services"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_8e21b7ae33e7b0673270de4146"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_f08d437dc44a95d841f1b647bd"`);
    await queryRunner.query(`DROP INDEX "public"."uq_confirmed_hall_booking"`);
    await queryRunner.query(`DROP TABLE "bookings"`);
    await queryRunner.query(`DROP TYPE "public"."booking_status"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_f254120b467f1c89876c1636f5"`);
    await queryRunner.query(`DROP TABLE "hall_services"`);
    await queryRunner.query(`DROP TYPE "public"."pricing_type"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_dad8185bcdbcbdbcafae091d56"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_63bf7963cd755d5d37ca89181b"`);
    await queryRunner.query(`DROP TABLE "halls"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."user_role"`);
  }
}
