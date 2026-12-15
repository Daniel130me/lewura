"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { browserApi, postJson } from "@/lib/browser-api";
import { cities } from "@/lib/site";

const propertyTypes = [
  "Apartment",
  "Penthouse",
  "Villa",
  "Studio",
  "Townhouse",
  "Loft",
] as const;
const amenities = [
  "Wi-Fi",
  "TV",
  "Air conditioning",
  "Kitchen",
  "Parking",
  "Power backup",
  "Balcony",
  "Workspace",
  "Pool",
  "Elevator",
  "Security",
  "Washing machine",
] as const;

type UploadTicket = { key: string; uploadUrl: string; maxBytes: number };

async function uploadFile(
  file: File,
  kind: "LISTING_PHOTO" | "UTILITY_BILL",
): Promise<string> {
  const allowed =
    kind === "LISTING_PHOTO"
      ? ["image/jpeg", "image/png", "image/webp"]
      : ["image/jpeg", "image/png", "application/pdf"];
  if (!allowed.includes(file.type))
    throw new Error(`${file.name} has an unsupported file type.`);
  const ticket = await postJson<UploadTicket>("/api/uploads/presign", {
    kind,
    contentType: file.type,
  });
  if (file.size > ticket.maxBytes)
    throw new Error(`${file.name} is larger than the allowed upload size.`);
  const upload = await fetch(ticket.uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "content-type": file.type },
  });
  if (!upload.ok) throw new Error(`${file.name} could not be uploaded.`);
  return ticket.key;
}

export function ListingForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");

  async function save(formData: FormData) {
    setPending(true);
    setError("");
    try {
      const photoFiles = formData
        .getAll("photos")
        .filter(
          (value): value is File => value instanceof File && value.size > 0,
        );
      if (photoFiles.length > 30)
        throw new Error("You can upload up to 30 photos.");
      setProgress(
        photoFiles.length
          ? `Uploading ${photoFiles.length} photos…`
          : "Saving draft…",
      );
      const photoKeys = await Promise.all(
        photoFiles.map((file) => uploadFile(file, "LISTING_PHOTO")),
      );
      const utilityFile = formData.get("utilityBill");
      const utilityKey =
        utilityFile instanceof File && utilityFile.size
          ? await uploadFile(utilityFile, "UTILITY_BILL")
          : null;
      setProgress("Saving your listing…");

      const response = await postJson<{ listing: { id: string } }>(
        "/api/host/listings",
        {
          city: formData.get("city"),
          address: formData.get("address"),
          propertyType: formData.get("propertyType"),
          title: formData.get("title"),
          description: formData.get("description"),
          bedrooms: Number(formData.get("bedrooms")),
          beds: Number(formData.get("beds")),
          bathrooms: Number(formData.get("bathrooms")),
          maxGuests: Number(formData.get("maxGuests")),
          bedroomLock: formData.get("bedroomLock") === "on",
          amenities: formData.getAll("amenities"),
          petsAllowed: formData.get("petsAllowed") === "on",
          smokingAllowed: formData.get("smokingAllowed") === "on",
          partiesAllowed: formData.get("partiesAllowed") === "on",
          kidsAllowed: formData.get("kidsAllowed") === "on",
          quietFrom: null,
          quietTo: null,
          additionalRules: formData.get("additionalRules") || null,
          safetyCamera: formData.get("safetyCamera") === "on",
          safetyWeapons: formData.get("safetyWeapons") === "on",
          safetyNoise: formData.get("safetyNoise") === "on",
          photos: photoKeys.map((key) => ({ key })),
          pricePerNight: Number(formData.get("pricePerNight")),
          cautionFee: Number(formData.get("cautionFee")),
          weekendPrice: null,
          weekendPct: null,
          discount: formData.get("discount"),
          utilityBill: utilityKey
            ? {
                type: formData.get("utilityBillType"),
                key: utilityKey,
                fileName: (utilityFile as File).name,
              }
            : null,
        },
      );
      router.replace(
        `/host?created=${encodeURIComponent(response.listing.id)}`,
      );
      router.refresh();
    } catch (caught) {
      if (
        typeof caught === "object" &&
        caught &&
        "status" in caught &&
        caught.status === 401
      ) {
        router.replace("/login?next=/host/new");
        return;
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save the property.",
      );
    } finally {
      setPending(false);
      setProgress("");
    }
  }

  const inputClass =
    "mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 font-normal outline-none focus:border-brand";
  return (
    <form action={save} className="grid gap-10">
      <section className="grid min-h-[27rem] content-start gap-4 border-b border-line pb-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-[-0.03em]">
            Where&apos;s your apartment located?
          </h1>
          <p className="mt-1 text-xs text-muted">
            Your address won&apos;t be shared with guests until they make a
            booking
          </p>
        </div>
        <p className="rounded-lg bg-red-50 px-3 py-2 text-[0.68rem] text-red-700">
          Enter the address of your apartment.
        </p>
        <label className="text-xs font-semibold">
          Area *
          <select className={inputClass} name="city">
            {cities.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold">
          Address *
          <input
            className={inputClass}
            maxLength={200}
            name="address"
            placeholder="12 Adeola Odeku Street, Victoria Island"
            required
          />
        </label>
        <div className="mt-3 flex items-center justify-between">
          <Link className="text-sm font-semibold" href="/host">
            ‹ Back
          </Link>
          <a
            className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white"
            href="#property-details"
          >
            Next
          </a>
        </div>
        <p className="text-[0.65rem] text-muted">
          Prefer a single page?{" "}
          <a
            className="font-bold text-brand underline"
            href="#property-details"
          >
            Open the classic listing form
          </a>
        </p>
      </section>
      <section
        className="grid gap-5 rounded-3xl bg-white p-6 sm:grid-cols-2 sm:p-8"
        id="property-details"
      >
        <div className="sm:col-span-2">
          <h2 className="text-2xl font-semibold">Property basics</h2>
          <p className="mt-2 text-sm text-muted">
            Give guests a clear and accurate first impression.
          </p>
        </div>
        <label className="text-sm font-semibold">
          Title
          <input className={inputClass} maxLength={30} name="title" required />
        </label>
        <label className="text-sm font-semibold">
          Property type
          <select className={inputClass} name="propertyType">
            {propertyTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          Description
          <textarea
            className={inputClass}
            maxLength={500}
            minLength={40}
            name="description"
            required
            rows={6}
          />
        </label>
      </section>
      <section className="grid gap-5 rounded-3xl bg-white p-6 sm:grid-cols-4 sm:p-8">
        <div className="sm:col-span-4">
          <h2 className="text-2xl font-semibold">Capacity and price</h2>
        </div>
        {[
          ["bedrooms", "Bedrooms"],
          ["beds", "Beds"],
          ["bathrooms", "Bathrooms"],
          ["maxGuests", "Maximum guests"],
        ].map(([name, label]) => (
          <label className="text-sm font-semibold" key={name}>
            {label}
            <input
              className={inputClass}
              defaultValue="1"
              max="20"
              min="1"
              name={name}
              required
              type="number"
            />
          </label>
        ))}
        <label className="text-sm font-semibold sm:col-span-2">
          Nightly price (₦)
          <input
            className={inputClass}
            min="1"
            name="pricePerNight"
            required
            type="number"
          />
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          Refundable caution fee (₦)
          <input
            className={inputClass}
            defaultValue="0"
            min="0"
            name="cautionFee"
            type="number"
          />
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          Discount
          <select className={inputClass} name="discount">
            <option value="NONE">No discount</option>
            <option value="NEW_LISTING">New listing</option>
            <option value="WEEKLY">Weekly stay</option>
            <option value="MONTHLY">Monthly stay</option>
          </select>
        </label>
      </section>
      <section className="rounded-3xl bg-white p-6 sm:p-8">
        <h2 className="text-2xl font-semibold">Amenities and rules</h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {amenities.map((amenity) => (
            <label
              className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm"
              key={amenity}
            >
              <input
                className="accent-brand"
                name="amenities"
                type="checkbox"
                value={amenity}
              />
              {amenity}
            </label>
          ))}
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {[
            ["petsAllowed", "Pets allowed"],
            ["kidsAllowed", "Suitable for children"],
            ["smokingAllowed", "Smoking allowed"],
            ["partiesAllowed", "Parties allowed"],
            ["bedroomLock", "Bedroom doors have locks"],
            ["safetyCamera", "Exterior security cameras"],
            ["safetyWeapons", "Weapons on property"],
            ["safetyNoise", "Noise monitor on property"],
          ].map(([name, label]) => (
            <label className="flex items-center gap-3 text-sm" key={name}>
              <input className="accent-brand" name={name} type="checkbox" />
              {label}
            </label>
          ))}
        </div>
        <label className="mt-7 block text-sm font-semibold">
          Additional rules
          <textarea
            className={inputClass}
            maxLength={1000}
            name="additionalRules"
            rows={3}
          />
        </label>
      </section>
      <section className="grid gap-5 rounded-3xl bg-white p-6 sm:grid-cols-2 sm:p-8">
        <div className="sm:col-span-2">
          <h2 className="text-2xl font-semibold">Photos and evidence</h2>
          <p className="mt-2 text-sm text-muted">
            Five photos and a utility bill are required before final review. You
            can still save an incomplete draft.
          </p>
        </div>
        <label className="text-sm font-semibold">
          Property photos
          <input
            accept="image/jpeg,image/png,image/webp"
            className={inputClass}
            multiple
            name="photos"
            type="file"
          />
        </label>
        <div>
          <label className="text-sm font-semibold">
            Utility bill type
            <select className={inputClass} name="utilityBillType">
              <option>NEPA/EKEDC Bill</option>
              <option>LAWMA Bill</option>
              <option>DSTV Bill</option>
              <option>Water Board Bill</option>
            </select>
          </label>
          <label className="mt-4 block text-sm font-semibold">
            Utility bill file
            <input
              accept="image/jpeg,image/png,application/pdf"
              className={inputClass}
              name="utilityBill"
              type="file"
            />
          </label>
        </div>
      </section>
      {error ? (
        <p
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {progress ? (
        <p className="text-sm text-muted" role="status">
          {progress}
        </p>
      ) : null}
      <div>
        <button
          className="rounded-xl bg-brand px-6 py-3.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          disabled={pending}
          type="submit"
        >
          {pending ? "Saving…" : "Save property draft"}
        </button>
      </div>
    </form>
  );
}
