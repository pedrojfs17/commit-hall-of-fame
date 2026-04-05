import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const repositories = sqliteTable("repositories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  url: text("url").notNull().unique(),
  name: text("name").notNull(),
  fetchedAt: text("fetched_at").notNull(),
  commitCount: integer("commit_count").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const commits = sqliteTable("commits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  repositoryId: integer("repository_id")
    .notNull()
    .references(() => repositories.id),
  sha: text("sha").notNull().unique(),
  message: text("message").notNull(),
  authorName: text("author_name").notNull(),
  authorEmail: text("author_email").notNull(),
  committedAt: text("committed_at").notNull(),
  linesAdded: integer("lines_added").notNull().default(0),
  linesRemoved: integer("lines_removed").notNull().default(0),
  isInteresting: integer("is_interesting", { mode: "boolean" })
    .notNull()
    .default(false),
  upvotes: integer("upvotes").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const commitCategories = sqliteTable("commit_categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  commitId: integer("commit_id")
    .notNull()
    .references(() => commits.id),
  category: text("category").notNull(),
  confidence: real("confidence").notNull(),
});

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  emoji: text("emoji").notNull(),
});
