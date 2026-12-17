import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name"),
  pictureUrl: text("picture_url"),
  createdAt: integer("created_at").notNull(),
});

export const photos = sqliteTable("photos", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  imageKey: text("image_key").notNull(),
  contentType: text("content_type").notNull(),
  caption: text("caption"),
  createdAt: integer("created_at").notNull(),
});
