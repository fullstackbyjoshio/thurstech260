import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { z } from "zod";
import { adminClient, imageUrl } from "../../lib/supabase";
import { makeProductImages } from "../../lib/image-resize";
import type { AdminProduct, ProductBrand, ProductCategory } from "./types";

const sb = adminClient();
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_OBJECT_BYTES = 2 * 1024 * 1024;
const MAX_IMAGES = 6;

type NewImage = {
  kind: "new";
  key: string;
  fileName: string;
  preview: string;
  altText: string;
  thumb: Blob;
  detail: Blob;
  width: number;
  height: number;
};

type ExistingImage = {
  kind: "existing";
  key: string;
  id: string;
  storagePath: string;
  preview: string;
  altText: string;
  width: number | null;
  height: number | null;
};

type ImageDraft = NewImage | ExistingImage;
type SpecRow = { key: string; value: string };
type ProductValues = {
  name: string;
  modelNumber: string;
  shortDescription: string;
  warranty: string;
  displaySize: "S" | "M" | "L" | "XL";
  sortOrder: number;
  sku: string;
  slug: string;
  categoryId: string;
  brandId: string;
  pricingType: "quote_only" | "fixed_price";
  price: number | null;
  availability: "normal" | "pre_order" | "discontinued";
  openingStock: number;
  reorderLevel: number;
  colour: string;
  specs: Record<string, string>;
  description: string;
  featured: boolean;
  active: boolean;
};

const productSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters").max(120, "Use no more than 120 characters"),
  modelNumber: z.string().trim().max(100, "Use no more than 100 characters"),
  shortDescription: z.string().trim().max(300, "Use no more than 300 characters"),
  warranty: z.string().trim().max(200, "Use no more than 200 characters"),
  displaySize: z.enum(["S", "M", "L", "XL"]),
  sortOrder: z.number().int().min(0, "Enter zero or a positive whole number"),
  sku: z.string().trim().min(1, "SKU is required").max(80, "Use no more than 80 characters"),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
  categoryId: z.string().min(1, "Choose a category"),
  brandId: z.string().min(1, "Choose a brand"),
  pricingType: z.enum(["quote_only", "fixed_price"]),
  price: z.number().nullable(),
  availability: z.enum(["normal", "pre_order", "discontinued"]),
  openingStock: z.number().int().min(0, "Enter zero or a positive whole number"),
  reorderLevel: z.number().int().min(0, "Enter zero or a positive whole number"),
  colour: z.string().max(80, "Use no more than 80 characters"),
  specs: z.record(z.string(), z.string()),
  description: z.string().max(1500, "Use no more than 1500 characters"),
  featured: z.boolean(),
  active: z.boolean(),
}).superRefine((values, context) => {
  if (values.pricingType === "fixed_price" && (values.price === null || values.price < 0)) {
    context.addIssue({ code: "custom", path: ["price"], message: "Enter a price of zero or more" });
  }
  if (values.pricingType === "quote_only" && values.price !== null) {
    context.addIssue({ code: "custom", path: ["price"], message: "Quote-only products cannot have a fixed price" });
  }
});

const slugify = (value: string) => value
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "");

function fieldErrors(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0]), issue.message]));
}

function toDraftImages(product?: AdminProduct): ImageDraft[] {
  return [...(product?.product_images ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((image) => ({
      kind: "existing",
      key: image.id,
      id: image.id,
      storagePath: image.storage_path,
      preview: imageUrl(image.storage_path, "thumb"),
      altText: image.alt_text ?? product?.name ?? "",
      width: image.width,
      height: image.height,
    }));
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") return error.message;
  return "The product could not be saved. Please try again.";
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

type Props = {
  product?: AdminProduct;
  isDark: boolean;
  categories: ProductCategory[];
  brands: ProductBrand[];
  onCancel: () => void;
  onSaved: (productId: string, created: boolean) => void;
};

export default function ProductForm({ product, isDark, categories: initialCategories, brands: initialBrands, onCancel, onSaved }: Props) {
  const [categories, setCategories] = useState(initialCategories);
  const [brands, setBrands] = useState(initialBrands);
  const [name, setName] = useState(product?.name ?? "");
  const [modelNumber, setModelNumber] = useState(product?.model_number ?? "");
  const [shortDescription, setShortDescription] = useState(product?.short_description ?? "");
  const [warranty, setWarranty] = useState(product?.warranty ?? "");
  const [displaySize, setDisplaySize] = useState<ProductValues["displaySize"]>(product?.display_size ?? "M");
  const [sortOrder, setSortOrder] = useState(String(product?.sort_order ?? 0));
  const [sku, setSku] = useState(product?.sku ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [categoryId, setCategoryId] = useState(product?.category_id ?? "");
  const [brandId, setBrandId] = useState(product?.brand_id ?? "");
  const [pricingType, setPricingType] = useState<ProductValues["pricingType"]>(product?.pricing_type ?? "quote_only");
  const [price, setPrice] = useState(product?.price === null || product?.price === undefined ? "" : String(product.price));
  const [availability, setAvailability] = useState<ProductValues["availability"]>(product?.availability_mode ?? "normal");
  const [openingStock, setOpeningStock] = useState("0");
  const [reorderLevel, setReorderLevel] = useState(String(product?.reorder_level ?? 0));
  const [colour, setColour] = useState(product?.specs?.Colour ?? "");
  const [specs, setSpecs] = useState<SpecRow[]>(() => {
    const entries = Object.entries(product?.specs ?? {}).filter(([key]) => key.toLowerCase() !== "colour");
    return entries.length ? entries.map(([key, value]) => ({ key, value })) : [{ key: "", value: "" }];
  });
  const [description, setDescription] = useState(product?.description ?? "");
  const [featured, setFeatured] = useState(product?.is_featured ?? false);
  const [active, setActive] = useState(product?.is_active ?? true);
  const [images, setImages] = useState<ImageDraft[]>(() => toDraftImages(product));
  const [fieldMessages, setFieldMessages] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [processingImages, setProcessingImages] = useState(false);
  const [lookupKind, setLookupKind] = useState<"categories" | "brands" | null>(null);
  const [lookupName, setLookupName] = useState("");
  const [lookupMessage, setLookupMessage] = useState("");
  const imageCount = images.length;
  const objectUrls = useRef(new Set<string>());
  const dialogRef = useRef<HTMLElement>(null);
  const cancelRef = useRef(onCancel);
  const savingRef = useRef(saving);

  useEffect(() => () => {
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => { cancelRef.current = onCancel; }, [onCancel]);
  useEffect(() => { savingRef.current = saving; }, [saving]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const dialogElement = dialog;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () => [...dialogElement.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])")].filter((element) => element.getClientRects().length > 0);
    getFocusable()[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !savingRef.current) {
        event.preventDefault();
        cancelRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        dialogElement.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialogElement.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialogElement.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => setCategories(initialCategories), [initialCategories]);
  useEffect(() => setBrands(initialBrands), [initialBrands]);

  function updateName(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  async function processFiles(files: FileList | null) {
    if (!files?.length) return;
    setMessage("");
    setProcessingImages(true);
    const remaining = Math.max(0, MAX_IMAGES - imageCount);
    const selected = Array.from(files).slice(0, remaining);
    const prepared: NewImage[] = [];
    const failures: string[] = [];
    for (const file of selected) {
      if (file.size > MAX_FILE_BYTES) {
        failures.push(`${file.name}: files must be 15 MB or smaller.`);
        continue;
      }
      try {
        const output = await makeProductImages(file);
        if (output.thumb.size > MAX_OBJECT_BYTES || output.detail.size > MAX_OBJECT_BYTES) {
          failures.push(`${file.name}: an optimized WebP image is still larger than 2 MB.`);
          continue;
        }
        const preview = URL.createObjectURL(output.thumb);
        objectUrls.current.add(preview);
        prepared.push({
          kind: "new",
          key: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
          fileName: file.name,
          preview,
          altText: name,
          thumb: output.thumb,
          detail: output.detail,
          width: output.width,
          height: output.height,
        });
      } catch (error) {
        failures.push(`${file.name}: ${errorText(error)}`);
      }
    }
    if (prepared.length) setImages((current) => [...current, ...prepared].slice(0, MAX_IMAGES));
    setMessage(failures.join(" "));
    if (files.length > remaining) {
      setMessage((current) => [current, `A product can have up to ${MAX_IMAGES} images.`].filter(Boolean).join(" "));
    }
    setProcessingImages(false);
  }

  function removeImage(key: string) {
    setImages((current) => {
      const removed = current.find((image) => image.key === key);
      if (removed?.kind === "new") {
        URL.revokeObjectURL(removed.preview);
        objectUrls.current.delete(removed.preview);
      }
      return current.filter((image) => image.key !== key);
    });
  }

  function moveImage(index: number, offset: -1 | 1) {
    setImages((current) => {
      const destination = index + offset;
      if (destination < 0 || destination >= current.length) return current;
      const next = [...current];
      [next[index], next[destination]] = [next[destination], next[index]];
      return next;
    });
  }

  async function addLookup() {
    const kind = lookupKind;
    const value = lookupName.trim();
    if (!kind || value.length < 2) {
      setLookupMessage("Enter at least 2 characters.");
      return;
    }
    setLookupMessage("");
    try {
      const { data, error } = await sb.from(kind).insert({ name: value, slug: slugify(value) }).select("id,name,slug").single();
      if (error || !data) {
        setLookupMessage(error?.code === "23505" ? "That name or slug already exists." : error?.message ?? "Could not add this option.");
        return;
      }
      if (kind === "categories") {
        const category: ProductCategory = { id: data.id, name: data.name, slug: data.slug };
        setCategories((current) => [...current, category].sort((a, b) => a.name.localeCompare(b.name)));
        setCategoryId(category.id);
      } else {
        const brand: ProductBrand = { id: data.id, name: data.name, slug: data.slug };
        setBrands((current) => [...current, brand].sort((a, b) => a.name.localeCompare(b.name)));
        setBrandId(brand.id);
      }
      setLookupName("");
      setLookupKind(null);
    } catch (error) {
      setLookupMessage(errorText(error));
    }
  }

  function makeValues(): { values?: ProductValues; errors?: Record<string, string> } {
    const specsObject: Record<string, string> = {};
    const seenSpecNames = new Set<string>();
    for (const row of specs) {
      const key = row.key.trim();
      const value = row.value.trim();
      if (key && value && key.toLowerCase() !== "colour") {
        const normalizedKey = key.toLowerCase();
        if (seenSpecNames.has(normalizedKey)) return { errors: { specs: `Specification "${key}" is listed more than once.` } };
        seenSpecNames.add(normalizedKey);
        specsObject[key] = value;
      }
    }
    if (colour.trim()) specsObject.Colour = colour.trim();
    const priceValue = price.trim() === "" ? null : Number(price);
    const parsed = productSchema.safeParse({
      name,
      modelNumber,
      shortDescription,
      warranty,
      displaySize,
      sortOrder: Number(sortOrder),
      sku,
      slug,
      categoryId,
      brandId,
      pricingType,
      price: priceValue,
      availability,
      openingStock: Number(openingStock),
      reorderLevel: Number(reorderLevel),
      colour,
      specs: specsObject,
      description,
      featured,
      active,
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };
    return { values: parsed.data };
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const result = makeValues();
    if (!result.values) {
      setFieldMessages(result.errors ?? {});
      return;
    }
    if (imageCount > MAX_IMAGES) {
      setMessage(`A product can have up to ${MAX_IMAGES} images.`);
      return;
    }

    setFieldMessages({});
    setSaving(true);
    const values = result.values;
    const productData = {
      sku: values.sku.trim(),
      slug: values.slug.trim(),
      category_id: values.categoryId,
      brand_id: values.brandId,
      name: values.name.trim(),
      description: values.description.trim() || null,
      model_number: values.modelNumber.trim() || null,
      short_description: values.shortDescription.trim() || null,
      warranty: values.warranty.trim() || null,
      display_size: values.displaySize,
      sort_order: values.sortOrder,
      pricing_type: values.pricingType,
      price: values.pricingType === "fixed_price" ? values.price : null,
      availability_mode: values.availability,
      reorder_level: values.reorderLevel,
      specs: values.specs,
      is_featured: values.featured,
      is_active: values.active,
    };
    let productId = product?.id;
    let created = false;
    const uploadedPaths: string[] = [];
    const insertedImageIds: string[] = [];
    const orderedExisting = images.filter((image): image is ExistingImage => image.kind === "existing");
    const removedExisting = (product?.product_images ?? []).filter((image) => !orderedExisting.some((kept) => kept.id === image.id));

    try {
      if (productId) {
        const { error } = await sb.from("products").update(productData).eq("id", productId);
        if (error) throw error;
      } else {
        const { data, error } = await sb.from("products")
          .insert({ ...productData, stock_qty: 0 })
          .select("id")
          .single();
        if (error || !data) throw error ?? new Error("The product row was not returned after insert.");
        productId = data.id;
        created = true;
      }

      const usedIndexes = new Set((product?.product_images ?? []).flatMap((image) => {
        const match = image.storage_path.match(/\/(\d+)-detail\.webp$/);
        return match ? [Number(match[1])] : [];
      }));
      orderedExisting.forEach((image) => {
        const match = image.storagePath.match(/\/(\d+)-detail\.webp$/);
        if (match) usedIndexes.add(Number(match[1]));
      });
      if (!productId) throw new Error("The product could not be identified.");
      const imageRows: Array<{ product_id: string; storage_path: string; alt_text: string; width: number; height: number; sort_order: number }> = [];
      for (const [sortOrder, image] of images.entries()) {
        if (image.kind !== "new") continue;
        let index = 0;
        while (usedIndexes.has(index)) index += 1;
        usedIndexes.add(index);
        const detailPath = `${productId}/${index}-detail.webp`;
        const thumbPath = `${productId}/${index}-thumb.webp`;
        const { error: detailError } = await sb.storage.from("product-images").upload(detailPath, image.detail, { contentType: "image/webp", cacheControl: "31536000" });
        if (detailError) throw detailError;
        uploadedPaths.push(detailPath);
        const { error: thumbError } = await sb.storage.from("product-images").upload(thumbPath, image.thumb, { contentType: "image/webp", cacheControl: "31536000" });
        if (thumbError) throw thumbError;
        uploadedPaths.push(thumbPath);
        imageRows.push({
          product_id: productId,
          storage_path: detailPath,
          alt_text: image.altText.trim() || values.name,
          width: image.width,
          height: image.height,
          sort_order: sortOrder,
        });
      }

      if (imageRows.length) {
        const { data, error } = await sb.from("product_images").insert(imageRows).select("id");
        if (error) throw error;
        insertedImageIds.push(...(data ?? []).map((image) => image.id));
      }

      for (const image of orderedExisting) {
        const { error } = await sb.from("product_images").update({ sort_order: images.findIndex((entry) => entry.key === image.key), alt_text: image.altText.trim() || values.name }).eq("id", image.id);
        if (error) throw error;
      }

      if (removedExisting.length) {
        const removedPaths = removedExisting.flatMap((image) => [image.storage_path, image.storage_path.replace("detail.webp", "thumb.webp")]);
        const { error: rowError } = await sb.from("product_images").delete().in("id", removedExisting.map((image) => image.id));
        if (rowError) throw rowError;
        const { error: removeError } = await sb.storage.from("product-images").remove(removedPaths);
        if (removeError) throw new Error(`Image records were removed, but storage cleanup failed: ${removeError.message}`);
      }

      if (created && values.openingStock > 0) {
        const { error } = await sb.rpc("adjust_product_stock", {
          p_product_id: productId,
          p_delta: values.openingStock,
          p_reason: "Opening stock",
        });
        if (error) throw error;
      }

      onSaved(productId, created);
    } catch (error) {
      const reason = errorText(error);
      const cleanupErrors: string[] = [];
      if (created && productId) {
        if (uploadedPaths.length) {
          const { error: cleanupError } = await sb.storage.from("product-images").remove(uploadedPaths);
          if (cleanupError) cleanupErrors.push(`Image cleanup failed: ${cleanupError.message}`);
        }
        const { error: deleteRowsError } = await sb.from("product_images").delete().eq("product_id", productId);
        if (deleteRowsError) cleanupErrors.push(`Image record cleanup failed: ${deleteRowsError.message}`);
        const { error: deleteProductError } = await sb.from("products").delete().eq("id", productId);
        if (deleteProductError) cleanupErrors.push(`Product rollback failed: ${deleteProductError.message}`);
      } else if (productId && (uploadedPaths.length || insertedImageIds.length)) {
        if (insertedImageIds.length) {
          const { error: deleteRowsError } = await sb.from("product_images").delete().in("id", insertedImageIds);
          if (deleteRowsError) cleanupErrors.push(`New image record cleanup failed: ${deleteRowsError.message}`);
        }
        if (uploadedPaths.length) {
          const { error: cleanupError } = await sb.storage.from("product-images").remove(uploadedPaths);
          if (cleanupError) cleanupErrors.push(`New image cleanup failed: ${cleanupError.message}`);
        }
      }
      const duplicateMessage = isDuplicateKey(error)
        ? "That SKU/slug already exists."
        : reason;
      setMessage([duplicateMessage, ...cleanupErrors].join(" "));
    } finally {
      setSaving(false);
    }
  }

  const errorFor = (key: string) => fieldMessages[key] && <p className="mt-1 text-sm font-semibold text-red-700">{fieldMessages[key]}</p>;
  const inputClass = "field";
  const labelledField = (label: string, id: string, child: ReactNode, fieldKey: string) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {child}
      {errorFor(fieldKey)}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-black/50 p-0 md:p-6">
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="product-form-title" tabIndex={-1} className={`product-form-dialog mx-auto min-h-dvh max-w-5xl border p-4 shadow-2xl md:min-h-0 md:rounded-2xl md:p-6 ${isDark ? "product-form-dark border-[#1D4570] bg-[#0B2D50] text-[#B9CDE3]" : "border-transparent bg-white text-slate-800"}`}>
        <form onSubmit={(event) => void save(event)} className="space-y-5">
          <div className={`sticky top-0 z-10 -mx-4 -mt-4 flex items-center justify-between gap-3 border-b p-4 md:static md:m-0 md:border-0 md:p-0 ${isDark ? "border-[#1D4570] bg-[#0B2D50]" : "border-slate-200 bg-white"}`}>
            <div className="min-w-0">
              <h2 id="product-form-title" className={`break-words text-xl font-bold ${isDark ? "text-white" : "text-navy"}`}>{product ? "Edit product" : "Add product"}</h2>
              <p className={`mt-1 text-sm ${isDark ? "text-[#B9CDE3]" : "text-slate-600"}`}>Add catalogue details and optional product images.</p>
            </div>
            <button type="button" className="btn btn-outline shrink-0" onClick={onCancel} disabled={saving}>Cancel</button>
          </div>

          {message && <p role="alert" className={`rounded-lg border p-3 font-semibold ${isDark ? "border-[#7F1D1D] bg-[#450A0A] text-[#FECACA]" : "border-red-200 bg-red-50 text-red-800"}`}>{message}</p>}

          <div className="grid gap-4 md:grid-cols-2">
            {labelledField("Name", "product-name", <input id="product-name" className={inputClass} value={name} onChange={(event) => updateName(event.currentTarget.value)} maxLength={120} required />, "name")}
            {labelledField("SKU", "product-sku", <input id="product-sku" className={inputClass} value={sku} onChange={(event) => setSku(event.currentTarget.value)} disabled={Boolean(product)} required />, "sku")}
            {labelledField("Slug", "product-slug", <input id="product-slug" className={inputClass} value={slug} onChange={(event) => { setSlugTouched(true); setSlug(event.currentTarget.value); }} required />, "slug")}
            {labelledField("Model number", "product-model", <input id="product-model" className={inputClass} value={modelNumber} onChange={(event) => setModelNumber(event.currentTarget.value)} maxLength={100} />, "modelNumber")}
            {labelledField("Short description", "product-short-description", <input id="product-short-description" className={inputClass} value={shortDescription} onChange={(event) => setShortDescription(event.currentTarget.value)} maxLength={300} />, "shortDescription")}
            {labelledField("Warranty", "product-warranty", <input id="product-warranty" className={inputClass} value={warranty} onChange={(event) => setWarranty(event.currentTarget.value)} maxLength={200} />, "warranty")}
            {labelledField("Display size", "product-display-size", (
              <select id="product-display-size" className={inputClass} value={displaySize} onChange={(event) => setDisplaySize(event.currentTarget.value as ProductValues["displaySize"])}>
                {(["S", "M", "L", "XL"] as const).map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            ), "displaySize")}
            {labelledField("Sort order", "product-sort-order", <input id="product-sort-order" className={inputClass} type="number" min="0" step="1" value={sortOrder} onChange={(event) => setSortOrder(event.currentTarget.value)} />, "sortOrder")}
            {labelledField("Category", "product-category", (
              <div className="flex gap-2">
                <select id="product-category" className={`${inputClass} min-w-0 flex-1`} value={categoryId} onChange={(event) => setCategoryId(event.currentTarget.value)}>
                  <option value="">Choose category</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
                <button type="button" className="btn btn-outline shrink-0 px-3" onClick={() => { setLookupKind("categories"); setLookupMessage(""); }}>+ Add new</button>
              </div>
            ), "categoryId")}
            {labelledField("Brand", "product-brand", (
              <div className="flex gap-2">
                <select id="product-brand" className={`${inputClass} min-w-0 flex-1`} value={brandId} onChange={(event) => setBrandId(event.currentTarget.value)}>
                  <option value="">Choose brand</option>
                  {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
                </select>
                <button type="button" className="btn btn-outline shrink-0 px-3" onClick={() => { setLookupKind("brands"); setLookupMessage(""); }}>+ Add new</button>
              </div>
            ), "brandId")}
            <fieldset className="space-y-2">
              <legend className="label">Pricing</legend>
              <div className="flex flex-wrap gap-4">
                <label className="flex min-h-11 items-center gap-2"><input type="radio" name="pricing" checked={pricingType === "quote_only"} onChange={() => { setPricingType("quote_only"); setPrice(""); }} /> Quote only</label>
                <label className="flex min-h-11 items-center gap-2"><input type="radio" name="pricing" checked={pricingType === "fixed_price"} onChange={() => setPricingType("fixed_price")} /> Fixed price</label>
              </div>
              {pricingType === "fixed_price" && labelledField("Price (NGN)", "product-price", <input id="product-price" className={inputClass} type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.currentTarget.value)} required />, "price")}
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="label">Availability</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {([
                  ["normal", "Normal"],
                  ["pre_order", "Pre-order"],
                  ["discontinued", "Discontinued"],
                ] as const).map(([value, label]) => (
                  <label key={value} className="flex min-h-11 items-center gap-2"><input type="radio" name="availability" checked={availability === value} onChange={() => setAvailability(value)} /> {label}</label>
                ))}
              </div>
            </fieldset>
            {!product ? labelledField("Opening stock quantity", "opening-stock",             <input id="opening-stock" className={inputClass} type="number" min="0" step="1" value={openingStock} onChange={(event) => setOpeningStock(event.currentTarget.value)} required />, "openingStock") : (
              <div><span className="label">Current stock</span><p className="min-h-11 rounded-lg bg-slate-50 px-3 py-2.5">{product.stock_qty} · Use Adjust stock to record a movement</p></div>
            )}
            {labelledField("Reorder level", "reorder-level", <input id="reorder-level" className={inputClass} type="number" min="0" step="1" value={reorderLevel} onChange={(event) => setReorderLevel(event.currentTarget.value)} required />, "reorderLevel")}
            {labelledField("Colour", "product-colour", (
              <>
                <input id="product-colour" className={inputClass} list="product-colour-options" value={colour} onChange={(event) => setColour(event.currentTarget.value)} placeholder="e.g. White" />
                <datalist id="product-colour-options"><option value="White" /><option value="Black" /><option value="Silver" /></datalist>
              </>
            ), "colour")}
            <div className="md:col-span-2">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="label mb-0">Specifications</span>
                <button type="button" className="btn btn-outline" onClick={() => setSpecs((current) => [...current, { key: "", value: "" }])}>Add specification</button>
              </div>
              <div className="space-y-2">
                {specs.map((row, index) => (
                  <div key={index} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <input className={inputClass} aria-label={`Specification ${index + 1} name`} placeholder={["Capacity", "Type", "Power", "Warranty"][index % 4]} value={row.key} onChange={(event) => setSpecs((current) => current.map((entry, i) => i === index ? { ...entry, key: event.currentTarget.value } : entry))} />
                    <input className={inputClass} aria-label={`Specification ${index + 1} value`} placeholder="Value" value={row.value} onChange={(event) => setSpecs((current) => current.map((entry, i) => i === index ? { ...entry, value: event.currentTarget.value } : entry))} />
                    <button type="button" className="btn btn-outline" aria-label={`Remove specification ${index + 1}`} onClick={() => setSpecs((current) => current.filter((_, i) => i !== index))}>Remove</button>
                  </div>
                ))}
              </div>
              {errorFor("specs")}
            </div>
            {labelledField("Description", "product-description", <textarea id="product-description" className={`${inputClass} min-h-28`} maxLength={1500} value={description} onChange={(event) => setDescription(event.currentTarget.value)} />, "description")}
            <div className="flex flex-wrap gap-x-6 gap-y-1 md:col-span-2">
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.currentTarget.checked)} /> Featured on home page</label>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={active} onChange={(event) => setActive(event.currentTarget.checked)} /> Visible on website</label>
            </div>
          </div>

          {lookupKind && (
            <div className={`rounded-xl border p-4 ${isDark ? "border-[#1D4570] bg-[#071E36]" : "border-brand/30 bg-sky"}`}>
              <div className="flex flex-wrap items-end gap-2" onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void addLookup(); } }}>
                <div className="min-w-[12rem] flex-1">
                  <label className="label" htmlFor="lookup-name">New {lookupKind === "categories" ? "category" : "brand"} name</label>
                  <input id="lookup-name" className={inputClass} value={lookupName} onChange={(event) => setLookupName(event.currentTarget.value)} minLength={2} required />
                </div>
                <button type="button" className="btn btn-brand" onClick={() => void addLookup()}>Add</button>
                <button type="button" className="btn btn-outline" onClick={() => setLookupKind(null)}>Cancel</button>
              </div>
              {lookupMessage && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{lookupMessage}</p>}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-navy">Product images ({imageCount}/{MAX_IMAGES})</h3>
                <p className={`mt-1 text-sm ${isDark ? "text-[#B9CDE3]" : "text-slate-600"}`}>Choose 3–6 JPG, PNG or WebP files, up to 15 MB each. They are converted to WebP.</p>
              </div>
              <label className={`btn btn-outline cursor-pointer ${processingImages || imageCount >= MAX_IMAGES ? "pointer-events-none opacity-60" : ""}`}>
                {processingImages ? "Preparing…" : "Choose images"}
                <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple disabled={processingImages || imageCount >= MAX_IMAGES} onChange={(event) => { void processFiles(event.currentTarget.files); event.currentTarget.value = ""; }} />
              </label>
            </div>
            {imageCount < 3 && <p className={`mt-2 font-semibold ${isDark ? "text-amber-300" : "text-amber-800"}`}>Add at least 3 images</p>}
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((image, index) => (
                <article key={image.key} className={`min-w-0 rounded-xl border p-3 ${isDark ? "border-[#1D4570] bg-[#071E36]" : "border-slate-200"}`}>
                  <div className="flex gap-3">
                    <img src={image.preview} alt="" width={100} height={80} className={`h-20 w-24 shrink-0 rounded-lg object-cover ${isDark ? "bg-[#0B2D50]" : "bg-slate-100"}`} />
                    <div className="min-w-0 flex-1">
                      <p className={`break-words text-sm font-semibold ${isDark ? "text-white" : "text-navy"}`}>{index === 0 ? "Main image" : `Image ${index + 1}`}</p>
                      {image.kind === "new" && <p className={`break-words text-xs ${isDark ? "text-[#B9CDE3]" : "text-slate-500"}`}>{image.fileName}</p>}
                      <div className="mt-1 flex gap-1">
                        <button type="button" className="btn btn-outline !min-h-9 !min-w-9 !px-2" aria-label={`Move image ${index + 1} earlier`} disabled={index === 0} onClick={() => moveImage(index, -1)}>↑</button>
                        <button type="button" className="btn btn-outline !min-h-9 !min-w-9 !px-2" aria-label={`Move image ${index + 1} later`} disabled={index === images.length - 1} onClick={() => moveImage(index, 1)}>↓</button>
                        <button type="button" className="btn btn-outline !min-h-9 !px-2" onClick={() => removeImage(image.key)}>Remove</button>
                      </div>
                    </div>
                  </div>
                  <label className="label mt-3" htmlFor={`image-alt-${image.key}`}>Alt text</label>
                  <input id={`image-alt-${image.key}`} className={inputClass} value={image.altText} onChange={(event) => setImages((current) => current.map((entry) => entry.key === image.key ? { ...entry, altText: event.currentTarget.value } : entry))} />
                </article>
              ))}
            </div>
          </div>

          <div className={`sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-2 border-t p-4 md:static md:m-0 md:border-0 md:p-0 ${isDark ? "border-[#1D4570] bg-[#0B2D50]" : "border-slate-200 bg-white"}`}>
            <button type="button" className="btn btn-outline" onClick={onCancel} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving || processingImages || imageCount < 3}>
              {saving ? "Saving…" : product ? "Save changes" : "Add product"}
            </button>
          </div>
        </form>
      </section>

      {lookupKind && (
        <div className="sr-only" aria-live="polite">
          {lookupKind === "categories" ? "Adding a category" : "Adding a brand"}
        </div>
      )}
      <style>{`.product-form-dark .label{color:#B9CDE3}.product-form-dark input:not([type="checkbox"]):not([type="radio"]),.product-form-dark select,.product-form-dark textarea{border-color:#1D4570;background:#071E36;color:#fff}.product-form-dark input::placeholder,.product-form-dark textarea::placeholder{color:#B9CDE3}`}</style>
    </div>
  );
}
