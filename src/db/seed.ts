import { db } from "./index";
import { categories } from "./schema";
import { CATEGORIES } from "../lib/config/categories";
import { sql } from "drizzle-orm";

async function seed() {
  for (const cat of CATEGORIES) {
    await db
      .insert(categories)
      .values({
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        emoji: cat.emoji,
      })
      .onConflictDoUpdate({
        target: categories.slug,
        set: {
          name: cat.name,
          description: cat.description,
          emoji: cat.emoji,
        },
      });
  }

  const count = await db.select({ count: sql<number>`count(*)` }).from(categories);
  console.log(`Seeded ${count[0].count} categories`);
}

seed();
