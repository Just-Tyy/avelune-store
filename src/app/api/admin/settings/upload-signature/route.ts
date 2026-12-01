
import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";

import { requireAdmin } from "@/lib/admin/authorization";

export async function POST() {
  try {
    const admin = await requireAdmin();

    // Only owners and administrators can upload the store logo.
    if (admin.role !== "owner" && admin.role !== "admin") {
      return NextResponse.json(
        {
          error:
            "You do not have permission to upload the store logo.",
        },
        { status: 403 },
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json(
        {
          error: "Cloudinary is not configured correctly.",
        },
        { status: 500 },
      );
    }

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
    });

    const timestamp = Math.round(Date.now() / 1000);
    const folder = "avelune/settings";

    const signature = cloudinary.utils.api_sign_request(
      {
        timestamp,
        folder,
      },
      apiSecret,
    );

    return NextResponse.json({
      cloudName,
      apiKey,
      timestamp,
      folder,
      signature,
    });
  } catch (error) {
    console.error("Settings logo upload signature error:", error);

    return NextResponse.json(
      {
        error:
          "You are not authorised to upload the store logo.",
      },
      { status: 401 },
    );
  }
}
