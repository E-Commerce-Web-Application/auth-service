import type { MigrationFn } from "umzug";
import { MigrationContext } from "./2026.02.19T06.26.00.user-table-create.js";
import { DataTypes } from "sequelize";

export const up: MigrationFn<MigrationContext> = async ({
  context: { sequelize },
}) => {
  await sequelize.getQueryInterface().sequelize.transaction((t) => {
    return Promise.all([
      sequelize.getQueryInterface().addColumn(
        "users",
        "type",
        {
          type: DataTypes.ENUM("regular","vendor"),
          defaultValue: "regular",
          allowNull: false
        },
        { transaction: t },
      ),
    ]);
  });
};

export const down: MigrationFn<MigrationContext> = async ({
  context: { sequelize },
}) => {
  await sequelize.getQueryInterface().sequelize.transaction((t) => {
    return Promise.all([
      sequelize
        .getQueryInterface()
        .removeColumn("users", "type", { transaction: t }),
    ]);
  });
};