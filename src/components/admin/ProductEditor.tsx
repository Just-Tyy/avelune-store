
"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ImagePlus,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import {
  createProduct,
  updateProduct,
} from "@/app/admin/products/actions";

import "./ProductEditor.css";

type CollectionOption = {
  slug: string;
  name: string;
};

type ProductImage = {
  view_type: string;
  image_path: string;
  alt_text: string;
  sort_order: number;
};

type EditableImage = ProductImage & {
  clientId: string;
};

type ProductVariant = {
  id: number | null;
  variant_sku: string;
  size: string;
  color: string;
  price_override: string;
  initial_stock: string;
  is_active: boolean;
  is_tracked: boolean;
};

export type ProductEditorRecord = {
  sku: string;
  slug: string;
  name: string;
  collection_slug: string;
  category: string;
  description: string | null;
  material_details: string | null;
  base_price: string | number;
  currency: string;
  status: string;
  featured: boolean;
  sort_order: number;
  variants: {
    id: number | string;
    variant_sku: string | null;
    size: string | null;
    color: string | null;
    price_override: string | number | null;
    is_active: boolean;
    is_tracked: boolean;
  }[];
  images: ProductImage[];
};

type ProductEditorProps = {
  collections: CollectionOption[];
  product?: ProductEditorRecord | null;
};

const emptyVariant = (): ProductVariant => ({
  id: null,
  variant_sku: "",
  size: "",
  color: "",
  price_override: "",
  initial_stock: "0",
  is_active: true,
  is_tracked: true,
});

function slugifyValue(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Matches the server-side collection code generation.
 *
 * Finishing Touch     -> FT
 * Original Collection -> OC
 * Essentials          -> ES
 */
function getCollectionCode(collectionName: string) {
  const words =
    collectionName
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[A-Za-z0-9]+/g) ?? [];

  if (words.length === 0) return "";

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return words.map((word) => word[0]).join("").toUpperCase();
}

/**
 * The number is only a preview.
 * The server assigns the actual sequence when the product is saved.
 */
function createSkuPreview(collectionName: string) {
  const collectionCode = getCollectionCode(collectionName);

  if (!collectionCode) return "";

  return `AV-${collectionCode}-###`;
}

function makeClientId() {
  return `image-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function makeUniqueImageKey(
  label: string,
  images: EditableImage[],
  currentClientId?: string,
) {
  const base = slugifyValue(label) || "product-image";

  const used = new Set(
    images
      .filter((image) => image.clientId !== currentClientId)
      .map((image) => image.view_type),
  );

  if (!used.has(base)) return base;

  let suffix = 2;

  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }

  return `${base}-${suffix}`;
}

/* =========================================
   PREMIUM CUSTOM SELECT
========================================= */

type PremiumSelectOption = {
  value: string;
  label: string;
  tone?: "draft" | "active" | "archived";
};

type PremiumSelectProps = {
  value: string;
  options: PremiumSelectOption[];
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
};

function PremiumSelect({
  value,
  options,
  onChange,
  placeholder,
  ariaLabel,
}: PremiumSelectProps) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(
    (option) => option.value === value,
  );

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={dropdownRef}
      className={`product-editor-custom-select ${
        open ? "is-open" : ""
      }`}
    >
      <button
        type="button"
        className="product-editor-select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="product-editor-select-current">
          {selectedOption?.tone && (
            <span
              className={`product-editor-select-dot is-${selectedOption.tone}`}
            />
          )}

          <span className="product-editor-select-value">
            {selectedOption?.label ?? placeholder}
          </span>
        </span>

        <ChevronDown
          size={17}
          strokeWidth={1.8}
          className="product-editor-select-chevron"
        />
      </button>

      {open && (
        <div
          className="product-editor-select-menu"
          role="listbox"
          aria-label={ariaLabel}
        >
          {options.map((option) => {
            const selected = option.value === value;

            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={`product-editor-select-option ${
                  selected ? "is-selected" : ""
                }`}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                <span className="product-editor-select-option-copy">
                  {option.tone && (
                    <span
                      className={`product-editor-select-dot is-${option.tone}`}
                    />
                  )}

                  <span>{option.label}</span>
                </span>

                {selected && (
                  <Check
                    size={16}
                    strokeWidth={2}
                    className="product-editor-select-option-check"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =========================================
   PRODUCT EDITOR
========================================= */

export default function ProductEditor({
  collections,
  product = null,
}: ProductEditorProps) {
  const router = useRouter();
  const isEditing = Boolean(product);

  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success",
  );

  const [sku] = useState(product?.sku ?? "");
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");

  const [slugManuallyEdited, setSlugManuallyEdited] = useState(
    Boolean(product),
  );

  const [collectionSlug, setCollectionSlug] = useState(
    product?.collection_slug ?? "",
  );

  const [category, setCategory] = useState(product?.category ?? "");
  const [description, setDescription] = useState(
    product?.description ?? "",
  );
  const [materialDetails, setMaterialDetails] = useState(
    product?.material_details ?? "",
  );

  const [basePrice, setBasePrice] = useState(
    product ? String(product.base_price) : "",
  );

  const [status, setStatus] = useState(product?.status ?? "draft");
  const [featured, setFeatured] = useState(product?.featured ?? false);

  // Retained internally to preserve existing product ordering.
  // Display Order is intentionally no longer shown in the editor.
  const [sortOrder] = useState(
    String(product?.sort_order ?? 0),
  );

  const [variants, setVariants] = useState<ProductVariant[]>(
    product?.variants.map((variant) => ({
      id: Number(variant.id),
      variant_sku: variant.variant_sku ?? "",
      size: variant.size ?? "",
      color: variant.color ?? "",
      price_override:
        variant.price_override === null
          ? ""
          : String(variant.price_override),
      initial_stock: "0",
      is_active: variant.is_active,
      is_tracked: variant.is_tracked,
    })) ?? [],
  );

  const [images, setImages] = useState<EditableImage[]>(
    (product?.images ?? [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((image) => ({
        ...image,
        clientId: makeClientId(),
      })),
  );

  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const selectedCollection = collections.find(
    (collection) => collection.slug === collectionSlug,
  );

  // Derive the preview instead of synchronising it through an effect.
  // The server still assigns the actual sequential SKU when saving.
  const effectiveSku = isEditing
    ? sku
    : selectedCollection
      ? createSkuPreview(selectedCollection.name)
      : "";

  function updateVariant(
    index: number,
    field: keyof ProductVariant,
    value: string | boolean,
  ) {
    setVariants((current) =>
      current.map((variant, variantIndex) =>
        variantIndex === index
          ? { ...variant, [field]: value }
          : variant,
      ),
    );
  }

  function addVariant() {
    setVariants((current) => [...current, emptyVariant()]);
  }

  function removeVariant(index: number) {
    setVariants((current) =>
      current.filter((_, variantIndex) => variantIndex !== index),
    );
  }

  function addImage() {
    const clientId = makeClientId();

    setImages((current) => [
      ...current,
      {
        clientId,
        view_type: makeUniqueImageKey(
          `product-image-${current.length + 1}`,
          current,
        ),
        image_path: "",
        alt_text: `Product image ${current.length + 1}`,
        sort_order: current.length,
      },
    ]);
  }

  function updateImageLabel(clientId: string, label: string) {
    setImages((current) => {
      const image = current.find((item) => item.clientId === clientId);
      if (!image) return current;

      const nextKey = makeUniqueImageKey(
        label,
        current,
        clientId,
      );

      return current.map((item) =>
        item.clientId === clientId
          ? {
              ...item,
              view_type: nextKey,
              alt_text: label,
            }
          : item,
      );
    });
  }

  function removeImage(clientId: string) {
    setImages((current) =>
      current
        .filter((image) => image.clientId !== clientId)
        .map((image, index) => ({
          ...image,
          sort_order: index,
        })),
    );
  }

  function moveImage(clientId: string, direction: -1 | 1) {
    setImages((current) => {
      const index = current.findIndex(
        (image) => image.clientId === clientId,
      );

      const targetIndex = index + direction;

      if (
        index < 0 ||
        targetIndex < 0 ||
        targetIndex >= current.length
      ) {
        return current;
      }

      const next = [...current];
      [next[index], next[targetIndex]] = [
        next[targetIndex],
        next[index],
      ];

      return next.map((image, order) => ({
        ...image,
        sort_order: order,
      }));
    });
  }

  async function uploadImage(clientId: string, file: File) {
    setMessage("");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessageType("error");
      setMessage("Use a JPEG, PNG or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessageType("error");
      setMessage("Each product image must be 5 MB or smaller.");
      return;
    }

    setUploading((current) => ({
      ...current,
      [clientId]: true,
    }));

    try {
      const signatureResponse = await fetch(
        "/api/admin/products/upload-signature",
        { method: "POST" },
      );

      const signatureData = await signatureResponse.json();

      if (!signatureResponse.ok) {
        throw new Error(
          signatureData.error || "Unable to prepare image upload.",
        );
      }

      const uploadData = new FormData();

      uploadData.append("file", file);
      uploadData.append("api_key", signatureData.apiKey);
      uploadData.append("timestamp", String(signatureData.timestamp));
      uploadData.append("folder", signatureData.folder);
      uploadData.append("signature", signatureData.signature);

      const cloudinaryResponse = await fetch(
        `https://api.cloudinary.com/v1_1/${signatureData.cloudName}/image/upload`,
        {
          method: "POST",
          body: uploadData,
        },
      );

      const cloudinaryData = await cloudinaryResponse.json();

      if (!cloudinaryResponse.ok || !cloudinaryData.secure_url) {
        throw new Error(
          cloudinaryData.error?.message || "Image upload failed.",
        );
      }

      setImages((current) =>
        current.map((image) =>
          image.clientId === clientId
            ? {
                ...image,
                image_path: cloudinaryData.secure_url,
                alt_text:
                  image.alt_text || `${name || "Product"} image`,
              }
            : image,
        ),
      );

      setMessageType("success");
      setMessage("Image uploaded successfully.");
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Image upload failed.",
      );
    } finally {
      setUploading((current) => ({
        ...current,
        [clientId]: false,
      }));

      if (fileInputs.current[clientId]) {
        fileInputs.current[clientId]!.value = "";
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (
      !name.trim() ||
      !collectionSlug ||
      !category.trim()
    ) {
      setMessageType("error");
      setMessage(
        "Complete the product name, collection and category.",
      );
      return;
    }

    if (
      !basePrice.trim() ||
      !Number.isFinite(Number(basePrice)) ||
      Number(basePrice) < 0
    ) {
      setMessageType("error");
      setMessage("Enter a valid product price in naira.");
      return;
    }

    const variantCombinations = new Set<string>();

    for (const variant of variants) {
      if (!variant.size.trim() && !variant.color.trim()) {
        setMessageType("error");
        setMessage(
          "Every variant needs a size, a colour, or both.",
        );
        return;
      }

      const combination =
        `${variant.size.trim()}|${variant.color.trim()}`.toLowerCase();

      if (variantCombinations.has(combination)) {
        setMessageType("error");
        setMessage(
          "You have duplicate size and colour combinations.",
        );
        return;
      }

      variantCombinations.add(combination);

      if (
        variant.price_override.trim() &&
        (!Number.isFinite(Number(variant.price_override)) ||
          Number(variant.price_override) < 0)
      ) {
        setMessageType("error");
        setMessage(
          "Variant price overrides cannot be negative.",
        );
        return;
      }

      const initialStock = Number(variant.initial_stock);

      if (
        !variant.id &&
        (
          !Number.isSafeInteger(initialStock) ||
          initialStock < 0
        )
      ) {
        setMessageType("error");
        setMessage(
          "Initial stock must be a whole number greater than or equal to zero.",
        );
        return;
      }
    }

    const imagePayload = images
      .filter((image) => image.image_path.trim())
      .map((image, index) => ({
        view_type: image.view_type,
        image_path: image.image_path,
        alt_text: image.alt_text,
        sort_order: index,
      }));

    const variantPayload = variants.map((variant) => {
      const generatedSku = [
        effectiveSku.trim().toUpperCase(),
        variant.size.trim() || "STANDARD",
        variant.color.trim() || "DEFAULT",
      ]
        .map((part) =>
          part.toUpperCase().replace(/[^A-Z0-9_-]/g, "-"),
        )
        .join("-");

      return {
        ...variant,
        variant_sku: variant.variant_sku || generatedSku,
        price_override: variant.price_override.trim()
          ? Number(variant.price_override)
          : null,

        // Initial stock is only submitted for newly created variants.
        // Existing variants must retain their current inventory.
        initial_stock: variant.id
          ? 0
          : Number(variant.initial_stock || 0),
      };
    });

    const formData = new FormData();

    // Existing products retain their permanent SKU.
    // New products leave SKU generation entirely to the server.
    formData.set(
      "sku",
      isEditing ? sku.trim().toUpperCase() : "",
    );

    formData.set("name", name.trim());
    formData.set("slug", slug.trim());
    formData.set("collection_slug", collectionSlug);
    formData.set("category", category.trim());
    formData.set("description", description);
    formData.set("material_details", materialDetails);
    formData.set("base_price", basePrice);
    formData.set("status", status);
    formData.set("featured", String(featured));
    formData.set("sort_order", sortOrder || "0");
    formData.set("variants", JSON.stringify(variantPayload));
    formData.set("images", JSON.stringify(imagePayload));

    startTransition(async () => {
      try {
        const result = isEditing
          ? await updateProduct(formData)
          : await createProduct(formData);

        setMessageType(result.success ? "success" : "error");
        setMessage(result.message);

        if (result.success) {
          router.refresh();

          if (!isEditing && result.sku) {
            router.push(
              `/admin/products/${encodeURIComponent(result.sku)}`,
            );
          }
        }
      } catch (error) {
        setMessageType("error");
        setMessage(
          error instanceof Error
            ? error.message
            : "Unable to save product.",
        );
      }
    });
  }

  return (
    <div className="product-editor">
      <div className="product-editor-heading">
        <button
          type="button"
          className="product-editor-back"
          onClick={() => router.push("/admin/products")}
        >
          <ArrowLeft size={17} />
          Back to products
        </button>

        <div className="product-editor-heading-row">
          <div>
            <span className="product-editor-eyebrow">
              PRODUCT MANAGEMENT
            </span>

            <h1>
              {isEditing ? "Edit product" : "Add a product"}
            </h1>

            <p>
              Manage product information, pricing, images and variations.
            </p>
          </div>

          <span className={`product-editor-status status-${status}`}>
            {status}
          </span>
        </div>
      </div>

      {message && (
        <div className={`product-editor-message ${messageType}`}>
          {messageType === "success" ? (
            <Check size={17} />
          ) : (
            <X size={17} />
          )}

          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="product-editor-form">
        <div className="product-editor-main">
          {/* BASIC INFORMATION */}

          <section className="product-editor-section">
            <div className="product-editor-section-heading">
              <div>
                <h2>Basic information</h2>
                <p>
                  The essential details customers see in your store.
                </p>
              </div>

              <span>01</span>
            </div>

            <div className="product-editor-grid">
              <label className="product-editor-field">
                <span>Product name *</span>

                <input
                  value={name}
                  onChange={(event) => {
                    const nextName = event.target.value;
                    setName(nextName);

                    if (!slugManuallyEdited) {
                      setSlug(slugifyValue(nextName));
                    }
                  }}
                  placeholder="e.g. Essential Shirt"
                  required
                />
              </label>

              <label className="product-editor-field">
                <span>Product SKU</span>

                <input
                  value={effectiveSku}
                  readOnly
                  disabled={isEditing}
                  placeholder={
                    isEditing
                      ? "Existing product SKU"
                      : "Select a collection to generate SKU"
                  }
                />

                <small>
                  {isEditing
                    ? "This SKU is permanent and cannot be changed."
                    : "Automatically generated from AVELUNE&apos;s brand prefix, collection initials and next available product number. The final number is assigned when you save."}
                </small>
              </label>

              <label className="product-editor-field">
                <span>URL slug</span>

                <input
                  value={slug}
                  onChange={(event) => {
                    setSlug(event.target.value);
                    setSlugManuallyEdited(true);
                  }}
                  placeholder="essential-shirt"
                />

                <small>
                  Automatically generated from the product name and used
                  in the product URL. You can edit it whenever necessary.
                </small>

                {!isEditing && slugManuallyEdited && (
                  <button
                    type="button"
                    className="product-editor-reset-sku"
                    onClick={() => {
                      setSlugManuallyEdited(false);
                      setSlug(slugifyValue(name));
                    }}
                  >
                    Use automatic slug
                  </button>
                )}
              </label>

              <label className="product-editor-field">
                <span>Category *</span>

                <input
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  placeholder="e.g. Shirts"
                  required
                />

                <small>
                  Defines what the product is. Use categories such as Shirts,
                  Trousers, Jackets or Dresses to group similar product types
                  across your collections.
                </small>
              </label>

              <label className="product-editor-field full">
                <span>Collection *</span>

                <PremiumSelect
                  value={collectionSlug}
                  onChange={setCollectionSlug}
                  placeholder="Select a collection"
                  ariaLabel="Select product collection"
                  options={collections.map((collection) => ({
                    value: collection.slug,
                    label: collection.name,
                  }))}
                />

                <small>
                  Determines which collection this product belongs to,
                  such as Men, Women or Unisex.
                </small>
              </label>

              <label className="product-editor-field full">
                <span>Description</span>

                <textarea
                  value={description}
                  onChange={(event) =>
                    setDescription(event.target.value)
                  }
                  placeholder="Describe the product, its fit and defining details..."
                  rows={5}
                />
              </label>

              <label className="product-editor-field full">
                <span>Material details</span>

                <textarea
                  value={materialDetails}
                  onChange={(event) =>
                    setMaterialDetails(event.target.value)
                  }
                  placeholder="Fabric composition, care instructions and other material information..."
                  rows={3}
                />
              </label>
            </div>
          </section>

          {/* FLEXIBLE PRODUCT IMAGERY */}

          <section className="product-editor-section">
            <div className="product-editor-section-heading">
              <div>
                <h2>Product imagery</h2>
                <p>
                  Upload one image or build a complete gallery. Add as
                  many images as the product needs.
                </p>
              </div>

              <span>02</span>
            </div>

            <div className="product-editor-image-manager">
              <div className="product-editor-image-manager-top">
                <div>
                  <strong>
                    {images.filter((image) => image.image_path).length}{" "}
                    uploaded{" "}
                    {images.filter((image) => image.image_path).length === 1
                      ? "image"
                      : "images"}
                  </strong>

                  <small>
                    JPEG, PNG or WebP · Maximum 5 MB per image
                  </small>
                </div>

                <button
                  type="button"
                  className="product-editor-add-image"
                  onClick={addImage}
                >
                  <Plus size={16} />
                  Add image
                </button>
              </div>

              {images.length === 0 ? (
                <div className="product-editor-images-empty">
                  <ImagePlus size={30} />

                  <strong>No product images yet</strong>

                  <span>
                    Add an image to get started. You can add more at any
                    time.
                  </span>

                  <button
                    type="button"
                    className="product-editor-add-image"
                    onClick={addImage}
                  >
                    <Plus size={16} />
                    Add your first image
                  </button>
                </div>
              ) : (
                <div className="product-editor-images">
                  {images.map((image, index) => {
                    const isUploading = Boolean(
                      uploading[image.clientId],
                    );

                    return (
                      <div
                        className="product-editor-image-card"
                        key={image.clientId}
                      >
                        <div className="product-editor-image-top">
                          <div>
                            <strong>Image {index + 1}</strong>
                            <span>
                              {image.image_path
                                ? "Ready"
                                : "Awaiting upload"}
                            </span>
                          </div>

                          <button
                            type="button"
                            className="product-editor-icon-button danger"
                            onClick={() =>
                              removeImage(image.clientId)
                            }
                            aria-label={`Delete image ${index + 1}`}
                            title="Delete image"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        <div className="product-editor-image-preview">
                          {image.image_path ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={image.image_path}
                              alt={image.alt_text}
                            />
                          ) : (
                            <div className="product-editor-image-empty">
                              {isUploading ? (
                                <LoaderCircle
                                  className="spin"
                                  size={25}
                                />
                              ) : (
                                <ImagePlus size={27} />
                              )}

                              <span>
                                {isUploading
                                  ? "Uploading..."
                                  : "No image uploaded"}
                              </span>
                            </div>
                          )}
                        </div>

                        <label className="product-editor-field product-editor-image-label">
                          <span>Image label</span>

                          <input
                            value={image.alt_text}
                            onChange={(event) =>
                              updateImageLabel(
                                image.clientId,
                                event.target.value,
                              )
                            }
                            placeholder="e.g. Front view, Fabric detail"
                          />

                          <small>
                            This label identifies the image in your
                            product gallery.
                          </small>
                        </label>

                        <input
                          ref={(element) => {
                            fileInputs.current[image.clientId] = element;
                          }}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          hidden
                          onChange={(event) => {
                            const file = event.target.files?.[0];

                            if (file) {
                              void uploadImage(image.clientId, file);
                            }
                          }}
                        />

                        <div className="product-editor-image-actions">
                          <button
                            type="button"
                            className="product-editor-upload-button"
                            disabled={isUploading}
                            onClick={() =>
                              fileInputs.current[
                                image.clientId
                              ]?.click()
                            }
                          >
                            {isUploading ? (
                              <LoaderCircle
                                className="spin"
                                size={16}
                              />
                            ) : (
                              <Upload size={16} />
                            )}

                            {image.image_path
                              ? "Replace image"
                              : "Upload image"}
                          </button>

                          <div className="product-editor-image-order">
                            <button
                              type="button"
                              className="product-editor-icon-button"
                              disabled={index === 0}
                              onClick={() =>
                                moveImage(image.clientId, -1)
                              }
                              aria-label="Move image up"
                              title="Move image up"
                            >
                              <ArrowUp size={16} />
                            </button>

                            <button
                              type="button"
                              className="product-editor-icon-button"
                              disabled={index === images.length - 1}
                              onClick={() =>
                                moveImage(image.clientId, 1)
                              }
                              aria-label="Move image down"
                              title="Move image down"
                            >
                              <ArrowDown size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="product-editor-note">
                Images are displayed in the order shown here. You can
                upload just one, add more later, or remove individual
                images. Unsaved empty image slots are ignored when saving.
              </p>
            </div>
          </section>

          {/* PRICING */}

          <section className="product-editor-section">
            <div className="product-editor-section-heading">
              <div>
                <h2>Pricing</h2>
                <p>Set the selling price in Nigerian naira.</p>
              </div>

              <span>03</span>
            </div>

            <div className="product-editor-price-panel">
              <label className="product-editor-field">
                <span>Base price *</span>

                <div className="product-editor-price-input">
                  <span>₦</span>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={basePrice}
                    onChange={(event) =>
                      setBasePrice(event.target.value)
                    }
                    placeholder="0.00"
                    required
                  />
                </div>
              </label>

              <div className="product-editor-currency">
                <span>Store currency</span>
                <strong>NGN · Nigerian Naira</strong>
              </div>
            </div>
          </section>

          {/* VARIANTS */}

          <section className="product-editor-section">
            <div className="product-editor-section-heading">
              <div>
                <h2>Sizes and colours</h2>
                <p>
                  Each combination creates an individual inventory
                  variant.
                </p>
              </div>

              <span>04</span>
            </div>

            <div className="product-editor-variants">
              <div className="product-editor-variant-header">
                <span>Size</span>
                <span>Colour</span>

                <span className="product-editor-price-heading">
                  Price override (₦)

                  <span
                    className="product-editor-tooltip-trigger"
                    tabIndex={0}
                    role="button"
                    aria-label="Price override help"
                  >
                    ?
                    <span className="product-editor-tooltip">
                      Leave empty to use the product&apos;s base price. Enter a
                      different amount when this variant needs its own
                      selling price. The override replaces the base price;
                      it is not an additional charge.
                    </span>
                  </span>
                </span>

                <span>Initial stock</span>
                <span>Tracked</span>
                <span />
              </div>

              {variants.map((variant, index) => (
                <div
                  className="product-editor-variant-row"
                  key={variant.id ?? `new-${index}`}
                >
                  <input
                    value={variant.size}
                    onChange={(event) =>
                      updateVariant(index, "size", event.target.value)
                    }
                    placeholder="e.g. M"
                    aria-label="Variant size"
                  />

                  <input
                    value={variant.color}
                    onChange={(event) =>
                      updateVariant(index, "color", event.target.value)
                    }
                    placeholder="e.g. Black"
                    aria-label="Variant colour"
                  />

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={variant.price_override}
                    onChange={(event) =>
                      updateVariant(
                        index,
                        "price_override",
                        event.target.value,
                      )
                    }
                    placeholder="Use base price"
                    aria-label="Variant price override"
                  />

                  <input
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={variant.initial_stock}
                    disabled={Boolean(variant.id) || !variant.is_tracked}
                    onChange={(event) =>
                      updateVariant(
                        index,
                        "initial_stock",
                        event.target.value,
                      )
                    }
                    placeholder="0"
                    aria-label="Initial stock quantity"
                    title={
                      variant.id
                        ? "Existing inventory is managed through Inventory Management."
                        : !variant.is_tracked
                          ? "Enable stock tracking to enter an initial quantity."
                          : "Initial stock quantity for this new variant."
                    }
                  />

                  <label className="product-editor-toggle">
                    <input
                      type="checkbox"
                      checked={variant.is_tracked}
                      onChange={(event) =>
                        updateVariant(
                          index,
                          "is_tracked",
                          event.target.checked,
                        )
                      }
                    />

                    <span />
                  </label>

                  <button
                    type="button"
                    className="product-editor-icon-button danger"
                    onClick={() => removeVariant(index)}
                    aria-label="Remove variant"
                  >
                    <Trash2 size={16} />
                  </button>

                  {variant.id && (
                    <div className="product-editor-variant-meta">
                      <span>Existing variant</span>

                      <label>
                        <input
                          type="checkbox"
                          checked={variant.is_active}
                          onChange={(event) =>
                            updateVariant(
                              index,
                              "is_active",
                              event.target.checked,
                            )
                          }
                        />

                        Active
                      </label>

                      <small>{variant.variant_sku}</small>
                    </div>
                  )}
                </div>
              ))}

              {variants.length === 0 && (
                <div className="product-editor-no-variants">
                  No variants added yet. You can add sizes or colours
                  below.
                </div>
              )}

              <button
                type="button"
                className="product-editor-add-variant"
                onClick={addVariant}
              >
                <Plus size={17} />
                Add size or colour
              </button>
            </div>

            <p className="product-editor-note">
              Set the starting stock quantity when adding a new variant.
              Existing variants retain their current stock quantities and
              reservations. Manage existing stock through Inventory
              Management. Initial stock is only applied when a new variant
              is created.
            </p>
          </section>
        </div>

        {/* SIDEBAR */}

        <aside className="product-editor-sidebar">
          <section className="product-editor-section">
            <div className="product-editor-visibility-guide">
              <div className="product-editor-visibility-guide-heading">
                <strong>Understanding product status</strong>
                <span>How visibility works</span>
              </div>

              <div className="product-editor-visibility-item">
                <span className="product-editor-visibility-dot is-active" />

                <div>
                  <strong>Active</strong>
                  <p>
                    Published and available to customers in its assigned
                    storefront collection.
                  </p>
                </div>
              </div>

              <div className="product-editor-visibility-item">
                <span className="product-editor-visibility-dot is-draft" />

                <div>
                  <strong>Draft</strong>
                  <p>
                    Saved privately in your admin dashboard while you
                    prepare the product for publication.
                  </p>
                </div>
              </div>

              <div className="product-editor-visibility-item">
                <span className="product-editor-visibility-dot is-archived" />

                <div>
                  <strong>Archived</strong>
                  <p>
                    Kept in your product records but removed from active
                    storefront listings.
                  </p>
                </div>
              </div>

              <p className="product-editor-visibility-footnote">
                Changing a product&apos;s status controls its publishing
                visibility. Archiving does not delete the product.
              </p>
            </div>

            <label className="product-editor-field">
              <span>Product status</span>

              <PremiumSelect
                value={status}
                onChange={setStatus}
                placeholder="Select product status"
                ariaLabel="Select product status"
                options={[
                  {
                    value: "draft",
                    label: "Draft",
                    tone: "draft",
                  },
                  {
                    value: "active",
                    label: "Active",
                    tone: "active",
                  },
                  {
                    value: "archived",
                    label: "Archived",
                    tone: "archived",
                  },
                ]}
              />
            </label>

            <label className="product-editor-featured">
              <input
                type="checkbox"
                checked={featured}
                onChange={(event) =>
                  setFeatured(event.target.checked)
                }
              />

              <span>
                <strong>Featured product</strong>
                <small>
                  Highlight this product in the storefront.
                </small>
              </span>
            </label>
          </section>

          {/* SAVE PANEL */}

          <section className="product-editor-save-panel">
            <span className="product-editor-eyebrow">
              READY TO SAVE?
            </span>

            <p>
              Review your product information, images, pricing and
              variants before saving.
            </p>

            <button
              type="submit"
              className="product-editor-save-button"
              disabled={
                isPending ||
                Object.values(uploading).some(Boolean)
              }
            >
              {isPending ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <Save size={17} />
              )}

              {isPending
                ? "Saving product..."
                : isEditing
                  ? "Save changes"
                  : "Create product"}
            </button>

            <button
              type="button"
              className="product-editor-cancel-button"
              disabled={isPending}
              onClick={() => router.push("/admin/products")}
            >
              Cancel
            </button>
          </section>
        </aside>
      </form>
    </div>
  );
}
