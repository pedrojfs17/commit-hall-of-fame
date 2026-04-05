import { NextResponse } from "next/server";
import { db } from "@/db";
import { categories } from "@/db/schema";

export async function GET() {
  const allCategories = await db.select().from(categories);

  return NextResponse.json({
    categories: allCategories.map((c) => ({
      slug: c.slug,
      name: c.name,
      description: c.description,
      emoji: c.emoji,
    })),
  });
}
