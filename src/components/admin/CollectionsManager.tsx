
"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowDownUp,
  Check,
  ChevronDown,
  CirclePlus,
  Edit3,
  ImagePlus,
  Layers3,
  Package,
  Search,
  Trash2,
  X,
} from "lucide-react";

import {
  createCollection,
  deleteCollection,
  updateCollection,
} from "@/app/admin/collections/actions";

export type AdminCollection = {
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string | Date;
  updated_at: string | Date;
  product_count: number;
};

type FilterValue = "all" | "active" | "inactive";

const FILTER_OPTIONS: {
  value: FilterValue;
  label: string;
  description: string;
}[] = [
  {
    value: "all",
    label: "All collections",
    description: "Show every collection",
  },
  {
    value: "active",
    label: "Active",
    description: "Currently visible collections",
  },
  {
    value: "inactive",
    label: "Inactive",
    description: "Currently disabled collections",
  },
];

function formatDate(value: string | Date) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function CollectionArtwork({
  collection,
}: {
  collection: AdminCollection;
}) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(
    null,
  );

  const imageUrl = collection.image_url;
  const imageFailed = failedImageUrl === imageUrl;

  return (
    <div className="collection-card-media">
      {imageUrl && !imageFailed ? (
        <Image
          className="collection-card-image"
          src={imageUrl}
          alt={`${collection.name} editorial`}
          width={640}
          height={480}
          sizes="(max-width: 640px) 100vw, 50vw"
          loading="lazy"
          unoptimized
          onError={() => setFailedImageUrl(imageUrl)}
        />
      ) : (
        <div className="collection-card-placeholder">
          <span className="collection-card-placeholder-mark">
            {getInitials(collection.name)}
          </span>
          <span className="collection-card-placeholder-caption">
            AVELUNE COLLECTION
          </span>
        </div>
      )}

      <div className="collection-card-image-shade" />

      <span
        className={`collection-status collection-status-overlay ${
          collection.is_active ? "is-active" : "is-inactive"
        }`}
      >
        <span />
        {collection.is_active ? "Active" : "Inactive"}
      </span>
    </div>
  );
}

export default function CollectionsManager({
  collections,
}: {
  collections: AdminCollection[];
}) {
  const router = useRouter();

  const filterRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterValue>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [highlightedOption, setHighlightedOption] = useState(0);

  const [selected, setSelected] = useState<AdminCollection | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imagePreviewUrl, setImagePreviewUrl] = useState("");
  const [imagePreviewFailed, setImagePreviewFailed] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const [sortOrder, setSortOrder] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [isPending, startTransition] = useTransition();

  const activeCount = collections.filter(
    (collection) => collection.is_active,
  ).length;

  const inactiveCount = collections.length - activeCount;

  const totalProducts = collections.reduce(
    (total, collection) =>
      total + Number(collection.product_count || 0),
    0,
  );

  const selectedFilter =
    FILTER_OPTIONS.find((option) => option.value === filter) ??
    FILTER_OPTIONS[0];

  const filteredCollections = useMemo(() => {
    const query = search.trim().toLowerCase();

    return collections.filter((collection) => {
      const matchesSearch =
        !query ||
        collection.name.toLowerCase().includes(query) ||
        collection.slug.toLowerCase().includes(query) ||
        (collection.description || "").toLowerCase().includes(query);

      const matchesFilter =
        filter === "all" ||
        (filter === "active" && collection.is_active) ||
        (filter === "inactive" && !collection.is_active);

      return matchesSearch && matchesFilter;
    });
  }, [collections, search, filter]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  useEffect(() => {
    if (!filterOpen) return;

    function handleOutsideClick(event: PointerEvent) {
      if (
        filterRef.current &&
        !filterRef.current.contains(event.target as Node)
      ) {
        setFilterOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
    };
  }, [filterOpen]);

  useEffect(() => {
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") return;

      if (filterOpen) {
        setFilterOpen(false);
        return;
      }

      if (modalOpen && !isPending && !isUploadingImage) {
        setModalOpen(false);
        resetForm();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [filterOpen, modalOpen, isPending, isUploadingImage]);

  function openFilter() {
    const currentIndex = FILTER_OPTIONS.findIndex(
      (option) => option.value === filter,
    );

    setHighlightedOption(Math.max(0, currentIndex));
    setFilterOpen((current) => !current);
  }

  function selectFilter(value: FilterValue) {
    setFilter(value);
    setFilterOpen(false);
  }

  function handleStatCardClick(nextFilter: FilterValue) {
    setSearch("");
    setFilter(nextFilter);
    setFilterOpen(false);
  }

  function handleStatCardKeyDown(
    event: KeyboardEvent<HTMLElement>,
    nextFilter: FilterValue,
  ) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleStatCardClick(nextFilter);
    }
  }

  function handleFilterKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
  ) {
    if (event.key === "ArrowDown") {
      event.preventDefault();

      if (!filterOpen) {
        setFilterOpen(true);
        return;
      }

      setHighlightedOption((current) =>
        Math.min(current + 1, FILTER_OPTIONS.length - 1),
      );
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();

      if (!filterOpen) {
        setFilterOpen(true);
        return;
      }

      setHighlightedOption((current) =>
        Math.max(current - 1, 0),
      );
    }

    if (event.key === "Enter" || event.key === " ") {
      if (filterOpen) {
        event.preventDefault();
        selectFilter(FILTER_OPTIONS[highlightedOption].value);
      }
    }
  }

  function resetForm() {
    setSelected(null);
    setName("");
    setDescription("");
    setImageUrl("");
    setImagePreviewUrl("");
    setImagePreviewFailed(false);
    setSortOrder("");
    setIsActive(true);
    setError("");

    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  }

  function closeModal() {
    if (isPending || isUploadingImage) return;

    setModalOpen(false);
    resetForm();
  }

  function openCreate() {
    resetForm();
    setFeedback("");
    setModalOpen(true);
  }

  function openEdit(collection: AdminCollection) {
    setSelected(collection);
    setName(collection.name);
    setDescription(collection.description || "");
    setImageUrl(collection.image_url || "");
    setImagePreviewUrl(collection.image_url || "");
    setImagePreviewFailed(false);
    setSortOrder(String(collection.sort_order));
    setIsActive(collection.is_active);
    setError("");
    setFeedback("");
    setModalOpen(true);
  }

  async function handleImageSelect(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0];

    if (!file) return;

    const previousImageUrl = imageUrl;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Choose a JPG, PNG or WebP image.");
      input.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      input.value = "";
      return;
    }

    setError("");
    setImagePreviewFailed(false);
    setImagePreviewUrl(URL.createObjectURL(file));
    setIsUploadingImage(true);

    try {
      const signatureResponse = await fetch(
        "/api/admin/collections/upload-signature",
        {
          method: "POST",
        },
      );

      const signatureData = await signatureResponse.json();

      if (!signatureResponse.ok) {
        throw new Error(
          signatureData.error ||
            "Could not authorise image upload.",
        );
      }

      const uploadData = new FormData();

      uploadData.append("file", file);
      uploadData.append("api_key", signatureData.apiKey);
      uploadData.append(
        "timestamp",
        String(signatureData.timestamp),
      );
      uploadData.append("folder", signatureData.folder);
      uploadData.append("signature", signatureData.signature);

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${signatureData.cloudName}/image/upload`,
        {
          method: "POST",
          body: uploadData,
        },
      );

      const result = await response.json();

      if (!response.ok || !result.secure_url) {
        throw new Error(
          result.error?.message || "Image upload failed.",
        );
      }

      setImageUrl(result.secure_url);
      setImagePreviewUrl(result.secure_url);
      setImagePreviewFailed(false);
    } catch (uploadError) {
      setImagePreviewUrl(previousImageUrl);

      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not upload this image. Please try again.",
      );
    } finally {
      setIsUploadingImage(false);
      input.value = "";
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isUploadingImage) {
      setError("Please wait for the image upload to finish.");
      return;
    }

    setError("");
    setFeedback("");

    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      try {
        const result = selected
          ? await updateCollection(formData)
          : await createCollection(formData);

        if (!result.success) {
          setError(result.error);
          return;
        }

        setFeedback(result.message);
        setModalOpen(false);
        resetForm();
        router.refresh();
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  function handleDeleteCollection(collection: AdminCollection) {
    const productCount = Number(collection.product_count || 0);

    const productWarning =
      productCount === 0
        ? "This collection currently has no products."
        : `All ${productCount} ${
            productCount === 1 ? "product" : "products"
          } belonging to this collection will also be deleted.`;

    const confirmed = window.confirm(
      `Delete "${collection.name}"?\n\n${productWarning}\n\nThe collection and its products will disappear from the active catalogue and be moved to Deleted Items.\n\nHistorical customer orders and inventory records will be preserved.\n\nContinue?`,
    );

    if (!confirmed) return;

    setError("");
    setFeedback("");

    startTransition(async () => {
      try {
        const result = await deleteCollection(collection.slug);

        if (!result.success) {
          setError(result.error);
          return;
        }

        setFeedback(result.message);
        router.refresh();
      } catch {
        setError(
          "Could not delete this collection. Please try again.",
        );
      }
    });
  }

  return (
    <div className="collections-page collections-editorial">
      <header className="collections-heading">
        <div>
          <div className="collections-eyebrow">
            <span />
            CATALOGUE MANAGEMENT
          </div>

          <h1>Collections</h1>

          <p>
            Organise your products into considered collections.
            Manage their visibility and presentation from one place.
          </p>
        </div>

        <button
          type="button"
          className="collections-primary-button"
          onClick={openCreate}
        >
          <CirclePlus size={17} />
          <span>New collection</span>
        </button>
      </header>

      {feedback && (
        <div className="collections-feedback" role="status">
          <Check size={16} />
          {feedback}

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback("")}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {error && !modalOpen && (
        <div className="collections-error" role="alert">
          {error}

          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <section className="collections-stats">
        <article
          className="collections-stat-card"
          role="button"
          tabIndex={0}
          aria-label="View all collections"
          onClick={() => handleStatCardClick("all")}
          onKeyDown={(event) =>
            handleStatCardKeyDown(event, "all")
          }
        >
          <div className="collections-stat-top">
            <span>Total collections</span>
            <Layers3 size={18} />
          </div>

          <strong>{collections.length}</strong>
          <small>Across your catalogue</small>
        </article>

        <article
          className="collections-stat-card"
          role="button"
          tabIndex={0}
          aria-label="View active collections"
          onClick={() => handleStatCardClick("active")}
          onKeyDown={(event) =>
            handleStatCardKeyDown(event, "active")
          }
        >
          <div className="collections-stat-top">
            <span>Active collections</span>
            <Check size={18} />
          </div>

          <strong>{activeCount}</strong>
          <small>Currently active</small>
        </article>

        <article
          className="collections-stat-card"
          role="button"
          tabIndex={0}
          aria-label="View inactive collections"
          onClick={() => handleStatCardClick("inactive")}
          onKeyDown={(event) =>
            handleStatCardKeyDown(event, "inactive")
          }
        >
          <div className="collections-stat-top">
            <span>Inactive collections</span>
            <Archive size={18} />
          </div>

          <strong>{inactiveCount}</strong>
          <small>Not currently active</small>
        </article>

        <article
          className="collections-stat-card"
          role="link"
          tabIndex={0}
          aria-label="View assigned products in product catalogue"
          onClick={() => router.push("/admin/products")}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              router.push("/admin/products");
            }
          }}
        >
          <div className="collections-stat-top">
            <span>Assigned products</span>
            <Package size={18} />
          </div>

          <strong>{totalProducts}</strong>
          <small>Across all collections</small>
        </article>
      </section>

      <section className="collections-workspace">
        <div className="collections-toolbar">
          <div className="collections-toolbar-copy">
            <h2>Your collections</h2>

            <span>
              {filteredCollections.length}{" "}
              {filteredCollections.length === 1
                ? "collection"
                : "collections"}
            </span>
          </div>

          <div className="collections-controls">
            <label className="collections-search">
              <Search size={17} />

              <input
                type="search"
                placeholder="Search collections..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                >
                  <X size={14} />
                </button>
              )}
            </label>

            <div className="collections-filter" ref={filterRef}>
              <button
                type="button"
                className={`collections-filter-trigger ${
                  filterOpen ? "is-open" : ""
                }`}
                aria-haspopup="listbox"
                aria-expanded={filterOpen}
                onClick={openFilter}
                onKeyDown={handleFilterKeyDown}
              >
                <ArrowDownUp size={15} />
                <span>{selectedFilter.label}</span>
                <ChevronDown
                  size={15}
                  className="collections-filter-chevron"
                />
              </button>

              {filterOpen && (
                <div
                  className="collections-filter-menu"
                  role="listbox"
                  aria-label="Filter collections"
                >
                  <span className="collections-filter-heading">
                    FILTER BY STATUS
                  </span>

                  {FILTER_OPTIONS.map((option, index) => (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={filter === option.value}
                      className={`collections-filter-option ${
                        filter === option.value ? "is-selected" : ""
                      } ${
                        highlightedOption === index
                          ? "is-highlighted"
                          : ""
                      }`}
                      onMouseEnter={() => setHighlightedOption(index)}
                      onClick={() => selectFilter(option.value)}
                    >
                      <span className="collections-filter-option-copy">
                        <strong>{option.label}</strong>
                        <small>{option.description}</small>
                      </span>

                      {filter === option.value && <Check size={16} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {filteredCollections.length > 0 ? (
          <div className="collections-grid collections-editorial-grid">
            {filteredCollections.map((collection) => {
              const productCount = Number(
                collection.product_count || 0,
              );

              return (
                <article
                  className="collection-card collection-editorial-card"
                  key={collection.slug}
                >
                  <CollectionArtwork collection={collection} />

                  <div className="collection-card-content">
                    <div className="collection-card-title-row">
                      <h3>{collection.name}</h3>

                      <span className="collection-card-sort">
                        {String(collection.sort_order).padStart(2, "0")}
                      </span>
                    </div>

                    <p className="collection-card-description">
                      {collection.description ||
                        "A considered edit, ready for its story."}
                    </p>
                  </div>

                  <div className="collection-card-meta">
                    <div>
                      <Package size={15} />
                      <strong>{productCount}</strong>

                      <span>
                        {productCount === 1 ? "product" : "products"}
                      </span>
                    </div>

                    <span>
                      Updated {formatDate(collection.updated_at)}
                    </span>
                  </div>

                  <div className="collection-card-actions">
                    <button
                      type="button"
                      className="collection-edit-button"
                      disabled={isPending}
                      onClick={() => openEdit(collection)}
                    >
                      <Edit3 size={15} />
                      Edit collection
                    </button>

                    <button
                      type="button"
                      className="collection-delete-button"
                      disabled={isPending}
                      title="Delete this collection and its products"
                      aria-label={`Delete ${collection.name} and its ${productCount} products`}
                      onClick={() =>
                        handleDeleteCollection(collection)
                      }
                    >
                      <Trash2 size={15} />
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="collections-empty">
            <div className="collections-empty-icon">
              <Layers3 size={24} />
            </div>

            <h3>
              {search || filter !== "all"
                ? "No matching collections"
                : "Your collections start here"}
            </h3>

            <p>
              {search || filter !== "all"
                ? "Try another search or change your status filter."
                : "Create your first collection to organise your products."}
            </p>

            {search || filter !== "all" ? (
              <button
                type="button"
                className="collections-secondary-button"
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                }}
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                className="collections-primary-button"
                onClick={openCreate}
              >
                <CirclePlus size={16} />
                New collection
              </button>
            )}
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="collection-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <section
            className="collection-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="collection-modal-title"
            aria-busy={isPending || isUploadingImage}
          >
            <div className="collection-modal-header">
              <div>
                <span className="collections-eyebrow">
                  {selected
                    ? "COLLECTION DETAILS"
                    : "NEW CATALOGUE ENTRY"}
                </span>

                <h2 id="collection-modal-title">
                  {selected ? "Edit collection" : "Create collection"}
                </h2>

                <p>
                  {selected
                    ? "Refine the details of this collection."
                    : "Give your collection a name and define its details."}
                </p>
              </div>

              <button
                type="button"
                className="collection-modal-close"
                onClick={closeModal}
                disabled={isPending || isUploadingImage}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <form className="collection-form" onSubmit={handleSubmit}>
              <div className="collection-form-field">
                <label htmlFor="collection-name">
                  Collection name <span>*</span>
                </label>

                <input
                  id="collection-name"
                  name="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. New Arrivals"
                  maxLength={100}
                  required
                />
              </div>

              <div className="collection-form-field">
                <label htmlFor="collection-description">
                  Description
                </label>

                <textarea
                  id="collection-description"
                  name="description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="A short description of this collection..."
                  maxLength={1000}
                  rows={4}
                />

                <small>Up to 1,000 characters.</small>
              </div>

              <div className="collection-form-field collection-image-field">
                <label>Collection image</label>

                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageSelect}
                  hidden
                />

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    className="collections-secondary-button"
                    onClick={() => imageInputRef.current?.click()}
                    disabled={isUploadingImage || isPending}
                  >
                    <ImagePlus size={16} />
                    {isUploadingImage ? "Uploading..." : "Choose image"}
                  </button>

                  {imageUrl && (
                    <button
                      type="button"
                      className="collections-secondary-button"
                      disabled={isUploadingImage || isPending}
                      onClick={() => {
                        setImageUrl("");
                        setImagePreviewUrl("");
                        setImagePreviewFailed(false);
                      }}
                    >
                      <X size={15} />
                      Remove image
                    </button>
                  )}
                </div>

                <small>
                  Upload a JPG, PNG or WebP editorial photograph.
                  Maximum file size: 5 MB.
                </small>

                {isUploadingImage && (
                  <small>
                    Uploading your image to Cloudinary...
                  </small>
                )}

                {imagePreviewUrl && (
                  <div className="collection-image-preview">
                    {!imagePreviewFailed ? (
                      <Image
                        src={imagePreviewUrl}
                        alt="Collection image preview"
                        width={640}
                        height={420}
                        unoptimized
                        onError={() => setImagePreviewFailed(true)}
                      />
                    ) : (
                      <div className="collection-image-preview-error">
                        <ImagePlus size={20} />
                        <span>Image preview unavailable.</span>
                      </div>
                    )}
                  </div>
                )}

                <input
                  type="hidden"
                  name="image_url"
                  value={imageUrl}
                />
              </div>

              <div className="collection-form-field">
                <label htmlFor="collection-sort-order">
                  Display order <span>*</span>
                </label>

                <input
                  id="collection-sort-order"
                  name="sort_order"
                  type="number"
                  min="0"
                  step="1"
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                  placeholder="Leave blank to place it last"
                  required={Boolean(selected)}
                />

                <small>
                  Each collection must have a unique display order.
                  Leave blank when creating to place it last.
                </small>
              </div>

              {selected && (
                <input
                  type="hidden"
                  name="slug"
                  value={selected.slug}
                />
              )}

              <label className="collection-active-control">
                <span className="collection-active-copy">
                  <strong>Active collection</strong>
                  <small>
                    {selected
                      ? "Control whether this collection is active."
                      : "Make this collection active immediately."}
                  </small>
                </span>

                <input
                  type="checkbox"
                  name="is_active"
                  checked={isActive}
                  onChange={(event) =>
                    setIsActive(event.target.checked)
                  }
                />

                <span className="collection-switch" />
              </label>

              {error && (
                <div className="collection-form-error" role="alert">
                  {error}
                </div>
              )}

              <div className="collection-form-footer">
                <button
                  type="button"
                  className="collections-secondary-button"
                  onClick={closeModal}
                  disabled={isPending || isUploadingImage}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="collections-primary-button"
                  disabled={isPending || isUploadingImage}
                >
                  {isUploadingImage
                    ? "Uploading image..."
                    : isPending
                      ? "Saving..."
                      : selected
                        ? "Save changes"
                        : "Create collection"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
