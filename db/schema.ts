import { integer, index, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
export const entries = sqliteTable("entries", {id:text("id").primaryKey(),kind:text("kind").notNull(),title:text("title").notNull(),body:text("body").notNull(),extra:text("extra").notNull(),created:text("created").notNull()});
export const loginAttempts = sqliteTable("login_attempts", {id:text("id").primaryKey(),count:text("count").notNull(),created:text("created").notNull()});

export const observations = sqliteTable("person_observations", {
  id: text("id").primaryKey().notNull(),
  metric: text("metric").notNull(),
  day: text("day").notNull(),
  label: text("label").notNull(),
  value: real("value"),
  unit: text("unit").notNull(),
  note: text("note").notNull(),
  created: text("created").notNull(),
}, (table) => [
  index("person_observations_timeline").on(table.day, table.created, table.id),
  index("person_observations_metric_timeline").on(table.metric, table.day, table.created, table.id),
]);

export const dailyPlanner = sqliteTable('daily_planner', {
  id: integer('id').primaryKey(),
  revision: integer('revision').notNull().default(0),
  payload: text('payload').notNull(),
});
