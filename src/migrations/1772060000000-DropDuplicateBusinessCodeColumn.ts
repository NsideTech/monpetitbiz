import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Removes legacy camelCase "businessCode" column added by
 * AddBusinessCodeToBusiness1729225200000. The canonical column is business_code.
 */
export class DropDuplicateBusinessCodeColumn1772060000000 implements MigrationInterface {
  name = 'DropDuplicateBusinessCodeColumn1772060000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "businesses" DROP COLUMN IF EXISTS "businessCode"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('businesses');
    if (table?.findColumnByName('businessCode')) {
      return;
    }

    await queryRunner.query(`
      ALTER TABLE "businesses"
      ADD COLUMN "businessCode" character varying(6)
    `);
    await queryRunner.query(`
      UPDATE "businesses"
      SET "businessCode" = business_code
      WHERE "businessCode" IS NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ALTER COLUMN "businessCode" SET NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "businesses"
      ADD CONSTRAINT "UQ_businesses_businessCode_legacy" UNIQUE ("businessCode")
    `);
  }
}
