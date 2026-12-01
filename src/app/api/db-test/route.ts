
import {
  getCollections,
  getPublishedProducts,
  getFeaturedProducts,
} from "@/lib/storefront";

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return Response.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  try {
    const [collections, products, featuredProducts] =
      await Promise.all([
        getCollections(),
        getPublishedProducts(),
        getFeaturedProducts(),
      ]);

    return Response.json({
      success: true,
      message: "AVELUNE storefront collections connected!",
      results: {
        activeCollections: collections.length,
        collectionsWithImages: collections.filter(
          (collection) => collection.representativeImage
        ).length,
        collections: collections.map((collection) => ({
          name: collection.name,
          slug: collection.slug,
          image: collection.representativeImage,
        })),
        publishedProducts: products.length,
        featuredProducts: featuredProducts.length,
      },
    });
  } catch (error) {
    console.error("Database test failed:", error);

    return Response.json(
      {
        success: false,
        message: "Database query test failed.",
        error:
          error instanceof Error
            ? error.message
            : "Unknown database error",
      },
      { status: 500 }
    );
  }
}
