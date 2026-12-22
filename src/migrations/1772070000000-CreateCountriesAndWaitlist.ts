import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCountriesAndWaitlist1772070000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS countries (
        code VARCHAR(2) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'waitlist'
          CHECK (status IN ('waitlist', 'live', 'paused')),
        currency VARCHAR(3) NOT NULL,
        timezone VARCHAR(50) NOT NULL,
        locale VARCHAR(10) NOT NULL,
        launched_at TIMESTAMP NULL,
        updated_by VARCHAR(100) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT now(),
        updated_at TIMESTAMP NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS country_waitlist (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        phone_number VARCHAR(20) NOT NULL,
        country_code VARCHAR(2) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_country_waitlist_phone_number" UNIQUE (phone_number)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_country_waitlist_country_code"
        ON country_waitlist(country_code)
    `);

    // Côte d'Ivoire is the launch country: it must be open as soon as the gate is deployed.
    await queryRunner.query(`
      INSERT INTO countries (code, name, status, currency, timezone, locale, launched_at, updated_by)
      VALUES ('CI', 'Côte d''Ivoire', 'live', 'XOF', 'Africa/Abidjan', 'fr-CI', now(), 'migration')
      ON CONFLICT (code) DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS country_waitlist`);
    await queryRunner.query(`DROP TABLE IF EXISTS countries`);
  }
}
